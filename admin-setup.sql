-- BlueFire: replace only the UID inside these quotes, then run the whole
-- script as postgres in the Supabase SQL Editor. Keep your edited copy private.
begin;
select set_config('bluefire.first_admin', 'PASTE_YOUR_UID_HERE', true);

create schema if not exists bluefire_private;
revoke all on schema bluefire_private from public, anon, authenticated;
create table if not exists bluefire_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table bluefire_private.admins enable row level security;
revoke all on bluefire_private.admins from public, anon, authenticated;

do $$
declare
  first_id uuid := current_setting('bluefire.first_admin')::uuid;
begin
  if not exists (select 1 from auth.users where id = first_id
                 and email_confirmed_at is not null and deleted_at is null) then
    raise exception 'Select the UID of an existing email-confirmed account.';
  end if;
  insert into bluefire_private.admins values (first_id) on conflict do nothing;
end $$;

-- Nonmembers are ordinary users. Never trust signup metadata for authorization.
create or replace function public.bluefire_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from bluefire_private.admins a join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid() and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  );
$$;

create or replace function public.bluefire_members(page_number integer default 0)
returns table (uid uuid, email text, username text, verified boolean,
               is_admin boolean, total bigint)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.bluefire_is_admin() then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, left(u.raw_user_meta_data ->> 'username', 32),
           u.email_confirmed_at is not null, a.user_id is not null, count(*) over ()
    from auth.users u left join bluefire_private.admins a on a.user_id = u.id
    where u.deleted_at is null
    order by u.created_at desc, u.id
    limit 20 offset greatest(page_number, 0)::bigint * 20;
end;
$$;

create or replace function public.bluefire_set_admin(target_id uuid, enabled boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  -- Serialize concurrent changes so two admins cannot remove each other.
  lock table bluefire_private.admins in share row exclusive mode;
  if not public.bluefire_is_admin() or target_id = auth.uid() then
    raise exception 'Cannot change this role' using errcode = '42501';
  end if;
  if enabled is null or target_id is null then raise exception 'Missing role or user'; end if;
  if enabled then
    if not exists (select 1 from auth.users where id = target_id
                   and email_confirmed_at is not null and deleted_at is null) then
      raise exception 'Verified account required';
    end if;
    insert into bluefire_private.admins values (target_id) on conflict do nothing;
  else
    delete from bluefire_private.admins where user_id = target_id;
  end if;
end;
$$;

revoke all on function public.bluefire_is_admin(), public.bluefire_members(integer),
  public.bluefire_set_admin(uuid,boolean) from public, anon, authenticated;
grant execute on function public.bluefire_is_admin(), public.bluefire_members(integer),
  public.bluefire_set_admin(uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
