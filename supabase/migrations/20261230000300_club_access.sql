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
 select * into actor from club_private.access where user_id=auth.uid() and enabled for share;
 if not found then raise exception 'Accesso riservato ai soci' using errcode='42501'; end if;
 if actor.role<>'admin' and (
   tg_table_name='historical_articles' or
   (tg_table_name='candidates' and (actor.candidate_id<>(b->>'id') or b->>'status'<>'confirmed')) or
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

-- Only invited addresses can create an account. No invite tokens are stored in profile metadata.
create table club_private.invites(
 candidate_id text primary key references club_private.access(candidate_id),
 email text not null unique, digest text not null unique, expires timestamptz not null
);
revoke all on all tables in schema club_private from public,anon,authenticated;
create function club_private.accept_invite() returns trigger language plpgsql security definer set search_path='' as $$
declare member_id text;
begin
 delete from club_private.invites where email=lower(trim(new.email)) and expires>now()
 and digest=encode(sha256(convert_to(new.raw_user_meta_data->>'club_invite','UTF8')),'hex')
 returning candidate_id into member_id;
 if member_id is null then raise exception 'Invito riservato ai soci'; end if;
 update club_private.access set user_id=new.id where candidate_id=member_id and enabled and user_id is null;
 if not found then raise exception 'Profilo non disponibile'; end if;
 update auth.users set raw_user_meta_data=raw_user_meta_data-'club_invite' where id=new.id;
 return new;
end $$;
revoke all on function club_private.accept_invite() from public,anon,authenticated;
create trigger club_invited_only after insert on auth.users for each row execute function club_private.accept_invite();

create function public.club_admin(action text,member_id text default null,address text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare token text; result jsonb;
begin
 if not exists(select 1 from public.club_identity() where role='admin') then raise exception 'Riservato' using errcode='42501';end if;
 if action='members' then
   select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'role',a.role,'enabled',a.enabled,'active',a.user_id is not null) order by c.ranking)
    into result from public.candidates c join club_private.access a on a.candidate_id=c.id;
 elsif action='audit' then
   select coalesce(jsonb_agg(to_jsonb(x)),'[]') into result from (
    select a.at,c.name,a.entity,a.item,a.previous,a.updated from club_private.audit a join public.candidates c on c.id=a.actor order by a.id desc limit 100
   ) x;
 elsif action='invite' then
   if address is null or address not like '%_@_%._%' or length(address)>254 then raise exception 'Email non valida';end if;
   token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
   insert into club_private.invites select candidate_id,lower(trim(address)),encode(sha256(convert_to(token,'UTF8')),'hex'),now()+interval '48 hours'
     from club_private.access where enabled and candidate_id=member_id and role='member' and user_id is null
     on conflict(candidate_id) do update set digest=excluded.digest,email=excluded.email,expires=excluded.expires;
   if not found then raise exception 'Profilo non disponibile';end if;
   result:=to_jsonb(token);
 elsif action='toggle' then
   update club_private.access set enabled=not enabled where role='member' and candidate_id=member_id;
   if not found then raise exception 'Profilo non disponibile';end if;
   delete from club_private.invites where candidate_id=member_id;
   result:='true'::jsonb;
 else raise exception 'Azione non valida';end if;
 return result;
end $$;
revoke all on function public.club_admin(text,text,text) from public,anon;
grant execute on function public.club_admin(text,text,text) to authenticated;
notify pgrst,'reload schema';
