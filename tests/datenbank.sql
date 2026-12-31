/* Prüft datenbank/schema.sql in einer leeren Datenbank:
   psql -v ON_ERROR_STOP=1 -c "create role anon" -c "create role authenticated" -c "create role service_role" -f datenbank/schema.sql -f datenbank/schema.sql -f tests/datenbank.sql */
\set QUIET on
create or replace function pg_temp.liste(c text,code text default null,beleg text default null,mitglied text default null) returns text language sql as $$
  select set_config('request.headers',json_strip_nulls(json_build_object('x-list-id',repeat(c,64),'x-code',code,'x-beleg',repeat(beleg,64),'x-mitglied',repeat(mitglied,64)))::text,false) $$;
create or replace function pg_temp.gleich(was text,ist bigint,soll bigint) returns void language plpgsql as $$ begin if ist is distinct from soll then raise exception '%: % statt %',was,ist,soll; end if; end $$;
create or replace function pg_temp.scheitert(was text,q text,grund text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm not like '%'||grund||'%' then raise exception '%: falscher Grund: %',was,sqlerrm; end if; return; end;
  raise exception '%: hätte scheitern müssen',was; end $$;
\o /dev/null
/* Vorbereitung als Besitzer, ohne Wächter: eine volle, eine alte und eine benutzte Liste */
alter table public.items disable trigger items_guard_trg;
insert into public.items select repeat('a',64),'i'||n,repeat('x',40),false,now(),1 from generate_series(1,3000) n;
insert into public.items values(repeat('b',64),'i1',repeat('x',40),false,now()-interval '25 months',1),(repeat('b',64),'i2',repeat('x',40),true,now()-interval '25 months',1),
  (repeat('c',64),'i1',repeat('x',40),false,now()-interval '25 months',1),(repeat('c',64),'p1',repeat('x',40),false,now()-interval '1 month',1),(repeat('c',64),'i2',repeat('x',40),true,now()-interval '31 days',1),
  (repeat('f',64),'u0',repeat('x',16000),true,now()-interval '31 days',1);
alter table public.items enable trigger items_guard_trg;
/* Zugangscodes und Links: Die Kette ist dieselbe wie in tests/unit/demo.test.js */
insert into public.geheimnisse values('adresse','https://x.example/app/'),('demo',repeat('0',32));
select pg_temp.gleich('zufälliger Code',(select count(*) from public.code_anlegen('zufall') c where c ~ '^https://x\.example/app/#code=[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$'),1);
select public.code_anlegen('eigener','Mein-eigener-Code');
select pg_temp.scheitert('Code zu kurz','select public.code_anlegen(''kurz'',''abc-123'')','10 bis 64');
select pg_temp.gleich('Code nur als Hash',(select count(*) from public.zugangscodes where length(hash)=64),2);
select pg_temp.gleich('Demo-Link',(select count(*) from public.demo_link() l where l ~ '^https://x\.example/app/demo/#[A-Za-z0-9_-]{22}$'),1);
set role anon;
select pg_temp.gleich('Code gilt, egal wie geschrieben',(select count(*) from unnest(array['Mein-eigener-Code','meineigenercode',' MEIN EIGENER CODE ']) c where public.code_gueltig(c)),3);
select pg_temp.gleich('falscher und leerer Code',(select count(*) from unnest(array['','x',null,'Mein-eigener-Code2']) c where public.code_gueltig(c)),0);
select pg_temp.scheitert('Codes lesen','select * from public.zugangscodes','permission denied');
select pg_temp.scheitert('Geheimnisse lesen','select * from public.geheimnisse','permission denied');
select pg_temp.scheitert('Code anlegen','select public.code_anlegen(''x'')','permission denied');
select pg_temp.scheitert('Demo-Link erzeugen','select public.demo_link()','permission denied');
/* Ohne Kopf und mit fremdem Kopf sieht man nichts */
select pg_temp.gleich('ohne Kopf',(select count(*) from public.items),0);
select pg_temp.liste('d'),pg_temp.gleich('fremde Liste',(select count(*) from public.items),0);
select pg_temp.scheitert('in fremde Liste schreiben','insert into public.items(list_id,id,data) values(repeat(''c'',64),''i9'',repeat(''x'',40))','row-level security');
/* Neue Liste nur mit Code oder mit einer bestehenden Liste als Beleg */
select pg_temp.scheitert('neue Liste ohne Code','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i1'',repeat(''y'',40))','Zugangscode');
select pg_temp.liste('d','falscher-code');
select pg_temp.scheitert('neue Liste mit falschem Code','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i1'',repeat(''y'',40))','Zugangscode');
select pg_temp.liste('d',null,'9');
select pg_temp.scheitert('Beleg gibt es nicht','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i1'',repeat(''y'',40))','Zugangscode');
begin;
select pg_temp.liste('d',null,'c');
insert into public.items(list_id,id,data) values(repeat('d',64),'i1',repeat('y',40));
rollback;
/* Gäste: Sobald eine Liste einen Gast-Link hat, zählt sie nur noch mit dem Nachweis eines Mitglieds. Den ersten Nachweis kann niemand ändern. */
begin;
select pg_temp.gleich('ungültiger Nachweis',(select count(*) from unnest(array[null,'','x',repeat('G',64)]) m where public.gast_freigeben(repeat('c',64),m)),0);
select pg_temp.gleich('unbekannte Liste',public.gast_freigeben(repeat('9',64),repeat('1',64))::int,0);
select pg_temp.gleich('Mitglied gibt frei',public.gast_freigeben(repeat('c',64),repeat('1',64))::int,1);
select pg_temp.gleich('noch einmal',public.gast_freigeben(repeat('c',64),repeat('1',64))::int,1);
select pg_temp.gleich('Gast will den Nachweis ändern',public.gast_freigeben(repeat('c',64),repeat('2',64))::int,0);
select pg_temp.scheitert('Nachweise lesen','select * from public.gastlisten','permission denied');
select pg_temp.liste('d',null,'c');
select pg_temp.scheitert('Gast legt Liste an','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i1'',repeat(''y'',40))','Zugangscode');
select pg_temp.liste('d',null,'c','2');
select pg_temp.scheitert('Gast mit falschem Nachweis','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i1'',repeat(''y'',40))','Zugangscode');
select pg_temp.liste('c');
insert into public.items(list_id,id,data,t) values(repeat('c',64),'i7',repeat('y',40),1);
select pg_temp.gleich('Gast schreibt in seine Liste',(select count(*) from public.items where id='i7'),1);
select pg_temp.liste('d',null,'c','1');
insert into public.items(list_id,id,data) values(repeat('d',64),'i1',repeat('y',40));
rollback;
select pg_temp.liste('d','mein-eigener-code');
/* Neuere Änderung gewinnt, ältere wird still verworfen */
insert into public.items(list_id,id,data,t) values(repeat('d',64),'i1',repeat('y',40),5);
insert into public.items(list_id,id,data,t) values(repeat('d',64),'i1',repeat('z',40),4) on conflict(list_id,id) do update set data=excluded.data,t=excluded.t;
select pg_temp.gleich('ältere Änderung',(select t from public.items where data=repeat('y',40)),5);
insert into public.items(list_id,id,data,t) values(repeat('d',64),'i1',repeat('z',40),6) on conflict(list_id,id) do update set data=excluded.data,t=excluded.t;
select pg_temp.gleich('neuere Änderung',(select t from public.items where data=repeat('z',40)),6);
/* Größe je Zeilenart */
select pg_temp.scheitert('Produkt zu groß','insert into public.items(list_id,id,data) values(repeat(''d'',64),''i2'',repeat(''x'',4097))','items_data_len');
select pg_temp.scheitert('Name zu groß','insert into public.items(list_id,id,data) values(repeat(''d'',64),''mname'',repeat(''x'',1025))','items_data_len');
insert into public.items(list_id,id,data) values(repeat('d',64),'s1',repeat('x',16384));
/* Umzug auf ein neues Gerät: Das Paket trägt von Anfang an den Löschvermerk und wird nach dem Abholen geleert (Liste d ist die neue Liste) */
insert into public.items(list_id,id,data,deleted,t) values(repeat('d',64),'u0',repeat('x',16000),true,1);
select pg_temp.gleich('Paket lesbar',(select count(*) from public.items where id='u0' and length(data)=16000),1);
insert into public.items(list_id,id,data,deleted,t) values(repeat('d',64),'u0',repeat('x',40),true,2) on conflict(list_id,id) do update set data=excluded.data,deleted=excluded.deleted,t=excluded.t;
select pg_temp.gleich('Paket geleert',(select count(*) from public.items where id='u0' and length(data)=40),1);
/* Volle Liste: Neues scheitert, Ändern und Löschen gehen */
select pg_temp.liste('a');
select pg_temp.scheitert('volle Liste','insert into public.items(list_id,id,data) values(repeat(''a'',64),''i3001'',repeat(''x'',40))','voll');
insert into public.items(list_id,id,data,deleted,t) values(repeat('a',64),'i1',repeat('x',40),true,2) on conflict(list_id,id) do update set data=excluded.data,deleted=excluded.deleted,t=excluded.t;
select pg_temp.gleich('Löschvermerk in voller Liste',(select count(*) from public.items where deleted),1);
/* Höchstens 100 große Zeilen je Liste, auch wenn eine kleine Zeile später wächst. Kleine Zeilen gehen weiter. */
select pg_temp.liste('d');
insert into public.items(list_id,id,data) select repeat('d',64),'s'||n,repeat('x',5000) from generate_series(2,100) n;
select pg_temp.scheitert('101. große Zeile','insert into public.items(list_id,id,data) values(repeat(''d'',64),''s101'',repeat(''x'',5000))','grosse Zeilen');
insert into public.items(list_id,id,data,t) values(repeat('d',64),'s102',repeat('x',40),1);
select pg_temp.scheitert('kleine Zeile wächst','update public.items set data=repeat(''x'',5000),t=2 where id=''s102''','grosse Zeilen');
update public.items set data=repeat('z',6000),t=2 where id='s100';
select pg_temp.gleich('große Zeile bleibt änderbar',(select count(*) from public.items where data=repeat('z',6000)),1);
/* Die App selbst darf nichts löschen und den Zähler nicht lesen */
select pg_temp.scheitert('löschen','delete from public.items','permission denied');
select pg_temp.scheitert('Zähler lesen','select * from public.neue_listen','permission denied');
/* Höchstens 100 neue Listen je Stunde. Eine Liste zählt einmal, auch mit vielen Zeilen. Bestehende Listen laufen weiter. */
reset role;
select pg_temp.gleich('neue Listen gezählt',(select sum(anzahl) from public.neue_listen),1);
update public.neue_listen set anzahl=100;
set role anon;
select pg_temp.liste('e','mein-eigener-code');
select pg_temp.scheitert('101. neue Liste','insert into public.items(list_id,id,data) values(repeat(''e'',64),''i1'',repeat(''x'',40))','keine neuen Listen');
select pg_temp.liste('d');
insert into public.items(list_id,id,data) values(repeat('d',64),'i5',repeat('x',40));
reset role;
insert into public.neue_listen values(now()-interval '2 days',7);
set role anon;
reset role;
insert into public.gastlisten values(repeat('b',64),'x'),(repeat('c',64),'x');
set role anon;
/* Aufräumen entfernt alte Löschvermerke, alte Zähler und die Liste, die 24 Monate niemand benutzt hat */
select public.aufraeumen();
reset role;
select pg_temp.gleich('verwaiste Liste',(select count(*) from public.items where list_id=repeat('b',64)),0);
select pg_temp.gleich('Nachweise verwaister Listen weg',(select count(*) from public.gastlisten),1);
select pg_temp.gleich('benutzte Liste',(select count(*) from public.items where list_id=repeat('c',64)),2);
select pg_temp.gleich('nicht abgeholtes Paket',(select count(*) from public.items where list_id=repeat('f',64)),0);
select pg_temp.gleich('frische Löschvermerke bleiben',(select count(*) from public.items where deleted),2);
select pg_temp.gleich('alter Zähler weg',(select count(*) from public.neue_listen),1);
select pg_temp.gleich('alle Zeilen',(select count(*) from public.items),3000+2+104);
\o
\echo Datenbank: alle Prüfungen bestanden
