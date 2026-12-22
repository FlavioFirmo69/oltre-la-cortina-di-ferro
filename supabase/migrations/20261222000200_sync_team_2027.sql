-- Keep the draw and archived seasons fixed. Only confirmed team details follow registration.
create function public.sync_team_2027() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.league_entries
  set team = new.team, kit = new.kit
  where season_id = '2027' and candidate_id = new.id
    and (team is distinct from new.team or kit is distinct from new.kit);
  return new;
end;
$$;
revoke all on function public.sync_team_2027() from public, anon, authenticated;

create trigger sync_team_2027 after update of team, kit, status on public.candidates
for each row when (new.status = 'confirmed' and new.team is not null)
execute function public.sync_team_2027();

update public.league_entries e set team = c.team, kit = c.kit
from public.candidates c
where e.season_id = '2027' and e.candidate_id = c.id
  and c.status = 'confirmed' and c.team is not null
  and (e.team is distinct from c.team or e.kit is distinct from c.kit);
