-- Staged only. Kept outside migrations until the frontend and Supabase Auth are ready.
create schema club_private;
revoke all on schema club_private from public,anon,authenticated;
create table club_private.access (
 candidate_id text primary key references public.candidates(id),
 user_id uuid unique references auth.users(id),
 role text not null check(role in ('admin','member')),
 enabled boolean not null default true
);
insert into club_private.access(candidate_id,role)
select id,case when id='p1' then 'admin' else 'member' end from public.candidates;
create table club_private.audit(
 id bigint generated always as identity primary key,
 at timestamptz not null default clock_timestamp(), actor text not null references public.candidates(id),
 entity text not null, item text, previous jsonb, updated jsonb
);
create function club_private.guard_write() returns trigger language plpgsql security definer set search_path='' as $$
declare
 actor club_private.access%rowtype;
 a jsonb:=to_jsonb(old); b jsonb:=to_jsonb(new);
begin
 select * into actor from club_private.access where user_id=auth.uid() and enabled;
 if not found then raise exception 'Accesso riservato ai soci' using errcode='42501'; end if;
 if actor.role<>'admin' and (
   tg_table_name='historical_articles' or
   (tg_table_name='candidates' and (actor.candidate_id<>new.id::text or b->>'status'<>'confirmed')) or
   (tg_table_name='league_matches' and b->>'home_score' is null) or
   (tg_table_name in ('fa82_matches','cup82_matches') and a->>'hg' is not null and b->>'hg' is null)
 ) then raise exception 'Operazione riservata agli amministratori' using errcode='42501'; end if;
 insert into club_private.audit(actor,entity,item,previous,updated)
 values(actor.candidate_id,tg_table_name,coalesce(b->>'slug',b->>'id'),a,b);
 return new;
end $$;
revoke all on function club_private.guard_write() from public,anon,authenticated;
do $$
declare t text; f regprocedure;
begin
 foreach t in array array['candidates','league_matches','cup82_matches','fa82_matches','historical_articles'] loop
   execute format('create trigger club_guard after insert or update on public.%I for each row execute function club_private.guard_write()',t);
 end loop;
 for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace
 and proname in ('save_registration','save_match_result','save_cup82','save_fa82','publish_historical_article') loop
   execute format('revoke execute on function %s from public,anon',f);
   execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
create function public.club_identity() returns table(id text,name text,role text)
language sql stable security definer set search_path='' as $$
 select a.candidate_id,c.name,a.role from club_private.access a join public.candidates c on c.id=a.candidate_id
 where a.user_id=auth.uid() and a.enabled
$$;
revoke all on function public.club_identity() from public,anon;
grant execute on function public.club_identity() to authenticated;
