-- Coppa Italia 1982. Only the three open group fixtures and knockout games can change.
create table public.cup82_matches(
 id text primary key, pool int, seq int not null, home text, away text,
 hg integer, ag integer, prev_home text references public.cup82_matches(id),
 prev_away text references public.cup82_matches(id), locked boolean not null,
 hp integer, ap integer, revision integer not null default 0,
 winner text generated always as (case when hg>ag or hp>ap then home when ag>hg or ap>hp then away end) stored,
 constraint valid_score check (
 (hg is null and ag is null and hp is null and ap is null) or
 (home is not null and away is not null and hg is not null and ag is not null
 and hg between 0 and 99 and ag between 0 and 99 and
 case when pool is null and hg=ag then hp is not null and ap is not null and hp between 0 and 99 and ap between 0 and 99 and hp<>ap
 else hp is null and ap is null end))
);
create table public.cup82_history(
 event_id bigint generated always as identity primary key,
 changed_at timestamptz not null default clock_timestamp(), before_row jsonb, after_row jsonb not null
);
alter table public.cup82_matches enable row level security;
alter table public.cup82_history enable row level security;
revoke all on public.cup82_matches,public.cup82_history from public,anon,authenticated;
grant select on public.cup82_matches to anon,authenticated;
create policy cup82_read on public.cup82_matches for select to anon,authenticated using(true);
create function public.cup82_audit() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.cup82_history(before_row,after_row) values(to_jsonb(old),to_jsonb(new));
 return new;
end $$;
revoke all on function public.cup82_audit() from public,anon,authenticated;
create trigger cup82_changes after insert or update on public.cup82_matches for each row execute function public.cup82_audit();

insert into public.cup82_matches(id,pool,seq,home,away,hg,ag,prev_home,prev_away,locked) values
('G1-1',1,1,'Torino','Juventus',4,0,null,null,true),
('G1-2',1,2,'Perugia','Rimini',1,0,null,null,true),
('G1-3',1,3,'Cavese','Torino',2,3,null,null,true),
('G1-4',1,4,'Juventus','Perugia',0,1,null,null,true),
('G1-5',1,5,'Rimini','Juventus',1,1,null,null,true),
('G1-6',1,6,'Perugia','Cavese',0,1,null,null,true),
('G1-7',1,7,'Torino','Perugia',1,0,null,null,true),
('G1-8',1,8,'Cavese','Rimini',1,0,null,null,true),
('G1-9',1,9,'Juventus','Cavese',0,3,null,null,true),
('G1-10',1,10,'Rimini','Torino',0,3,null,null,true),
('G2-1',2,1,'Catanzaro','Palermo',0,2,null,null,true),
('G2-2',2,2,'Pistoiese','Cesena',0,1,null,null,true),
('G2-3',2,3,'Palermo','Pistoiese',2,2,null,null,true),
('G2-4',2,4,'Catania','Catanzaro',3,0,null,null,true),
('G2-5',2,5,'Cesena','Catania',4,0,null,null,true),
('G2-6',2,6,'Catanzaro','Pistoiese',0,2,null,null,true),
('G2-7',2,7,'Palermo','Cesena',0,2,null,null,true),
('G2-8',2,8,'Catania','Pistoiese',0,1,null,null,true),
('G2-9',2,9,'Cesena','Catanzaro',4,1,null,null,true),
('G2-10',2,10,'Palermo','Catania',3,1,null,null,true),
('G3-1',3,1,'Inter','Verona',1,1,null,null,true),
('G3-2',3,2,'Milan','SPAL',0,0,null,null,true),
('G3-3',3,3,'Verona','Milan',1,4,null,null,true),
('G3-4',3,4,'Pescara','Inter',1,0,null,null,true),
('G3-5',3,5,'SPAL','Pescara',1,0,null,null,true),
('G3-6',3,6,'Inter','Milan',0,0,null,null,true),
('G3-7',3,7,'Verona','SPAL',0,3,null,null,true),
('G3-8',3,8,'Pescara','Milan',2,0,null,null,true),
('G3-9',3,9,'SPAL','Inter',0,2,null,null,true),
('G3-10',3,10,'Verona','Pescara',0,4,null,null,true),
('G4-1',4,1,'Sampdoria','Como',1,0,null,null,true),
('G4-2',4,2,'Sambenedettese','Brescia',1,0,null,null,true),
('G4-3',4,3,'Como','Sambenedettese',0,0,null,null,true),
('G4-4',4,4,'Avellino','Sampdoria',0,5,null,null,true),
('G4-5',4,5,'Brescia','Avellino',2,0,null,null,true),
('G4-6',4,6,'Sampdoria','Sambenedettese',1,0,null,null,true),
('G4-7',4,7,'Como','Brescia',0,0,null,null,true),
('G4-8',4,8,'Avellino','Sambenedettese',0,3,null,null,true),
('G4-9',4,9,'Brescia','Sampdoria',1,0,null,null,true),
('G4-10',4,10,'Como','Avellino',1,0,null,null,true),
('G5-1',5,1,'Bari','Napoli',0,5,null,null,true),
('G5-2',5,2,'Bologna','Lazio',0,3,null,null,true),
('G5-3',5,3,'Napoli','Bologna',0,1,null,null,true),
('G5-4',5,4,'Reggiana','Bari',0,0,null,null,true),
('G5-5',5,5,'Lazio','Reggiana',0,1,null,null,true),
('G5-6',5,6,'Bari','Bologna',0,2,null,null,true),
('G5-7',5,7,'Napoli','Lazio',1,1,null,null,true),
('G5-8',5,8,'Reggiana','Bologna',2,0,null,null,true),
('G5-9',5,9,'Lazio','Bari',0,1,null,null,true),
('G5-10',5,10,'Napoli','Reggiana',0,1,null,null,true),
('G6-1',6,1,'Fiorentina','Foggia',0,2,null,null,true),
('G6-2',6,2,'Genoa','Udinese',2,0,null,null,true),
('G6-3',6,3,'Foggia','Genoa',2,2,null,null,true),
('G6-4',6,4,'Varese','Fiorentina',0,0,null,null,true),
('G6-5',6,5,'Udinese','Varese',0,2,null,null,true),
('G6-6',6,6,'Fiorentina','Genoa',0,2,null,null,true),
('G6-7',6,7,'Foggia','Udinese',1,0,null,null,true),
('G6-8',6,8,'Varese','Genoa',0,1,null,null,true),
('G6-9',6,9,'Udinese','Fiorentina',1,0,null,null,true),
('G6-10',6,10,'Foggia','Varese',2,0,null,null,true),
('G7-1',7,1,'Lecce','Cagliari',0,1,null,null,true),
('G7-2',7,2,'Salernitana','Ternana',4,1,null,null,true),
('G7-3',7,3,'Cagliari','Salernitana',0,2,null,null,true),
('G7-4',7,4,'Ascoli','Lecce',1,0,null,null,true),
('G7-5',7,5,'Ternana','Ascoli',0,1,null,null,true),
('G7-6',7,6,'Lecce','Salernitana',0,2,null,null,true),
('G7-7',7,7,'Cagliari','Ternana',1,1,null,null,true),
('G7-8',7,8,'Ascoli','Salernitana',0,1,null,null,true),
('G7-9',7,9,'Ternana','Lecce',1,2,null,null,true),
('G7-10',7,10,'Cagliari','Ascoli',null,null,null,null,false),
('G8-1',8,1,'Roma','Pisa',0,1,null,null,true),
('G8-2',8,2,'Cremonese','Monza',0,4,null,null,true),
('G8-3',8,3,'Pisa','Cremonese',2,1,null,null,true),
('G8-4',8,4,'Atalanta','Roma',0,2,null,null,true),
('G8-5',8,5,'Monza','Atalanta',2,1,null,null,true),
('G8-6',8,6,'Roma','Cremonese',1,1,null,null,true),
('G8-7',8,7,'Pisa','Monza',3,0,null,null,true),
('G8-8',8,8,'Atalanta','Cremonese',1,0,null,null,true),
('G8-9',8,9,'Monza','Roma',null,null,null,null,false),
('G8-10',8,10,'Pisa','Atalanta',null,null,null,null,false),
('O1',null,1,'Torino',null,null,null,null,null,false),
('O3',null,2,'Cesena',null,null,null,null,null,false),
('O5',null,3,'Pescara','Foggia',null,null,null,null,false),
('O7',null,4,'Reggiana','Sambenedettese',null,null,null,null,false),
('O2',null,5,'Salernitana','Cavese',null,null,null,null,false),
('O4',null,6,'Pisa','Palermo',null,null,null,null,false),
('O6',null,7,'Genoa','SPAL',null,null,null,null,false),
('O8',null,8,'Sampdoria','Bologna',null,null,null,null,false),
('Q1',null,9,null,null,null,null,'O1','O3',false),
('Q2',null,10,null,null,null,null,'O5','O7',false),
('Q3',null,11,null,null,null,null,'O2','O4',false),
('Q4',null,12,null,null,null,null,'O6','O8',false),
('SF1',null,13,null,null,null,null,'Q1','Q2',false),
('SF2',null,14,null,null,null,null,'Q3','Q4',false),
('FIN',null,15,null,null,null,null,'SF1','SF2',false);

create function public.save_cup82(p_id text,p_revision integer,p_hg integer,p_ag integer,p_hp integer,p_ap integer)
returns setof public.cup82_matches language plpgsql security definer set search_path='' as $$
declare
 v integer;
 m public.cup82_matches%rowtype;
 a text;
 b text;
begin
 perform pg_advisory_xact_lock(1982,82);
 select max(revision) into v from public.cup82_matches;
 if p_revision is distinct from v then raise exception 'Archivio aggiornato da un altro dispositivo'; end if;
 select * into m from public.cup82_matches where id=p_id;
 if not found or m.locked or m.home is null or m.away is null or (m.pool is not null and p_hg is null)
 then raise exception 'Gara non modificabile'; end if;
 if (m.hg,m.ag,m.hp,m.ap) is distinct from (p_hg,p_ag,p_hp,p_ap) then
   v:=v+1;
   update public.cup82_matches set hg=p_hg,ag=p_ag,hp=p_hp,ap=p_ap,revision=v where id=p_id;
   -- G7: Ascoli precede Cagliari di un punto. G8: il Pisa ha vinto col Monza,
   -- il Monza ha vinto con l'Atalanta. A pari punti vale lo scontro diretto.
   for m in select * from public.cup82_matches where pool is null order by seq loop
     a:=m.home; b:=m.away;
     if m.id='O1' then
       select case when hg is null then null when hg>ag then home else away end into b from public.cup82_matches where id='G7-10';
     elsif m.id='O3' then
       select case when hg is null or (select hg from public.cup82_matches where id='G8-10') is null then null
          when ag>hg then away else home end into b from public.cup82_matches where id='G8-9';
     elsif m.prev_home is not null then
       select winner into a from public.cup82_matches where id=m.prev_home;
       select winner into b from public.cup82_matches where id=m.prev_away;
     end if;
     if (a,b) is distinct from (m.home,m.away) then
       update public.cup82_matches set home=a,away=b,hg=null,ag=null,hp=null,ap=null,revision=v where id=m.id;
     end if;
   end loop;
 end if;
 return query select * from public.cup82_matches;
end $$;
revoke all on function public.save_cup82(text,integer,integer,integer,integer,integer) from public;
grant execute on function public.save_cup82(text,integer,integer,integer,integer,integer) to anon,authenticated;
alter publication supabase_realtime add table public.cup82_matches;
notify pgrst,'reload schema';
