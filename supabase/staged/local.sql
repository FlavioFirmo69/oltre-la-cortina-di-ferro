-- Local PostgreSQL only. No Supabase credentials, invitations or email delivery.
alter table auth.users add column verifier text not null;
create table club_private.invites(
 candidate_id text primary key references club_private.access(candidate_id),
 digest text not null unique, expires timestamptz not null
);
create table club_private.sessions(
 digest text primary key, user_id uuid not null references auth.users(id), expires timestamptz not null
);
grant select on public.members to authenticated;
