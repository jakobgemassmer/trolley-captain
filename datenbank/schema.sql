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

/* ---- Zugangscodes ----
   Eine neue Liste anlegen darf nur, wer schon bei einer Liste dabei ist oder einen Zugangscode hat. Zum Mitmachen genügt die Einladung.
   Hier liegt nur der Hash eines Codes, der Code selbst steht nirgends. Codes gelten, bis man ihre Zeile löscht.
   Die Funktionen code_anlegen() und demo_link() ruft man im SQL-Editor auf, die App kann es nicht. */
create table if not exists public.zugangscodes(hash text primary key,notiz text not null default '',angelegt timestamptz not null default now());
/* adresse = Adresse der App mit / am Ende, demo = Geheimnis für demo_link(). Trägt man einmal von Hand ein. */
create table if not exists public.geheimnisse(name text primary key,wert text not null);
/* Listen mit Gast-Link: woran man Mitglieder erkennt. Gäste kennen Kennung und Schlüssel der Liste, aber diesen Nachweis nicht
   (siehe gastSchluessel() in js/krypto.js). Gespeichert ist nur der Hash. */
create table if not exists public.gastlisten(list_id text primary key,mitglied text not null);
alter table public.gastlisten enable row level security;
alter table public.zugangscodes enable row level security;
alter table public.geheimnisse enable row level security;
revoke all on public.zugangscodes,public.geheimnisse,public.gastlisten from public,anon,authenticated;

/* Groß und klein, Striche und Leerzeichen zählen nicht, genau wie codeForm() in js/fenster/zugang.js */
create or replace function public.code_hash(code text) returns text language sql immutable set search_path='' as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(code,''),'[^A-Za-z0-9]','','g')),'UTF8')),'hex')
$$;
/* Fragt die App beim Eingeben eines Codes */
create or replace function public.code_gueltig(code text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.zugangscodes z where z.hash=public.code_hash(code))
$$;
/* Kopf x-code = Zugangscode. Oder x-beleg = Kennung einer bestehenden Liste: Wer schon dabei ist, braucht keinen Code, auch nicht für
   „Zugang erneuern“ und den Umzug auf ein neues Gerät, die ebenfalls eine neue anlegen. Kennungen sind geheim, raten lassen sie sich nicht.
   Hat die Liste einen Gast-Link, muss auch x-mitglied stimmen: Gäste legen nichts Neues an. */
create or replace function public.darf_anlegen() returns boolean language plpgsql stable security definer set search_path='' as $$
declare kopf json:=nullif(current_setting('request.headers',true),'')::json;
begin
  return public.code_gueltig(kopf->>'x-code') or (
    exists(select 1 from public.items where list_id=kopf->>'x-beleg')
    and not exists(select 1 from public.gastlisten g where g.list_id=kopf->>'x-beleg'
      and g.mitglied is distinct from public.code_hash(kopf->>'x-mitglied')));
end $$;
/* Ruft die App auf, bevor sie den ersten Gast-Link einer Liste zeigt. Bis dahin haben alle in der Liste das volle Geheimnis, also darf
   der Erste den Nachweis festlegen. Danach ändert er sich nie mehr. Gibt zurück, ob er stimmt. */
create or replace function public.gast_freigeben(liste text,mitglied text) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if mitglied is null or mitglied !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.items where list_id=liste) then return false; end if;
  insert into public.gastlisten values(liste,public.code_hash(mitglied)) on conflict do nothing;
  return exists(select 1 from public.gastlisten g where g.list_id=liste and g.mitglied=public.code_hash(gast_freigeben.mitglied));
end $$;
create or replace function public.adresse() returns text language plpgsql stable set search_path='' as $$
declare a text:=(select wert from public.geheimnisse where name='adresse');
begin
  if a is null then raise exception 'Erst die Adresse der App in geheimnisse eintragen'; end if;
  return a;
end $$;
/* select code_anlegen('Familie');  legt einen zufälligen Code an und gibt den fertigen Link zurück. Nur jetzt sichtbar, also gleich kopieren.
   Eigener Code: select code_anlegen('Familie','Mein-Eigener-Code'); mindestens zehn Buchstaben und Ziffern, ohne Umlaute.
   Sperren: delete from zugangscodes where notiz='Familie'; */
create or replace function public.code_anlegen(notiz text,wunsch text default null) returns text language plpgsql set search_path='' as $$
declare c text:=wunsch; b bytea;
begin
  if c is null then
    b:=sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text,'UTF8'));
    c:='';
    for n in 0..11 loop
      c:=c||case when n in(4,8) then '-' else '' end||substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',(get_byte(b,n)&31)+1,1);
    end loop;
  elsif c !~ '^[A-Za-z0-9-]+$' or length(replace(c,'-','')) not between 10 and 64 then
    raise exception 'Der Code braucht 10 bis 64 Zeichen, nur Buchstaben ohne Umlaute, Ziffern und Striche';
  end if;
  insert into public.zugangscodes(hash,notiz) values(public.code_hash(c),notiz);
  return public.adresse()||'#code='||c;
end $$;
/* select demo_link();  gibt einen Link zur Demo zurück, der ab heute drei Monate gilt, für beliebig viele Personen.
   Die Demo selbst fragt hier nie nach: Sie rechnet den Ablauf aus dem Link, siehe js/config/demo.js. */
create or replace function public.demo_link() returns text language plpgsql stable set search_path='' as $$
declare w bytea:=decode((select wert from public.geheimnisse where name='demo'),'hex');
  tag int:=(current_date+interval '3 months')::date-date '2027-01-01';
begin
  if w is null then raise exception 'Erst das Geheimnis für die Demo in geheimnisse eintragen'; end if;
  if tag not between 0 and 4000 then raise exception 'Der Zeitraum in js/config/demo.js ist abgelaufen'; end if;
  for n in 1..4000-tag loop w:=substring(sha256(w) from 1 for 16); end loop;
  return public.adresse()||'demo/#'||rtrim(translate(encode(w,'base64'),'+/','-_'),'=');
end $$;
revoke all on function public.code_hash(text),public.code_gueltig(text),public.darf_anlegen(),public.adresse(),
  public.code_anlegen(text,text),public.demo_link(),public.gast_freigeben(text,text) from public,anon,authenticated,service_role;
grant execute on function public.code_gueltig(text),public.gast_freigeben(text,text) to anon;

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
    if not public.darf_anlegen() then raise exception 'Zugangscode fehlt'; end if;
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
  delete from public.gastlisten g where not exists(select 1 from public.items i where i.list_id=g.list_id);
$$;
revoke all on function public.aufraeumen() from public,authenticated,service_role;
grant execute on function public.aufraeumen() to anon;

commit;
