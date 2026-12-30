alter table public.fa82_teams add column owner_fixed boolean not null default false;
update public.fa82_teams set owner_fixed=true where owner_id is not null;

create function public.assign_fa82(p_team text,p_previous text,p_owner text)
returns void language plpgsql security definer set search_path='' as $$
declare actor_id text;
begin
 select candidate_id into actor_id from club_private.access
 where user_id=auth.uid() and enabled and role='admin';
 if actor_id is null then raise insufficient_privilege; end if;
 if p_owner is not null and not exists(select 1 from club_private.access where candidate_id=p_owner)
 then raise exception 'Socio non valido'; end if;
 update public.fa82_teams set owner_id=p_owner
 where name=p_team and not owner_fixed and owner_id is not distinct from p_previous;
 if not found then raise exception 'Assegnazione non disponibile'; end if;
 insert into club_private.audit(actor,entity,item,previous,updated)
 values(actor_id,'fa82_teams',p_team,jsonb_build_object('owner_id',p_previous),jsonb_build_object('owner_id',p_owner));
end $$;
revoke all on function public.assign_fa82(text,text,text) from public,anon;
grant execute on function public.assign_fa82(text,text,text) to authenticated;
do $$
begin
 if exists(select from pg_publication where pubname='supabase_realtime')
 and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='fa82_teams')
 then alter publication supabase_realtime add table public.fa82_teams; end if;
end $$;
