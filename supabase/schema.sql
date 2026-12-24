-- RedLine database. Run once in Supabase: SQL Editor > New query > paste all of this > Run.
-- Who sees what:
--   user   their own workouts and logged sets
--   coach  also those of the people who accepted their invitation, and may change them
--   admin  everyone's, read only. Make someone an admin with supabase/make-admin.sql
begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Me' check (char_length(name) between 1 and 30),
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
);

-- "coach" may read and change the workouts and logged sets of "owner"
create table public.coaches (
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  coach uuid not null references public.profiles (id) on delete cascade,
  primary key (owner, coach),
  check (owner <> coach)
);
create index on public.coaches (coach);

create table public.workouts (
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  id text not null check (char_length(id) <= 40),
  name text not null check (char_length(name) <= 300),
  file_name text not null default '',
  added_at bigint not null,
  description text not null default '',
  days jsonb,
  plan_notes jsonb not null default '[]',
  sheets jsonb not null default '[]',
  primary key (owner, id),
  check (octet_length(days::text) + octet_length(plan_notes::text) + octet_length(sheets::text) < 3000000)
);

create table public.sessions (
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  workout_id text not null check (char_length(workout_id) <= 40),
  date date not null,
  log jsonb not null default '{}' check (octet_length(log::text) < 300000),
  updated_at timestamptz not null default now(),
  primary key (owner, workout_id, date)
);

-- a profile for every new account
create schema if not exists private;
create function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'name'), 30), ''), 'Me'));
  return new;
end $$;
create trigger redline_new_user after insert on auth.users
  for each row execute function private.new_user();

-- filled in by hand from the SQL Editor, the app cannot change it
create table private.admins (user_id uuid primary key references auth.users (id) on delete cascade);
alter table private.admins enable row level security;
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = auth.uid())
$$;

-- whose data the signed-in person may open and change
create function private.my_people() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select auth.uid() where auth.uid() is not null
  union all
  select owner from public.coaches where coach = auth.uid()
$$;
revoke all on function private.new_user(), private.my_people(), private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_people(), private.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.coaches enable row level security;
alter table public.workouts enable row level security;
alter table public.sessions enable row level security;

create policy "read own, athletes and coaches" on public.profiles for select to authenticated
  using (id in (select private.my_people())
    or id in (select c.coach from public.coaches c where c.owner = (select auth.uid())));
create policy "change own name" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read own links" on public.coaches for select to authenticated
  using ((select auth.uid()) in (owner, coach));
create policy "end own links" on public.coaches for delete to authenticated
  using ((select auth.uid()) in (owner, coach));

create policy "own and athletes" on public.workouts for all to authenticated
  using (owner in (select private.my_people())) with check (owner in (select private.my_people()));
create policy "own and athletes" on public.sessions for all to authenticated
  using (owner in (select private.my_people())) with check (owner in (select private.my_people()));

create policy "admin reads all" on public.profiles for select to authenticated using ((select private.is_admin()));
create policy "admin reads all" on public.workouts for select to authenticated using ((select private.is_admin()));
create policy "admin reads all" on public.sessions for select to authenticated using ((select private.is_admin()));
create function public.am_i_admin() returns boolean
language sql stable set search_path = '' as $$ select private.is_admin() $$;

-- invitations: the coach shares their code, the other person accepts it for themselves
create function public.my_invite_code() returns text
language sql stable security definer set search_path = '' as $$
  select invite_code from public.profiles where id = auth.uid()
$$;
create function public.invite_name(code text) returns text
language sql stable security definer set search_path = '' as $$
  select name from public.profiles where invite_code = code and id <> auth.uid()
$$;
create function public.accept_invite(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select id into c from public.profiles where invite_code = code and id <> auth.uid();
  if c is null then raise exception 'Invitation not found'; end if;
  insert into public.coaches (owner, coach) values (auth.uid(), c) on conflict do nothing;
end $$;

-- only signed-in people get in, and only to what the app uses
revoke all on public.profiles, public.coaches, public.workouts, public.sessions from anon, authenticated;
grant select (id, name), update (name) on public.profiles to authenticated;
grant select, delete on public.coaches to authenticated;
grant select, insert, update, delete on public.workouts, public.sessions to authenticated;
revoke all on function public.am_i_admin(), public.my_invite_code(), public.invite_name(text), public.accept_invite(text) from public, anon;
grant execute on function public.am_i_admin(), public.my_invite_code(), public.invite_name(text), public.accept_invite(text) to authenticated;

commit;
