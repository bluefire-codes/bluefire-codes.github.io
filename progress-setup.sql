-- Run once in BlueFire's Supabase SQL Editor. No user IDs or keys required.
begin;
create table if not exists public.bluefire_progress (
  player uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null,
  best bigint not null default 0 check (best >= 0),
  run jsonb check (jsonb_typeof(run) = 'object' and octet_length(run::text) <= 60000),
  updated_at timestamptz not null default now()
);
alter table public.bluefire_progress enable row level security;
revoke all on public.bluefire_progress from public, anon, authenticated;
grant select on public.bluefire_progress to authenticated;
drop policy if exists read_own_run on public.bluefire_progress;
create policy read_own_run on public.bluefire_progress for select to authenticated
  using (player = (select auth.uid()));

-- The signed-in identity comes from Supabase. A stale tab cannot replace a newer run.
create or replace function public.bluefire_save_progress(
  expected uuid, next_revision uuid, high_score bigint, checkpoint jsonb
) returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or next_revision is null or next_revision = expected then
    raise exception 'Invalid save request';
  end if;
  if expected is null then
    insert into public.bluefire_progress (player, revision, best, run)
    values (owner_id, next_revision, high_score, checkpoint)
    on conflict (player) do nothing;
  else
    update public.bluefire_progress set
      revision = next_revision, best = greatest(best, high_score),
      run = checkpoint, updated_at = now()
    where player = owner_id and revision = expected;
  end if;
  if found then return true; end if;
  -- A previous response could have been lost after a successful commit.
  return exists (select 1 from public.bluefire_progress
                 where player = owner_id and revision = next_revision);
end;
$$;

revoke all on function public.bluefire_save_progress(uuid,uuid,bigint,jsonb) from public, anon;
grant execute on function public.bluefire_save_progress(uuid,uuid,bigint,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
