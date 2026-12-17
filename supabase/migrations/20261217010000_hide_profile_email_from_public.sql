-- Visitors who aren't logged in (the "anon" role, e.g. the public website) could read every
-- user's email from public.profiles. This lets them read every profile column except email.
--
-- Logged-in users ("authenticated") are not changed here: the app reads profiles with
-- select("*"), which needs every column. Hiding email from them too means first changing those
-- queries to list their columns.
--
-- RLS policies still decide which rows anon can see; this only removes the email column.

revoke select on public.profiles from anon;

grant select (
  id,
  role,
  is_dancer,
  is_organizer,
  full_name,
  city,
  avatar_url,
  bio,
  dance_styles,
  experience_level,
  availability,
  organization_name,
  website,
  about,
  created_at
) on public.profiles to anon;
