import Ionicons from "@expo/vector-icons/Ionicons";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useVideoPlayer, type VideoPlayer, VideoView } from "expo-video";
import { type RefObject, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Text, View, type ViewInstance } from "react-native";

import { Avatar } from "@/components/avatar";
import { FollowBadge } from "@/components/follow-badge";
import { MentionText } from "@/components/mention-text";
import { ShareToSheet } from "@/components/share-to-sheet";
import { VIDEO_FILL } from "@/components/song-audio";
import { VideoCommentsSheet } from "@/components/video-comments-sheet";
import { useFollowContext } from "@/contexts/follow-context";
import { useRepostContext } from "@/contexts/repost-context";
import { useSavedContext } from "@/contexts/saved-context";
import { useSongSync } from "@/hooks/use-song-sync";
import { useSongTrack } from "@/hooks/use-song-track";
import { hasUserGesture, onFirstGesture } from "@/lib/first-gesture";
import { toggleFollow } from "@/services/follows";
import { toggleLike } from "@/services/likes";
import { toggleRepostVideo } from "@/services/reposted-videos";
import { toggleSaveVideo } from "@/services/saved-videos";
import type { FeedVideo } from "@/services/videos";
import { incrementViewCount } from "@/services/videos";

interface VideoFeedItemProps {
  video: FeedVideo;
  height: number;
  active: boolean;
  /** Opens the comments sheet as soon as this item mounts - e.g. arriving from a "new comment" notification. */
  initialShowComments?: boolean;
  /** "cover" fills the screen (the phone app); "contain" shows the whole video (the website). */
  contentFit?: "cover" | "contain";
  /**
   * Set for website visitors without an account: called instead of liking, saving, following,
   * commenting, sharing or opening a profile. Watching and reading comments still work.
   */
  onNeedsAccount?: () => void;
  /** The column of buttons, for the first-visit tips. */
  railRef?: RefObject<ViewInstance | null>;
}

/** Moves the video to a point in seconds (the song follows through useSongSync). */
function seekPlayer(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

/** Players are imperative native objects; their props are set from effects through this helper. */
function setPlayerMuted(player: { muted: boolean }, muted: boolean) {
  player.muted = muted;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function VideoFeedItem({
  video,
  height,
  active,
  initialShowComments,
  contentFit = "cover",
  onNeedsAccount,
  railRef,
}: VideoFeedItemProps) {
  const [muted, setMuted] = useState(false);
  const [displayedViews, setDisplayedViews] = useState(video.views_count);
  const [expanded, setExpanded] = useState(false);
  const [liked, setLiked] = useState(video.isLiked);
  const [likesCount, setLikesCount] = useState(video.likesCount);
  const [commentsCount, setCommentsCount] = useState(video.commentsCount);
  const [showComments, setShowComments] = useState(initialShowComments ?? false);
  const [showShare, setShowShare] = useState(false);
  // Spotlight can show a video before its counts have arrived; take them over when they do.
  // On the website the same item also moves on to the next video (see spotlight-web.tsx):
  // then everything shown starts over for it.
  const [shownData, setShownData] = useState(video);
  if (shownData !== video) {
    setShownData(video);
    setLiked(video.isLiked);
    setLikesCount(video.likesCount);
    setCommentsCount(video.commentsCount);
    if (shownData.id !== video.id) {
      setDisplayedViews(video.views_count);
      setExpanded(false);
      setShowComments(false);
      setShowShare(false);
    }
  }
  const { isVideoReposted, setVideoReposted } = useRepostContext();
  const reposted = isVideoReposted(video.id, video.isReposted);
  const { isVideoSaved, setVideoSaved } = useSavedContext();
  const saved = isVideoSaved(video.id, video.isSaved);
  const { isFollowingUser, setFollowingUser } = useFollowContext();
  const followingAuthor = video.author ? isFollowingUser(video.author.id, video.isFollowingAuthor) : false;

  const lastTapRef = useRef(0);
  const tapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [heartScale] = useState(() => new Animated.Value(0));
  const [heartOpacity] = useState(() => new Animated.Value(0));

  const hasSong = !!video.song_preview_url;

  const player = useVideoPlayer(video.video_url, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
    if (hasSong) p.muted = true;
  });

  // expo-video can play audio-only sources too, so the chosen song's 30s
  // preview is played back as a second track synced to the main player's
  // play/pause state - the original video's own audio stays muted. It
  // restarts every time the video does (useSongSync), so only as much of the song
  // plays as the video lasts; it repeats if the video is longer, as when recording.
  const songPlayer = useSongTrack(video.song_preview_url ?? null);

  useSongSync(player, songPlayer, hasSong);

  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: player.currentTime,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
    bufferedPosition: player.bufferedPosition,
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  // Website: the cover is shown until the video's first frame is ready, with a spinner while it
  // loads, instead of a black box. The phone app already shows the first frame quickly.
  const [frameShownFor, setFrameShownFor] = useState<string | null>(null);
  const frameShown = frameShownFor === video.id;
  if (!frameShown && status !== "loading" && (isPlaying || currentTime > 0)) setFrameShownFor(video.id);
  const showPoster = Platform.OS === "web" && !frameShown && !!video.thumbnail_url;
  const loadingVideo = Platform.OS === "web" && status === "loading";

  // Counts as a fresh view every time this video becomes the active/visible one
  // again (scroll away and back), not just the first time it's ever seen. The shown
  // number is bumped during render (React's "adjust state when a prop changes"
  // pattern); the server count is bumped in the effect below.
  const [wasActive, setWasActive] = useState(false);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setDisplayedViews((v) => v + 1);
  }

  /** Paused by a tap: then the video isn't started again on its own. */
  const pausedByTapRef = useRef(false);
  const retriedRef = useRef(false);

  useEffect(() => {
    pausedByTapRef.current = false;
    retriedRef.current = false;
    if (active) {
      player.play();
      if (hasSong) songPlayer.play();
      incrementViewCount(video.id);
    } else {
      player.pause();
      if (hasSong) songPlayer.pause();
    }
  }, [active, player, songPlayer, hasSong, video.id]);

  const togglePlayback = () => {
    if (justTurnedSoundOn()) return;
    pausedByTapRef.current = player.playing;
    if (player.playing) {
      player.pause();
      if (hasSong) songPlayer.pause();
    } else {
      player.play();
      if (hasSong) songPlayer.play();
    }
  };

  // Opened for the first time, the phone may get "play" before the video can play and ignore it
  // (it then only started after leaving Spotlight and coming back). So once the video is ready it
  // is started again, and a video that failed to load is loaded once more.
  useEffect(() => {
    if (!active || pausedByTapRef.current) return;
    if (status === "readyToPlay" && !player.playing) {
      player.play();
      if (hasSong) songPlayer.play();
    } else if (status === "error" && !retriedRef.current) {
      retriedRef.current = true;
      player.replaceAsync(video.video_url).then(() => player.play()).catch(() => {});
    }
  }, [status, active, player, songPlayer, hasSong, video.video_url]);

  // Website: one player plays one video after another (spotlight-web.tsx). Each new source
  // loads (sometimes twice: React sets the address once more), and loading stops playback
  // without any status change; so the video is started again whenever a load begins.
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const subscription = player.addListener("sourceChange", () => {
      if (activeRef.current && !pausedByTapRef.current) player.play();
    });
    return () => subscription.remove();
  }, [player]);

  // Website on a phone: a browser refuses to start a video with sound before the page was
  // touched (laptops usually allow it). A video without a chosen song then plays without sound
  // for now, and its sound comes on with the first touch anywhere, as on TikTok or Instagram.
  const autoMutedRef = useRef(false);
  /** When the first touch turned the sound on: that same tap shouldn't also pause or mute. */
  const soundOnAtRef = useRef(0);
  const justTurnedSoundOn = () => Date.now() - soundOnAtRef.current < 800;
  useEffect(() => {
    if (Platform.OS !== "web" || hasSong || !active || status !== "readyToPlay") return;
    const timer = setTimeout(() => {
      if (player.playing || pausedByTapRef.current || hasUserGesture()) return;
      autoMutedRef.current = true;
      setPlayerMuted(player, true);
      setMuted(true);
      player.play();
    }, 600);
    return () => clearTimeout(timer);
  }, [active, status, hasSong, player]);
  useEffect(() => {
    if (Platform.OS !== "web" || hasSong) return;
    return onFirstGesture(() => {
      if (!autoMutedRef.current) return;
      autoMutedRef.current = false;
      soundOnAtRef.current = Date.now();
      // Here, inside the touch: the one moment Safari lets the sound come on.
      setPlayerMuted(player, false);
      if (!player.playing && !pausedByTapRef.current) player.play();
      setMuted(false);
    });
  }, [player, hasSong]);

  // `muted` is the source of truth; it's pushed to whichever player carries the sound
  // (the song, or the video's own audio when there's no song).
  // The video's own sound stays off under a song; set again for every video, because on the
  // website one player plays them one after another.
  useEffect(() => {
    setPlayerMuted(player, hasSong || muted);
    if (hasSong) setPlayerMuted(songPlayer, muted);
  }, [muted, hasSong, player, songPlayer]);

  const toggleMute = () => {
    if (justTurnedSoundOn()) return;
    autoMutedRef.current = false;
    setMuted((m) => !m);
  };

  const openProfile = (userId: string) => {
    if (onNeedsAccount) onNeedsAccount();
    else router.push({ pathname: "/user/[id]", params: { id: userId } });
  };

  const handleToggleLike = async () => {
    if (onNeedsAccount) return onNeedsAccount();
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((count) => count + (nextLiked ? 1 : -1));

    const { liked: confirmedLiked, error } = await toggleLike(video.id, video.user_id);
    if (error) {
      // Revert the optimistic update if the request didn't actually go through.
      setLiked(!nextLiked);
      setLikesCount((count) => count + (nextLiked ? -1 : 1));
      return;
    }
    setLiked(confirmedLiked);
  };

  const handleToggleSave = async () => {
    if (onNeedsAccount) return onNeedsAccount();
    const nextSaved = !saved;
    setVideoSaved(video.id, nextSaved);

    const { saved: confirmedSaved, error } = await toggleSaveVideo(video.id, video.user_id);
    if (error) {
      setVideoSaved(video.id, !nextSaved);
      return;
    }
    setVideoSaved(video.id, confirmedSaved);
  };

  const handleToggleRepost = async () => {
    if (onNeedsAccount) return onNeedsAccount();
    const nextReposted = !reposted;
    setVideoReposted(video.id, nextReposted);

    const { reposted: confirmedReposted, error } = await toggleRepostVideo(video.id, video.user_id);
    if (error) {
      setVideoReposted(video.id, !nextReposted);
      return;
    }
    setVideoReposted(video.id, confirmedReposted);
  };

  const handleToggleFollow = async () => {
    if (onNeedsAccount) return onNeedsAccount();
    if (!video.author) return;
    const authorId = video.author.id;

    const nextFollowing = !followingAuthor;
    setFollowingUser(authorId, nextFollowing);

    const { following: confirmedFollowing, error } = await toggleFollow(authorId);
    if (error) {
      setFollowingUser(authorId, !nextFollowing);
      return;
    }
    setFollowingUser(authorId, confirmedFollowing);
  };

  const playHeartBurst = () => {
    heartScale.setValue(0.3);
    heartOpacity.setValue(1);
    Animated.spring(heartScale, { toValue: 1, friction: 3, useNativeDriver: true }).start();
    Animated.timing(heartOpacity, {
      toValue: 0,
      duration: 250,
      delay: 350,
      useNativeDriver: true,
    }).start();
  };

  const handleVideoPress = () => {
    const now = Date.now();

    if (now - lastTapRef.current < 300) {
      // Second tap arrived in time - it's a double tap, so cancel the pending
      // play/pause from the first tap and just like the video instead.
      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
        tapTimeoutRef.current = null;
      }
      lastTapRef.current = 0;
      if (!onNeedsAccount) playHeartBurst();
      if (!liked) handleToggleLike();
      return;
    }

    lastTapRef.current = now;
    tapTimeoutRef.current = setTimeout(() => {
      togglePlayback();
      tapTimeoutRef.current = null;
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
    };
  }, []);

  const progress = player.duration > 0 ? currentTime / player.duration : 0;

  // The icons on the right (about 500 px tall) didn't fit lower videos, e.g. on Spotlight in an
  // Android phone's browser: the profile picture went past the top edge. Smaller below 700 px.
  const rail =
    height >= 700
      ? { icon: 22, avatar: 46, style: null }
      : height >= 560
        ? { icon: 20, avatar: 40, style: { gap: 12, bottom: 100 } }
        : { icon: 18, avatar: 34, style: { gap: 8, bottom: 88 } };

  // Tapping (or clicking) anywhere on the purple line continues the video from that point.
  const [trackWidth, setTrackWidth] = useState(0);
  const trackNode = useRef<unknown>(null);
  const seekTo = (x: number, width: number) => {
    if (!(width > 0) || !(player.duration > 0) || !Number.isFinite(x)) return;
    const fraction = Math.min(1, Math.max(0, x / width));
    seekPlayer(player, fraction * player.duration);
  };
  const handleTrackPress = (e: { nativeEvent: unknown }) => {
    const ev = e.nativeEvent as {
      locationX?: number;
      clientX?: number;
      changedTouches?: ArrayLike<{ clientX: number }>;
    };
    if (Platform.OS === "web") {
      // Browsers don't give locationX: measure the line on screen and use the pointer's x.
      const el = trackNode.current as HTMLElement | null;
      const clientX = ev.changedTouches?.[0]?.clientX ?? ev.clientX;
      if (!el?.getBoundingClientRect || clientX == null) return;
      const rect = el.getBoundingClientRect();
      seekTo(clientX - rect.left, rect.width);
    } else {
      seekTo(ev.locationX ?? NaN, trackWidth);
    }
  };

  return (
    <View style={[styles.container, { height }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handleVideoPress}>
        <VideoView playsInline player={player} style={VIDEO_FILL} contentFit={contentFit} nativeControls={false} />
      </Pressable>
      {showPoster ? (
        <Image source={{ uri: video.thumbnail_url ?? undefined }} style={styles.poster} contentFit={contentFit} pointerEvents="none" />
      ) : null}

      {loadingVideo ? (
        <View style={styles.playOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#fff" />
        </View>
      ) : !isPlaying ? (
        <View style={styles.playOverlay} pointerEvents="none">
          <Ionicons name="play" size={56} color="rgba(255,255,255,0.9)" />
        </View>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[
          styles.heartBurst,
          { opacity: heartOpacity, transform: [{ scale: heartScale }] },
        ]}
      >
        <Ionicons name="heart" size={120} color="#C06BE4" />
      </Animated.View>

      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.75)"]}
        style={styles.bottomScrim}
        pointerEvents="none"
      />

      <View ref={railRef} style={[styles.rightRail, rail.style]} collapsable={false}>
        <View style={[styles.avatarWrap, { width: rail.avatar, height: rail.avatar }]}>
          <Pressable
            onPress={() => video.author && openProfile(video.author.id)}
            hitSlop={8}
          >
            <Avatar url={video.author?.avatar_url} size={rail.avatar} />
          </Pressable>
          {video.author && !followingAuthor && !video.isOwnVideo ? (
            <FollowBadge onPress={handleToggleFollow} />
          ) : null}
        </View>
        <View style={styles.statItem}>
          <Ionicons name="eye" size={rail.icon} color="#fff" />
          <Text style={styles.statText}>{displayedViews}</Text>
        </View>
        <Pressable style={styles.statItem} onPress={handleToggleLike} hitSlop={8}>
          <Ionicons name={liked ? "heart" : "heart-outline"} size={rail.icon} color={liked ? "#C06BE4" : "#fff"} />
          <Text style={styles.statText}>{likesCount}</Text>
        </Pressable>
        <Pressable style={styles.statItem} onPress={() => setShowComments(true)} hitSlop={8}>
          <Ionicons name="chatbubble-ellipses-outline" size={rail.icon} color="#fff" />
          <Text style={styles.statText}>{commentsCount}</Text>
        </Pressable>
        <Pressable style={styles.statItem} onPress={handleToggleSave} hitSlop={8}>
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={rail.icon} color={saved ? "#C06BE4" : "#fff"} />
        </Pressable>
        <Pressable style={styles.statItem} onPress={handleToggleRepost} hitSlop={8}>
          <Ionicons name="repeat" size={rail.icon} color={reposted ? "#C06BE4" : "#fff"} />
        </Pressable>
        <Pressable style={styles.statItem} onPress={() => (onNeedsAccount ? onNeedsAccount() : setShowShare(true))} hitSlop={8}>
          <Ionicons name="paper-plane-outline" size={rail.icon} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.bottomInfo}>
        <Pressable onPress={() => setExpanded((e) => !e)}>
          <MentionText
            style={styles.title}
            mentionStyle={styles.mention}
            numberOfLines={expanded ? undefined : 1}
            text={video.description || video.title}
            mentions={video.mentions}
            onPressMention={openProfile}
          />
          {!expanded && (video.description?.length ?? 0) > 30 ? (
            <Text style={styles.moreText}>more</Text>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => video.author && openProfile(video.author.id)}
          hitSlop={4}
        >
          <Text style={styles.author}>{video.author?.full_name || "Unknown"}</Text>
        </Pressable>
        {video.dance_style ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>#{video.dance_style.replace(" ", "")}</Text>
          </View>
        ) : null}
        <View style={styles.songRow}>
          <Ionicons name="musical-notes" size={13} color="#fff" />
          <Text style={styles.songText} numberOfLines={1}>
            {video.song_title ? `${video.song_title} - ${video.song_artist}` : "Original sound"}
          </Text>
        </View>
      </View>

      <View style={styles.progressRow}>
        <Pressable onPress={toggleMute} hitSlop={8}>
          <Ionicons name={muted ? "volume-mute" : "volume-high"} size={18} color="#fff" />
        </Pressable>
        <Pressable
          style={styles.progressHitArea}
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          ref={(node) => {
            trackNode.current = node;
          }}
          onPress={handleTrackPress}
          accessibilityRole="adjustable"
          accessibilityLabel="Video position"
        >
          <View style={styles.progressTrack} pointerEvents="none">
            <View style={[styles.progressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
          </View>
          <View
            style={[styles.progressThumb, { left: `${Math.min(progress * 100, 100)}%` }]}
            pointerEvents="none"
          />
        </Pressable>
        <Text style={styles.timeText}>
          {formatTime(currentTime)} / {formatTime(player.duration)}
        </Text>
      </View>

      <VideoCommentsSheet
        videoId={video.id}
        visible={showComments}
        onClose={() => setShowComments(false)}
        onCommentAdded={() => setCommentsCount((count) => count + 1)}
        videoOwnerId={video.user_id}
        onNeedsAccount={onNeedsAccount}
      />
      {onNeedsAccount ? null : (
        <ShareToSheet videoId={video.id} visible={showShare} onClose={() => setShowShare(false)} />
      )}
    </View>
  );
}

const TEXT_SHADOW = {
  textShadowColor: "rgba(0,0,0,0.6)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
};

const styles = StyleSheet.create({
  container: { width: "100%", backgroundColor: "#000" },
  poster: { ...StyleSheet.absoluteFill },
  playOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  heartBurst: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "45%",
  },
  rightRail: {
    position: "absolute",
    right: 12,
    bottom: 120,
    alignItems: "center",
    gap: 18,
  },
  avatarWrap: { width: 46, height: 46 },
  statItem: { alignItems: "center", gap: 2 },
  statText: { color: "#fff", fontSize: 13, fontWeight: "700", ...TEXT_SHADOW },
  bottomInfo: { position: "absolute", left: 16, right: 90, bottom: 70 },
  title: { color: "#fff", fontSize: 17, fontWeight: "700", ...TEXT_SHADOW },
  mention: { color: "#E3B8FF" },
  moreText: { color: "#fff", fontSize: 13, fontWeight: "700", opacity: 0.85, marginTop: 2, ...TEXT_SHADOW },
  author: { color: "#E3B8FF", fontSize: 14, fontWeight: "700", marginTop: 4, ...TEXT_SHADOW },
  chip: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(192, 107, 228, 0.35)",
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 6,
  },
  chipText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  songRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  songText: { color: "#fff", fontSize: 13, fontWeight: "700", flexShrink: 1, ...TEXT_SHADOW },
  progressRow: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  /** Taller than the line itself, so it is easy to hit with a finger. */
  progressHitArea: { flex: 1, paddingVertical: 10, justifyContent: "center" },
  progressThumb: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: -5,
    backgroundColor: "#C06BE4",
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.3)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: "#C06BE4" },
  timeText: { color: "#fff", fontSize: 11, fontWeight: "700", ...TEXT_SHADOW },
});
