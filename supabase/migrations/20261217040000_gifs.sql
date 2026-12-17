-- GIFs (from KLIPY) in chat messages and video comments.
--
-- `gif` is {"url", "width", "height", "title"}; the GIF itself stays on KLIPY's servers. `text` holds
-- "GIF" for these, so it is never blank. Only KLIPY addresses are accepted, so nobody can use
-- the column to show other people an arbitrary picture or a tracking link.

alter table public.messages add column if not exists gif jsonb;
alter table public.comments add column if not exists gif jsonb;

alter table public.messages drop constraint if exists messages_gif_valid;
alter table public.messages
  add constraint messages_gif_valid check (
    gif is null or coalesce(
      gif->>'url' ~ '^https://static[0-9]*\.klipy\.com/[^[:space:]]+$'
      and jsonb_typeof(gif->'width') = 'number'
      and jsonb_typeof(gif->'height') = 'number'
      and char_length(gif::text) <= 1000,
      false)
  );

alter table public.comments drop constraint if exists comments_gif_valid;
alter table public.comments
  add constraint comments_gif_valid check (
    gif is null or coalesce(
      gif->>'url' ~ '^https://static[0-9]*\.klipy\.com/[^[:space:]]+$'
      and jsonb_typeof(gif->'width') = 'number'
      and jsonb_typeof(gif->'height') = 'number'
      and char_length(gif::text) <= 1000,
      false)
  );

-- Make the API see the new columns right away.
notify pgrst, 'reload schema';
