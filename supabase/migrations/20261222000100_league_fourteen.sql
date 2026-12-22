lock table public.candidates, public.league_entries, public.league_matches in access exclusive mode;
do $$
begin
 if exists(select from public.league_matches where season_id='2027' and (home_score is not null or away_score is not null))
 or (select count(*) from public.candidates where status='confirmed')<>12
 or not exists(select from public.candidates where id='p3' and team='Sparta Praga')
 or not exists(select from public.candidates where id='p12' and team in ('Magdeburg','Carl Zeiss Jena'))
 then raise exception 'Rosa o risultati cambiati, verificare prima di procedere'; end if;
end $$;

-- Conserva anche le chiavi delle gare referenziate dallo storico.
insert into public.league_entries
select '2027-original',candidate_id,division,seed,name,team,kit from public.league_entries where season_id='2027';
update public.league_matches set season_id='2027-original' where season_id='2027';

alter table public.candidates drop constraint candidates_ranking_check,
 add constraint candidates_ranking_check check(ranking between 1 and 14),
 drop constraint candidates_check,
 add constraint candidates_check check(
 (status='confirmed' and ((team is null and id in ('p13','p14')) or
 (team is not null and char_length(team) between 1 and 60 and team=btrim(team))))
 or (status<>'confirmed' and team is null));
alter table public.league_matches drop constraint league_matches_round_check,
 add constraint league_matches_round_check check(round between 1 and 14);

update public.candidates set team=case id when 'p3' then 'Universitatea Craiova' else 'Magdeburgo' end,
 kit=case when team='Magdeburg' then kit end, version=version+1,updated_at=now()
where id in ('p3','p12');
insert into public.candidates(id,ranking,name,status) values
 ('p13',13,'Diego','confirmed'),('p14',14,'Mirko','confirmed');
update public.league_entries set division='A' where season_id='2027' and candidate_id='p7';
update public.league_entries e set team=c.team,kit=c.kit from public.candidates c
where e.season_id='2027' and e.candidate_id=c.id and c.id in ('p3','p12');
insert into public.league_entries(season_id,candidate_id,division,seed,name,team)
select '2027',id,'B',ranking,name,'Da definire' from public.candidates where id in ('p13','p14');

-- Il giocatore con indice r riposa. Il ritorno inverte i campi.
insert into public.league_matches(id,season_id,division,round,match_date,home_id,away_id)
select concat('2027-v2-',d,'-',r+1,'-',slot),'2027',d,r+1,
 date '2027-01-11'+7*(r+case when r>=11 then 1 else 0 end),
 concat('p',base+mod(r+7+delta*signum,7)),concat('p',base+mod(r+7-delta*signum,7))
from (values ('A',1),('B',8)) divisions(d,base)
cross join generate_series(0,13) rounds(r)
cross join (values (1,1),(2,-2),(3,3)) pairs(slot,delta)
cross join lateral (select case when r<7 then 1 else -1 end signum) leg;
