import type { Mention, Profile, Video } from "@/lib/database.types";
import { readUpload } from "@/lib/read-upload";
import { supabase } from "@/lib/supabase";
import { getBlockedUserIds } from "@/services/blocks";
import { notifyMentioned, resolveMentions } from "@/services/mentions";
import { getFeedRecommendationsCache } from "@/services/recommendations";

export type FeedVideo = Video & {
  author: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
  likesCount: number;
  isLiked: boolean;
  commentsCount: number;
  isFollowingAuthor: boolean;
  isOwnVideo: boolean;
  isSaved: boolean;
  isReposted: boolean;
};

export type OwnVideo = Video & {
  likesCount: number;
  commentsCount: number;
  isSaved: boolean;
  isReposted: boolean;
};

/** Row count per video id, for either the "likes" or "comments" table. */
export async function getCountByVideoId(table: "likes" | "comments", videoIds: string[]): Promise<Map<string, number>> {
  if (videoIds.length === 0) return new Map();

  const { data } = await supabase.from(table).select("video_id").in("video_id", videoIds);

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    counts.set(row.video_id, (counts.get(row.video_id) ?? 0) + 1);
  }
  return counts;
}

async function fetchVideosWithCounts(userId: string): Promise<{ data: OwnVideo[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("videos")
      .select("*")
      .eq("user_id", userId)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("fetchVideosWithCounts failed:", error.message, error);
      return { data: [], error: error.message };
    }
    if (!data || data.length === 0) return { data: [] };

    const videoIds = (data as Video[]).map((v) => v.id);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const viewerId = session?.user?.id;

    const [likesCountByVideo, commentsCountByVideo, savedResult, repostedResult] = await Promise.all([
      getCountByVideoId("likes", videoIds),
      getCountByVideoId("comments", videoIds),
      viewerId
        ? supabase.from("saved_videos").select("video_id").eq("user_id", viewerId).in("video_id", videoIds)
        : Promise.resolve({ data: [] as { video_id: string }[] }),
      viewerId
        ? supabase.from("reposted_videos").select("video_id").eq("user_id", viewerId).in("video_id", videoIds)
        : Promise.resolve({ data: [] as { video_id: string }[] }),
    ]);
    const savedSet = new Set((savedResult.data ?? []).map((r) => r.video_id));
    const repostedSet = new Set((repostedResult.data ?? []).map((r) => r.video_id));

    return {
      data: (data as Video[]).map((video) => ({
        ...video,
        likesCount: likesCountByVideo.get(video.id) ?? 0,
        commentsCount: commentsCountByVideo.get(video.id) ?? 0,
        isSaved: savedSet.has(video.id),
        isReposted: repostedSet.has(video.id),
      })),
    };
  } catch (err) {
    console.error("fetchVideosWithCounts failed:", err);
    return { data: [], error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function getOwnVideos(): Promise<{ data: OwnVideo[]; error?: string }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { data: [] };

  return fetchVideosWithCounts(user.id);
}

/** A specific user's videos - for viewing their public profile. */
export async function getVideosByUser(userId: string): Promise<{ data: OwnVideo[]; error?: string }> {
  return fetchVideosWithCounts(userId);
}

/** All videos for the swipeable feed, newest first, each with its author's name/avatar. */
/** Attaches author/likes/comments/follow/save/repost info to a raw list of videos - shared by the
 * plain chronological feed and the AI-recommended feed, which both need the same enrichment. */
async function enrichVideos(videos: Video[]): Promise<FeedVideo[]> {
  if (videos.length === 0) return [];

  const userIds = [...new Set(videos.map((v) => v.user_id))];

  // Read from storage on the device, no request.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const currentUserId = session?.user?.id;

  // All at once rather than one after another: each request is a round trip to the server.
  const videoIds = videos.map((v) => v.id);
  const [{ data: profiles }, { data: likes }, commentsCountByVideo, { data: followingRows }, { data: savedRows }, { data: repostedRows }] =
    await Promise.all([
      supabase.from("profiles").select("id, full_name, avatar_url").in("id", userIds),
      supabase.from("likes").select("video_id, user_id").in("video_id", videoIds),
      getCountByVideoId("comments", videoIds),
      currentUserId
        ? supabase.from("follows").select("following_id").eq("follower_id", currentUserId).in("following_id", userIds)
        : Promise.resolve({ data: [] as { following_id: string }[] }),
      currentUserId
        ? supabase.from("saved_videos").select("video_id").eq("user_id", currentUserId).in("video_id", videoIds)
        : Promise.resolve({ data: [] as { video_id: string }[] }),
      currentUserId
        ? supabase.from("reposted_videos").select("video_id").eq("user_id", currentUserId).in("video_id", videoIds)
        : Promise.resolve({ data: [] as { video_id: string }[] }),
    ]);

  const likesCountByVideo = new Map<string, number>();
  const likedByMe = new Set<string>();
  for (const like of likes ?? []) {
    likesCountByVideo.set(like.video_id, (likesCountByVideo.get(like.video_id) ?? 0) + 1);
    if (like.user_id === currentUserId) likedByMe.add(like.video_id);
  }

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const followingSet = new Set((followingRows ?? []).map((f) => f.following_id));
  const savedSet = new Set((savedRows ?? []).map((r) => r.video_id));
  const repostedSet = new Set((repostedRows ?? []).map((r) => r.video_id));

  return videos.map((video) => ({
    ...video,
    author: profileById.get(video.user_id) ?? null,
    likesCount: likesCountByVideo.get(video.id) ?? 0,
    isLiked: likedByMe.has(video.id),
    commentsCount: commentsCountByVideo.get(video.id) ?? 0,
    isFollowingAuthor: followingSet.has(video.user_id),
    isOwnVideo: video.user_id === currentUserId,
    isSaved: savedSet.has(video.id),
    isReposted: repostedSet.has(video.id),
  }));
}

/** Set once the database turns out not to have get_feed_videos (its SQL wasn't run yet). */
let feedFunctionMissing = false;

/** A video with nothing filled in yet; the real counts follow a moment later. */
function bareFeedVideo(video: Video): FeedVideo {
  return {
    ...video,
    author: null,
    likesCount: 0,
    isLiked: false,
    commentsCount: 0,
    isFollowingAuthor: false,
    isOwnVideo: false,
    isSaved: false,
    isReposted: false,
  };
}

/**
 * The Spotlight list. One request to the database function get_feed_videos
 * (supabase/migrations/20261219000000_feed_function.sql); without it, the separate requests.
 * `onFirstVideos` (separate requests only) gets the list as soon as it arrives, before the
 * counts and the author names, so the first video can start loading sooner.
 */
export async function getFeedVideos(
  onFirstVideos?: (videos: FeedVideo[]) => void
): Promise<{ data: FeedVideo[]; error?: string }> {
  if (!feedFunctionMissing) {
    try {
      const { data, error } = await supabase.rpc("get_feed_videos");
      if (!error) return { data: (data as FeedVideo[] | null) ?? [] };
      // PGRST202: no such function. Anything else: try the separate requests once more.
      if (error.code === "PGRST202") feedFunctionMissing = true;
      else console.warn("get_feed_videos failed:", error.message);
    } catch (err) {
      console.warn("get_feed_videos failed:", err);
    }
  }

  try {
    // Both at once; blocked people's videos are then left out here instead of in the query.
    const [blockedIds, { data: allVideos, error }] = await Promise.all([
      getBlockedUserIds(),
      supabase.from("videos").select("*").eq("is_hidden", false).order("created_at", { ascending: false }),
    ]);
    const blocked = new Set(blockedIds);
    const videos = ((allVideos as Video[]) ?? []).filter((v) => !blocked.has(v.user_id));

    if (error) {
      console.error("getFeedVideos failed:", error.message, error);
      return { data: [], error: error.message };
    }

    onFirstVideos?.(videos.map(bareFeedVideo));
    return { data: await enrichVideos(videos) };
  } catch (err) {
    console.error("getFeedVideos failed:", err);
    return { data: [], error: err instanceof Error ? err.message : "Network error" };
  }
}

/** The Feed's "Recommended" tab - videos picked by the AI recommendation agent, in its ranked
 * order, each with a short reason. Falls back to an empty list if no recommendations are cached
 * yet (e.g. brand new user, or the agent hasn't been triggered) - the caller should offer a
 * refresh in that case rather than show a permanently empty screen. */
export async function getRecommendedFeedVideos(): Promise<{
  data: (FeedVideo & { reason: string })[];
  error?: string;
}> {
  try {
    const { items } = await getFeedRecommendationsCache();
    if (items.length === 0) return { data: [] };

    const ids = items.map((item) => item.id);
    const { data: videos, error } = await supabase.from("videos").select("*").eq("is_hidden", false).in("id", ids);
    if (error) {
      console.error("getRecommendedFeedVideos failed:", error.message, error);
      return { data: [], error: error.message };
    }

    const enriched = await enrichVideos((videos as Video[]) ?? []);
    const enrichedById = new Map(enriched.map((v) => [v.id, v]));
    const reasonById = new Map(items.map((item) => [item.id, item.reason]));

    return {
      data: ids
        .map((id) => enrichedById.get(id))
        .filter((v): v is FeedVideo => !!v)
        .map((v) => ({ ...v, reason: reasonById.get(v.id) ?? "" })),
    };
  } catch (err) {
    console.error("getRecommendedFeedVideos failed:", err);
    return { data: [], error: err instanceof Error ? err.message : "Network error" };
  }
}

/** A single video with the same fields as the feed - for opening one video (e.g. shared in a chat) with full Feed-style UI. */
export async function getFeedVideoById(videoId: string): Promise<FeedVideo | null> {
  try {
    const { data: video, error } = await supabase.from("videos").select("*").eq("id", videoId).single();
    if (error || !video || (video as Video).is_hidden) return null;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const currentUserId = session?.user?.id;

    const [{ data: author }, { data: likes }, commentsCountByVideo, followingResult, savedResult, repostedResult] =
      await Promise.all([
        supabase.from("profiles").select("id, full_name, avatar_url").eq("id", (video as Video).user_id).maybeSingle(),
        supabase.from("likes").select("user_id").eq("video_id", videoId),
        getCountByVideoId("comments", [videoId]),
        currentUserId
          ? supabase
              .from("follows")
              .select("id")
              .eq("follower_id", currentUserId)
              .eq("following_id", (video as Video).user_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        currentUserId
          ? supabase.from("saved_videos").select("id").eq("user_id", currentUserId).eq("video_id", videoId).maybeSingle()
          : Promise.resolve({ data: null }),
        currentUserId
          ? supabase
              .from("reposted_videos")
              .select("id")
              .eq("user_id", currentUserId)
              .eq("video_id", videoId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    return {
      ...(video as Video),
      author: author ?? null,
      likesCount: (likes ?? []).length,
      isLiked: (likes ?? []).some((like) => like.user_id === currentUserId),
      commentsCount: commentsCountByVideo.get(videoId) ?? 0,
      isFollowingAuthor: !!followingResult.data,
      isOwnVideo: (video as Video).user_id === currentUserId,
      isSaved: !!savedResult.data,
      isReposted: !!repostedResult.data,
    };
  } catch (err) {
    console.error("getFeedVideoById failed:", err);
    return null;
  }
}

/** Increments a video's view count regardless of who owns it (see supabase-video-views-function.sql). */
export async function incrementViewCount(videoId: string) {
  await supabase.rpc("increment_video_views", { video_id: videoId });
}

/** Uploads a locally picked video file to the `videos` bucket and returns its public URL. */
export async function uploadVideoFile(userId: string, localUri: string): Promise<{ publicUrl?: string; error?: Error }> {
  try {
    const { body: arraybuffer, extension, contentType } = await readUpload(localUri, "video", "mp4");
    const path = `${userId}/${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage.from("videos").upload(path, arraybuffer, {
      contentType,
    });
    if (uploadError) return { error: uploadError };

    const { data } = supabase.storage.from("videos").getPublicUrl(path);
    return { publicUrl: data.publicUrl };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error("Upload failed") };
  }
}

/** Uploads a locally picked cover image to the `videos` bucket and returns its public URL. */
export async function uploadVideoThumbnail(userId: string, localUri: string): Promise<{ publicUrl?: string; error?: Error }> {
  try {
    const { body: arraybuffer, extension, contentType } = await readUpload(localUri, "image", "jpg");
    const path = `${userId}/thumbnails/${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage.from("videos").upload(path, arraybuffer, {
      contentType,
    });
    if (uploadError) return { error: uploadError };

    const { data } = supabase.storage.from("videos").getPublicUrl(path);
    return { publicUrl: data.publicUrl };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error("Upload failed") };
  }
}

/** Notifies people tagged in one of your videos. Best-effort: the video is already saved. */
async function notifyTaggedInVideo(userId: string, videoId: string, mentions: Mention[]) {
  if (mentions.length === 0) return;
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", userId).single();
  notifyMentioned(mentions, "video_mention", videoId, { id: userId, name: profile?.full_name });
}

export async function createVideo(input: {
  description: string;
  dance_style: string;
  video_url: string;
  thumbnail_url: string;
  song_title?: string;
  song_artist?: string;
  song_preview_url?: string;
}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return { error: new Error("Not authenticated") };

  const mentions = await resolveMentions(input.description);
  const row = {
    user_id: user.id,
    // `title` is kept in sync in case the column is NOT NULL; the caption itself lives in `description`.
    title: input.description,
    description: input.description,
    dance_style: input.dance_style,
    video_url: input.video_url,
    thumbnail_url: input.thumbnail_url,
    song_title: input.song_title ?? null,
    song_artist: input.song_artist ?? null,
    song_preview_url: input.song_preview_url ?? null,
    views_count: 0,
  };
  if (mentions.length === 0) return supabase.from("videos").insert(row);

  // The new video's id is needed for the notifications.
  const result = await supabase.from("videos").insert({ ...row, mentions }).select("id").single();
  if (result.data) await notifyTaggedInVideo(user.id, result.data.id, mentions);
  return result;
}

export async function getVideoById(id: string): Promise<Video | null> {
  const { data } = await supabase.from("videos").select("*").eq("id", id).single();
  return (data as Video) ?? null;
}

export async function updateVideo(
  id: string,
  input: {
    description: string;
    dance_style: string;
    thumbnail_url: string;
    song_title?: string;
    song_artist?: string;
    song_preview_url?: string;
  },
  /** Who was tagged before this edit - only newly tagged people are notified. */
  previousMentions: Mention[] = []
) {
  const mentions = await resolveMentions(input.description, previousMentions);
  const result = await supabase
    .from("videos")
    .update({
      title: input.description,
      description: input.description,
      dance_style: input.dance_style,
      thumbnail_url: input.thumbnail_url,
      song_title: input.song_title ?? null,
      song_artist: input.song_artist ?? null,
      song_preview_url: input.song_preview_url ?? null,
      ...(mentions.length > 0 || previousMentions.length > 0 ? { mentions } : null),
    })
    .eq("id", id);

  if (!result.error) {
    const added = mentions.filter((m) => !previousMentions.some((p) => p.id === m.id));
    const { data } = await supabase.auth.getSession();
    if (data.session) await notifyTaggedInVideo(data.session.user.id, id, added);
  }
  return result;
}

export async function deleteVideo(id: string) {
  return supabase.from("videos").delete().eq("id", id);
}
