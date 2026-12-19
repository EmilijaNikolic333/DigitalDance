-- Spotlight in one request: the videos together with their author, like and comment counts and
-- the viewer's own likes, follows, saves and reposts. The app used to ask for these one after
-- another (2-3 round trips to the server); services/videos.ts falls back to that if this
-- function is missing.
--
-- security invoker: it runs with the viewer's own rights, so the tables' RLS rules apply exactly
-- as they do to the app's separate requests. Visitors (not logged in) get the same list, with all
-- of their own flags false.

create or replace function public.get_feed_videos()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      to_jsonb(v) || jsonb_build_object(
        'author', (
          select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url)
          from public.profiles p
          where p.id = v.user_id
        ),
        'likesCount', (select count(*) from public.likes l where l.video_id = v.id),
        'isLiked', exists (select 1 from public.likes l where l.video_id = v.id and l.user_id = auth.uid()),
        'commentsCount', (select count(*) from public.comments c where c.video_id = v.id),
        'isFollowingAuthor', exists (
          select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = v.user_id
        ),
        'isOwnVideo', coalesce(v.user_id = auth.uid(), false),
        'isSaved', exists (
          select 1 from public.saved_videos s where s.video_id = v.id and s.user_id = auth.uid()
        ),
        'isReposted', exists (
          select 1 from public.reposted_videos r where r.video_id = v.id and r.user_id = auth.uid()
        )
      )
      order by v.created_at desc
    ),
    '[]'::jsonb
  )
  from public.videos v
  where v.is_hidden = false
    -- Neither person has blocked the other.
    and not exists (
      select 1
      from public.blocked_users b
      where (b.blocker_id = auth.uid() and b.blocked_id = v.user_id)
         or (b.blocked_id = auth.uid() and b.blocker_id = v.user_id)
    );
$$;

grant execute on function public.get_feed_videos() to anon, authenticated;
