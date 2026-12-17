-- Tagging people (@username) in comments and video descriptions.
--
-- The text itself stays plain ("@ana_petrovic ..."); `mentions` records who each tag points to,
-- as [{"id": "<profile id>", "name": "ana_petrovic"}], so a tag still works after a username change.

alter table public.comments
  add column if not exists mentions jsonb not null default '[]'::jsonb;

alter table public.videos
  add column if not exists mentions jsonb not null default '[]'::jsonb;

alter table public.comments drop constraint if exists comments_mentions_valid;
alter table public.comments
  add constraint comments_mentions_valid
  check (case when jsonb_typeof(mentions) = 'array' then jsonb_array_length(mentions) <= 10 else false end);

alter table public.videos drop constraint if exists videos_mentions_valid;
alter table public.videos
  add constraint videos_mentions_valid
  check (case when jsonb_typeof(mentions) = 'array' then jsonb_array_length(mentions) <= 10 else false end);

-- "X mentioned you in a comment" / "X mentioned you in a video"
alter type public.notification_type add value if not exists 'comment_mention';
alter type public.notification_type add value if not exists 'video_mention';

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
