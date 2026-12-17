-- Unique usernames, used for tagging people (@username) and for search.
-- Format: 3-20 characters, only a-z, 0-9 and _. Matches lib/username.ts in the app.

alter table public.profiles add column if not exists username text;

-- Makes a free username from a person's name: "Emilija Nikolić" -> "emilija_nikolic", and
-- "emilija_nikolic2" if that one is taken.
create or replace function public.generate_username(source text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text := lower(coalesce(source, ''));
  candidate text;
  n integer := 1;
begin
  -- Serbian Cyrillic and Latin letters to plain a-z.
  base := replace(replace(replace(base, 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz');
  base := replace(replace(base, 'ђ', 'dj'), 'đ', 'dj');
  base := translate(base, 'абвгдежзијклмнопрстћуфхцчш', 'abvgdezzijklmnoprstcufhccs');
  base := translate(base, 'čćšžáàâäãåéèêëíìîïóòôöõúùûüñç', 'ccszaaaaaaeeeeiiiiooooouuuunc');
  base := regexp_replace(base, '[^a-z0-9]+', '_', 'g');
  base := btrim(left(btrim(base, '_'), 20), '_');
  if char_length(base) < 3 then
    base := 'user';
  end if;

  candidate := base;
  while exists (select 1 from public.profiles p where p.username = candidate) loop
    n := n + 1;
    candidate := left(base, 20 - char_length(n::text)) || n::text;
  end loop;
  return candidate;
end;
$$;

-- Only for the trigger below, not callable through the API.
revoke execute on function public.generate_username(text) from public, anon, authenticated;

-- Give everyone who already has an account a username.
do $$
declare
  person record;
begin
  for person in select id, full_name from public.profiles where username is null order by created_at loop
    update public.profiles set username = public.generate_username(person.full_name) where id = person.id;
  end loop;
end;
$$;

alter table public.profiles alter column username set not null;

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');

create unique index if not exists profiles_username_key on public.profiles (username);

-- New accounts: use the username chosen at sign-up (stored in the auth user's metadata). If there
-- is none, or someone took it in the meantime, make one from the name, so sign-up never fails.
create or replace function public.set_profile_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb;
  wanted text;
begin
  if new.username is not null then
    return new;
  end if;

  select u.raw_user_meta_data into meta from auth.users u where u.id = new.id;
  wanted := lower(meta ->> 'username');

  if wanted ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles p where p.username = wanted) then
    new.username := wanted;
  else
    new.username := public.generate_username(coalesce(new.full_name, meta ->> 'full_name'));
  end if;
  return new;
end;
$$;

drop trigger if exists set_profile_username on public.profiles;
create trigger set_profile_username
  before insert on public.profiles
  for each row execute function public.set_profile_username();

-- The sign-up form checks whether a username is free before the person is logged in.
grant select (username) on public.profiles to anon;
grant update (username) on public.profiles to authenticated;

notify pgrst, 'reload schema';
