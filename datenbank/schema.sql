/* Datenbank von Trolley Captain (Supabase, Postgres 17).
   Die Datei beschreibt den ganzen Stand und darf beliebig oft laufen: im SQL-Editor von Supabase einfügen und ausführen.
   Sie löscht keine Einträge. Getestet wird sie mit tests/datenbank.sql.

   Der Server kennt keine Inhalte. Er sieht nur eine Kennung je Liste, eine je Zeile und verschlüsselten Text.
   Zeilen: i = Produkt, s = Geschäft, l = gelernte Gänge eines Geschäfts, p = Person, r = Rezept oder Vorlage, mlist = Liste gelöscht, mname = Listenname */
begin;

create table if not exists public.items(
  list_id text not null,                                    -- aus dem Schlüssel abgeleitet, siehe derive()
  id text not null,
  data text not null,                                       -- AES-GCM, base64url
  deleted boolean not null default false,                   -- Löschvermerk, aufraeumen() entfernt ihn nach 30 Tagen
  updated_at timestamptz not null default clock_timestamp(),-- setzt der Server, danach fragt die App
  t bigint not null default 0,                              -- Zeit der Änderung auf dem Gerät, die neuere gewinnt
  primary key(list_id,id)
);
create index if not exists items_list_updated_idx on public.items(list_id,updated_at);

alter table public.items
  drop constraint if exists items_list_id_fmt, drop constraint if exists items_id_fmt, drop constraint if exists items_data_fmt,
  drop constraint if exists items_data_len,    drop constraint if exists items_t_range,
  add constraint items_list_id_fmt check(list_id ~ '^[0-9a-f]{64}$'),
  add constraint items_id_fmt check(id ~ '^[A-Za-z0-9_-]{1,24}$'),
  add constraint items_data_fmt check(data ~ '^[A-Za-z0-9_-]+$'),
  -- Nur Geschäfte und gelernte Gänge dürfen groß sein
  add constraint items_data_len check(length(data) between 32 and case left(id,1) when 'i' then 4096 when 'p' then 1024 when 'm' then 1024 else 16384 end),
  add constraint items_t_range check(t>=0 and t<4102444800000);

/* Zugriff: Jede Anfrage nennt die Liste im Kopf x-list-id und sieht nur deren Zeilen */
alter table public.items enable row level security;
alter table public.items force row level security;
revoke all on public.items from anon,authenticated;
grant select,insert,update on public.items to anon,authenticated;

drop policy if exists items_select on public.items;
drop policy if exists items_insert on public.items;
drop policy if exists items_update on public.items;
drop policy if exists items_delete_old_tombstones on public.items;
create policy items_select on public.items for select to anon,authenticated
  using(list_id=(select nullif(current_setting('request.headers',true)::json->>'x-list-id','')));
create policy items_insert on public.items for insert to anon,authenticated
  with check(list_id=(select nullif(current_setting('request.headers',true)::json->>'x-list-id','')));
create policy items_update on public.items for update to anon,authenticated
  using(list_id=(select nullif(current_setting('request.headers',true)::json->>'x-list-id','')))
  with check(list_id=(select nullif(current_setting('request.headers',true)::json->>'x-list-id','')));

/* Zählt neue Listen je Stunde, damit niemand die kostenlose Datenbank (500 MB) mit leeren Listen füllt. Nur Anzahl, keine Kennung und keine IP-Adresse. */
create table if not exists public.neue_listen(stunde timestamptz primary key,anzahl int not null);
alter table public.neue_listen enable row level security;
revoke all on public.neue_listen from anon,authenticated;

/* Wächter: Die neuere Änderung gewinnt. Dazu die Grenzen:
   je Liste 3000 Zeilen, davon höchstens 100 große (gebraucht werden bis zu 60: 30 Geschäfte und ihre gelernten Gänge),
   100 neue Listen je Stunde, und ab 400 MB gar keine neuen mehr. Bestehende Listen laufen dann weiter.
   Der Teil für INSERT läuft auch beim Ändern (upsert). Eine volle Liste muss Änderungen und Löschvermerke weiter annehmen. */
create or replace function public.items_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare neu int;
begin
  if tg_op='UPDATE' then
    if new.list_id<>old.list_id or new.id<>old.id then raise exception 'list_id und id sind unveraenderlich'; end if;
    if new.t<old.t then return old; end if;
  elsif not exists(select 1 from public.items where list_id=new.list_id) then
    if pg_total_relation_size('public.items')<400*1024*1024 then
      insert into public.neue_listen as n values(date_trunc('hour',now()),1) on conflict(stunde) do update set anzahl=n.anzahl+1 returning anzahl into neu;
    end if;
    if neu is null or neu>100 then raise exception 'Gerade keine neuen Listen moeglich'; end if;
  elsif not exists(select 1 from public.items where list_id=new.list_id and id=new.id)
    and (select count(*) from public.items where list_id=new.list_id)>=3000 then
    raise exception 'Liste ist voll (max. 3000 Eintraege)';
  end if;
  if length(new.data)>4096 and (select count(*) from public.items where list_id=new.list_id and id<>new.id and length(data)>4096)>=100 then
    raise exception 'Zu viele grosse Zeilen (max. 100)';
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;
revoke all on function public.items_guard() from public,anon,authenticated,service_role;
create or replace trigger items_guard_trg before insert or update on public.items for each row execute function public.items_guard();

/* Entfernt Löschvermerke nach 30 Tagen und Listen, die 24 Monate lang niemand benutzt hat. Jedes Gerät meldet sich beim Benutzen (Zeile p),
   also sind das verwaiste Listen. Nur diese Funktion löscht, die App selbst darf es nicht.
   Aufruf täglich durch .github/workflows/wach.yml. Darf jeder aufrufen: Es löscht nur, was ohnehin fällig ist, und verrät nichts. */
create or replace function public.aufraeumen() returns void language sql security definer set search_path='' as $$
  delete from public.items where deleted and updated_at<now()-interval '30 days';
  delete from public.neue_listen where stunde<now()-interval '1 day';
  delete from public.items where list_id in(select list_id from public.items group by list_id having max(updated_at)<now()-interval '24 months');
$$;
revoke all on function public.aufraeumen() from public,authenticated,service_role;
grant execute on function public.aufraeumen() to anon;

commit;

/* Erst ausführen, wenn die Version mit daten/katalog.json überall läuft. Ältere Versionen laden den Katalog noch von hier:
   drop table if exists public.product_catalog,public.store_catalog,public.default_aisles,public.emoji_choices;
   drop function if exists public.has_list(); */
