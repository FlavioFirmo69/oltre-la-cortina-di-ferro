-- FA Cup 1981–82. Tournament-specific ownership independent of registrations.
create table public.fa82_teams (
 name text primary key, kit text not null,
 owner_id text references public.candidates(id)
);
alter table public.fa82_teams enable row level security;
revoke all on public.fa82_teams from public,anon,authenticated;
grant select on public.fa82_teams to anon,authenticated;
create policy fa82_teams_read on public.fa82_teams for select to anon,authenticated using(true);
insert into public.fa82_teams(name,kit,owner_id) values
('Enfield','w',null),
('Crystal Palace','rb','p11'),
('Bournemouth','rk',null),
('Oxford United','y','p3'),
('Barnet','ok',null),
('Brighton','wb',null),
('Burnley','cl',null),
('Altrincham','rw',null),
('Watford','yr',null),
('Manchester United','r','p7'),
('Gillingham','b',null),
('Oldham Athletic','b',null),
('Leicester City','b',null),
('Southampton','wr',null),
('Notts County','wk',null),
('Aston Villa','cl','p6'),
('Nottingham Forest','r',null),
('Wrexham','r',null),
('Bolton Wanderers','w',null),
('Derby County','w',null),
('Wolves','o',null),
('Leeds United','w',null),
('West Brom','nb',null),
('Blackburn','half',null),
('Luton Town','w','p2'),
('Swindon Town','r',null),
('Shrewsbury Town','b',null),
('Port Vale','w',null),
('Doncaster Rovers','w',null),
('Cambridge United','o',null),
('Newcastle United','wk',null),
('Colchester United','b',null),
('Tottenham Hotspur','w','p4'),
('Arsenal','rs',null),
('Manchester City','s',null),
('Cardiff City','b',null),
('QPR','hoops',null),
('Middlesbrough','band',null),
('Barnsley','r',null),
('Blackpool','orange',null),
('Coventry City','s','p5'),
('Sheffield Wednesday','bw',null),
('West Ham','cl','p10'),
('Everton','b','p1'),
('Millwall','n','p9'),
('Grimsby Town','wk',null),
('Carlisle United','b',null),
('Huddersfield Town','bw',null),
('Chelsea','b',null),
('Hull City','ok',null),
('Scunthorpe United','cl',null),
('Hereford United','w',null),
('Stoke City','rw',null),
('Norwich City','yg','p8'),
('Rotherham United','r',null),
('Sunderland','rw',null),
('Peterborough United','b',null),
('Bristol City','r','p13'),
('Birmingham City','b',null),
('Ipswich Town','b',null),
('Leyton Orient','r',null),
('Charlton Athletic','r',null),
('Swansea City','w',null),
('Liverpool','r','p14');

create table public.fa82_matches(
 id integer primary key check(id between 1 and 63),
 stage integer not null check(stage between 1 and 6),
 home text references public.fa82_teams(name), away text references public.fa82_teams(name),
 prev_home integer references public.fa82_matches(id), prev_away integer references public.fa82_matches(id),
 hg integer, ag integer, hp integer, ap integer, revision integer not null default 0,
 winner text generated always as (case when hg>ag or hp>ap then home when ag>hg or ap>hp then away end) stored,
 check(home<>away),
 check((id<=32 and home is not null and away is not null and prev_home is null and prev_away is null)
 or (id>32 and prev_home is not null and prev_away is not null and prev_home<>prev_away and prev_home<id and prev_away<id)),
 check((hg is null and ag is null and hp is null and ap is null) or
 (home is not null and away is not null and hg is not null and ag is not null and hg between 0 and 99 and ag between 0 and 99 and
 case when hg=ag then hp is not null and ap is not null and hp between 0 and 99 and ap between 0 and 99 and hp<>ap
 else hp is null and ap is null end))
);
create table public.fa82_history(
 event_id bigint generated always as identity primary key,
 changed_at timestamptz not null default clock_timestamp(), before_row jsonb, after_row jsonb not null
);
alter table public.fa82_matches enable row level security;
alter table public.fa82_history enable row level security;
revoke all on public.fa82_matches,public.fa82_history from public,anon,authenticated;
grant select on public.fa82_matches to anon,authenticated;
create policy fa82_read on public.fa82_matches for select to anon,authenticated using(true);
create function public.fa82_audit() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.fa82_history(before_row,after_row) values(to_jsonb(old),to_jsonb(new));
 return new;
end $$;
revoke all on function public.fa82_audit() from public,anon,authenticated;
create trigger fa82_changes after insert or update on public.fa82_matches for each row execute function public.fa82_audit();


insert into public.fa82_matches(id,stage,home,away,prev_home,prev_away) values
(1,1,'Enfield','Crystal Palace',null,null),
(2,1,'Bournemouth','Oxford United',null,null),
(3,1,'Barnet','Brighton',null,null),
(4,1,'Burnley','Altrincham',null,null),
(5,1,'Watford','Manchester United',null,null),
(6,1,'Gillingham','Oldham Athletic',null,null),
(7,1,'Leicester City','Southampton',null,null),
(8,1,'Notts County','Aston Villa',null,null),
(9,1,'Nottingham Forest','Wrexham',null,null),
(10,1,'Bolton Wanderers','Derby County',null,null),
(11,1,'Wolves','Leeds United',null,null),
(12,1,'West Brom','Blackburn',null,null),
(13,1,'Luton Town','Swindon Town',null,null),
(14,1,'Shrewsbury Town','Port Vale',null,null),
(15,1,'Doncaster Rovers','Cambridge United',null,null),
(16,1,'Newcastle United','Colchester United',null,null),
(17,1,'Tottenham Hotspur','Arsenal',null,null),
(18,1,'Manchester City','Cardiff City',null,null),
(19,1,'QPR','Middlesbrough',null,null),
(20,1,'Barnsley','Blackpool',null,null),
(21,1,'Coventry City','Sheffield Wednesday',null,null),
(22,1,'West Ham','Everton',null,null),
(23,1,'Millwall','Grimsby Town',null,null),
(24,1,'Carlisle United','Huddersfield Town',null,null),
(25,1,'Chelsea','Hull City',null,null),
(26,1,'Scunthorpe United','Hereford United',null,null),
(27,1,'Stoke City','Norwich City',null,null),
(28,1,'Rotherham United','Sunderland',null,null),
(29,1,'Peterborough United','Bristol City',null,null),
(30,1,'Birmingham City','Ipswich Town',null,null),
(31,1,'Leyton Orient','Charlton Athletic',null,null),
(32,1,'Swansea City','Liverpool',null,null),
(33,2,null,null,1,3),
(34,2,null,null,9,10),
(35,2,null,null,4,2),
(36,2,null,null,5,6),
(37,2,null,null,7,8),
(38,2,null,null,13,14),
(39,2,null,null,17,18),
(40,2,null,null,11,12),
(41,2,null,null,21,19),
(42,2,null,null,15,16),
(43,2,null,null,20,22),
(44,2,null,null,23,24),
(45,2,null,null,27,28),
(46,2,null,null,29,30),
(47,2,null,null,31,32),
(48,2,null,null,25,26),
(49,3,null,null,33,34),
(50,3,null,null,35,36),
(51,3,null,null,37,38),
(52,3,null,null,39,40),
(53,3,null,null,41,42),
(54,3,null,null,43,44),
(55,3,null,null,45,46),
(56,3,null,null,47,48),
(57,4,null,null,49,50),
(58,4,null,null,51,52),
(59,4,null,null,53,54),
(60,4,null,null,55,56),
(61,5,null,null,57,58),
(62,5,null,null,59,60),
(63,6,null,null,61,62);

create function public.save_fa82(p_id integer,p_revision integer,p_hg integer,p_ag integer,p_hp integer,p_ap integer)
returns setof public.fa82_matches language plpgsql security definer set search_path='' as $$
declare
 v integer;
 m public.fa82_matches%rowtype;
 a text;
 b text;
begin
 perform pg_advisory_xact_lock(1982,83);
 select max(revision) into v from public.fa82_matches;
 if p_revision is distinct from v then raise exception 'Tabellone aggiornato da un altro dispositivo'; end if;
 select * into m from public.fa82_matches where id=p_id;
 if not found or m.home is null or m.away is null then raise exception 'Squadre non definite'; end if;
 if (m.hg,m.ag,m.hp,m.ap) is distinct from (p_hg,p_ag,p_hp,p_ap) then
   v:=v+1;
   update public.fa82_matches set hg=p_hg,ag=p_ag,hp=p_hp,ap=p_ap,revision=v where id=p_id;
   -- Each child is visited after its parents. Preserve scores whenever both sides stay unchanged.
   for m in select * from public.fa82_matches where id>p_id and prev_home is not null order by id loop
     select winner into a from public.fa82_matches where id=m.prev_home;
     select winner into b from public.fa82_matches where id=m.prev_away;
     if (a,b) is distinct from (m.home,m.away) then
       update public.fa82_matches set home=a,away=b,hg=null,ag=null,hp=null,ap=null,revision=v where id=m.id;
     end if;
   end loop;
 end if;
 return query select * from public.fa82_matches;
end $$;
revoke all on function public.save_fa82(integer,integer,integer,integer,integer,integer) from public;
grant execute on function public.save_fa82(integer,integer,integer,integer,integer,integer) to anon,authenticated;
alter publication supabase_realtime add table public.fa82_matches;
notify pgrst,'reload schema';
