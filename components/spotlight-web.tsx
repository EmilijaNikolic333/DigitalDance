import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useIsFocused, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewInstance } from "react-native";

import { JoinPrompt } from "@/components/join-prompt";
import { PageTour } from "@/components/page-tour";
import { SiteHeader } from "@/components/site-header";
import { VideoFeedItem } from "@/components/video-feed-item";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import {
  getFeedRecommendationsCache,
  isRecommendationsStale,
  refreshFeedRecommendations,
} from "@/services/recommendations";
import { getCachedFeed, loadFeed } from "@/lib/feed-cache";
import { type FeedVideo, getRecommendedFeedVideos } from "@/services/videos";

type FeedTab = "spotlight" | "recommended";
type RecommendedVideo = FeedVideo & { reason: string };

/** Height taken by the top navigation bar and the tab pills above the video. */
const CHROME_HEIGHT = 150;
/** One wheel "notch" changes video at most this often, so a trackpad swipe moves one video. */
const WHEEL_COOLDOWN_MS = 700;
/** How far (px) a finger must move up or down to change the video. */
const SWIPE_MIN_DISTANCE = 50;
/** Width taken by the previous / next buttons, including the gap to the video. */
const SIDE_SPACE = 140;

/**
 * Website Spotlight: one video at a time in the middle of the page, like a desktop video feed.
 * Next / previous with the arrow buttons, the keyboard (↑ ↓) or the mouse wheel; on phones by
 * swiping, as there is no room for the buttons.
 *
 * With `visitor` (the public page) anyone can watch and read comments; anything that needs an
 * account opens a prompt to join, and logging in from it leads back to the same video through
 * the `video` address parameter ("/?video=<id>").
 */
export function SpotlightWeb({ visitor = false }: { visitor?: boolean }) {
  const { video: startVideoId } = useLocalSearchParams<{ video?: string }>();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isFocused = useIsFocused();
  const railRef = useRef<ViewInstance>(null);
  const rhythmRef = useRef<ViewInstance>(null);
  const arrowsRef = useRef<ViewInstance>(null);

  const [activeTab, setActiveTab] = useState<FeedTab>("spotlight");
  const [index, setIndex] = useState(0);
  const [showJoin, setShowJoin] = useState(false);
  const askToJoin = useCallback(() => setShowJoin(true), []);

  // Shown at once from the last visit (or from loading ahead after login), then refreshed.
  const [videos, setVideos] = useState<FeedVideo[]>(() => getCachedFeed() ?? []);
  const [loading, setLoading] = useState(() => !getCachedFeed());
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(!!getCachedFeed());

  const [recommendedVideos, setRecommendedVideos] = useState<RecommendedVideo[]>([]);
  const [recommendedLoaded, setRecommendedLoaded] = useState(false);
  const [recommendedLoading, setRecommendedLoading] = useState(false);
  const [recommendedError, setRecommendedError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    // Nothing on screen yet: show the videos as soon as the list is there; the counts follow.
    const showFirst = hasLoadedRef.current
      ? undefined
      : (first: FeedVideo[]) => {
          setVideos(first);
          setLoading(false);
        };
    loadFeed(showFirst).then(({ data, error: loadError }) => {
      // A failed refresh keeps the videos already on screen.
      if (loadError && hasLoadedRef.current) return;
      setVideos(data);
      setError(loadError ?? null);
      setLoading(false);
      hasLoadedRef.current = true;
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const loadRecommended = useCallback(async (forceRefresh: boolean) => {
    setRecommendedLoading(true);
    setRecommendedError(null);

    const { updatedAt } = await getFeedRecommendationsCache();
    if (forceRefresh || isRecommendationsStale(updatedAt)) {
      const { error: refreshError } = await refreshFeedRecommendations();
      if (refreshError) {
        setRecommendedError(refreshError);
        setRecommendedLoading(false);
        setRecommendedLoaded(true);
        return;
      }
    }

    const { data, error: loadError } = await getRecommendedFeedVideos();
    setRecommendedVideos(data);
    setRecommendedError(loadError ?? null);
    setRecommendedLoading(false);
    setRecommendedLoaded(true);
  }, []);

  // Start on the video from the address, once the videos are there.
  const [openedStartId, setOpenedStartId] = useState<string | null>(null);
  if (startVideoId && startVideoId !== openedStartId && videos.length > 0) {
    setOpenedStartId(startVideoId);
    const position = videos.findIndex((v) => v.id === startVideoId);
    if (position >= 0) {
      setActiveTab("spotlight");
      setIndex(position);
    }
  }

  const selectTab = (tab: FeedTab) => {
    if (visitor && tab === "recommended") {
      askToJoin();
      return;
    }
    setActiveTab(tab);
    setIndex(0);
    if (tab === "recommended" && !recommendedLoaded) loadRecommended(false);
  };

  const activeVideos: FeedVideo[] = activeTab === "spotlight" ? videos : recommendedVideos;
  const activeLoading = activeTab === "spotlight" ? loading : recommendedLoading && !recommendedLoaded;
  const activeError = activeTab === "spotlight" ? error : recommendedError;
  // The list can shrink after a reload; never point past its end.
  const current = Math.min(index, Math.max(0, activeVideos.length - 1));
  const video = activeVideos[current];

  const count = activeVideos.length;
  // The videos either side of this one start downloading now, so moving on doesn't wait.
  const nextVideo = activeVideos[current + 1];
  const previousVideo = current > 0 ? activeVideos[current - 1] : undefined;
  useEffect(() => {
    const covers = [nextVideo?.thumbnail_url, previousVideo?.thumbnail_url].filter((u): u is string => !!u);
    if (covers.length > 0) Image.prefetch(covers);
  }, [nextVideo, previousVideo]);
  const goNext = useCallback(() => setIndex((i) => Math.min(i + 1, count - 1)), [count]);
  const goPrev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  // Keyboard: ↑ / ↓ (and PageUp / PageDown), unless the user is typing in a field.
  useEffect(() => {
    if (!isFocused) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFocused, goNext, goPrev]);

  // Mouse wheel / trackpad over the video. On web a View's ref is its DOM element.
  const [stage, setStage] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const element = stage;
    if (!element) return;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = Date.now();
      if (Math.abs(e.deltaY) < 20 || now - last < WHEEL_COOLDOWN_MS) return;
      last = now;
      if (e.deltaY > 0) goNext();
      else goPrev();
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [goNext, goPrev, stage]);

  // Touch screens: swipe up for the next video, down for the previous one.
  useEffect(() => {
    const element = stage;
    if (!element) return;
    let start: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const onMove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      // Keeps the browser from scrolling or refreshing the page instead.
      if (Math.abs(dy) > Math.abs(dx) && e.cancelable) e.preventDefault();
    };
    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      start = null;
      if (Math.abs(dy) < SWIPE_MIN_DISTANCE || Math.abs(dy) < Math.abs(dx)) return;
      if (dy < 0) goNext();
      else goPrev();
    };
    element.addEventListener("touchstart", onStart, { passive: true });
    element.addEventListener("touchmove", onMove, { passive: false });
    element.addEventListener("touchend", onEnd);
    return () => {
      element.removeEventListener("touchstart", onStart);
      element.removeEventListener("touchmove", onMove);
      element.removeEventListener("touchend", onEnd);
    };
  }, [goNext, goPrev, stage]);

  const videoHeight = Math.max(420, windowHeight - CHROME_HEIGHT);
  const fullWidth = Math.round((videoHeight * 9) / 16);
  // The buttons need room on the right, and the same on the left to keep the video centred.
  const showButtons = windowWidth >= fullWidth + 2 * SIDE_SPACE;
  const videoWidth = showButtons ? fullWidth : Math.min(fullWidth, windowWidth - 24);

  let body;
  if (activeLoading) {
    body = <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 80 }} />;
  } else if (activeError) {
    body = (
      <View style={styles.message}>
        <Text style={styles.messageText}>
          {activeTab === "spotlight" ? "Couldn't load videos. Check your connection." : `Couldn't load recommendations: ${activeError}`}
        </Text>
        <Pressable style={styles.primaryButton} onPress={activeTab === "spotlight" ? load : () => loadRecommended(true)}>
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  } else if (!video) {
    body = (
      <View style={styles.message}>
        <Text style={styles.messageText}>
          {activeTab === "spotlight"
            ? "No videos yet. Be the first to post one!"
            : "Like or save a few videos so we can learn your taste, then check back here."}
        </Text>
        {activeTab === "recommended" ? (
          <Pressable style={styles.primaryButton} onPress={() => loadRecommended(true)}>
            <Text style={styles.primaryButtonText}>Refresh</Text>
          </Pressable>
        ) : null}
      </View>
    );
  } else {
    body = (
      <View style={[styles.stageRow, showButtons && styles.stageRowWithButtons]}>
        <View ref={(el) => setStage(el as unknown as HTMLElement | null)} style={[styles.stage, { width: videoWidth, height: videoHeight }]}>
          {/* Not keyed by id: one player and one <video> play every video in turn. Phone
              browsers allow sound only on a page element that was started by a tap; a new element
              for every video stayed silent (or stuck) until it was tapped again. */}
          <VideoFeedItem
            video={video}
            height={videoHeight}
            active={isFocused}
            contentFit="contain"
            onNeedsAccount={visitor ? askToJoin : undefined}
            railRef={railRef}
          />
          {/* Out of sight: the browser downloads the next video (and its song) ahead of time. */}
          {nextVideo ? (
            <>
              <video key={nextVideo.id} src={nextVideo.video_url} preload="auto" muted playsInline style={HIDDEN} />
              {nextVideo.song_preview_url ? <audio src={nextVideo.song_preview_url} preload="auto" style={HIDDEN} /> : null}
            </>
          ) : null}
        </View>

        {showButtons ? (
          <View ref={arrowsRef} style={styles.side}>
            <Pressable
              style={[styles.navButton, current === 0 && styles.navButtonDisabled]}
              onPress={goPrev}
              disabled={current === 0}
              accessibilityLabel="Previous video"
            >
              <Ionicons name="chevron-up" size={26} color={palette.buttonText} />
            </Pressable>
            <Pressable
              style={[styles.navButton, current >= count - 1 && styles.navButtonDisabled]}
              onPress={goNext}
              disabled={current >= count - 1}
              accessibilityLabel="Next video"
            >
              <Ionicons name="chevron-down" size={26} color={palette.buttonText} />
            </Pressable>
            <Text style={styles.hint}>↑ ↓ or scroll</Text>
          </View>
        ) : null}
      </View>
    );
  }

  // "/" alone would also match the onboarding page, hence the group name (it isn't in the address).
  const returnTo = video ? `/(tabs)?video=${video.id}` : "/(tabs)";

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      {visitor ? <SiteHeader returnTo={returnTo} /> : null}
      <View style={styles.tabs}>
        <Pressable style={[styles.tab, activeTab === "spotlight" && styles.tabActive]} onPress={() => selectTab("spotlight")}>
          <Text style={[styles.tabText, activeTab === "spotlight" && styles.tabTextActive]}>Spotlight</Text>
        </Pressable>
        <Pressable ref={rhythmRef} style={[styles.tab, activeTab === "recommended" && styles.tabActive]} onPress={() => selectTab("recommended")}>
          <Text style={[styles.tabText, activeTab === "recommended" && styles.tabTextActive]}>Your Rhythm</Text>
        </Pressable>
      </View>
      {body}
      {visitor ? null : (
        <PageTour
          id="spotlight"
          ready={!loading}
          steps={[
            showButtons
              ? {
                  target: arrowsRef,
                  title: "This is Spotlight",
                  text: "Go to the next or previous video with these buttons, the ↑ ↓ keys or by scrolling.",
                }
              : {
                  title: "This is Spotlight",
                  text: "Swipe up for the next video. Tap a video to pause it, or double tap to like it.",
                },
            {
              target: railRef,
              title: "Join in",
              text: "Like, comment, save, repost or send the video to a friend. Tap + on the picture to follow the dancer.",
            },
            { target: rhythmRef, title: "Your Rhythm", text: "Videos picked for you, based on what you like and save." },
          ]}
        />
      )}
      {visitor ? <JoinPrompt visible={showJoin} onClose={() => setShowJoin(false)} returnTo={returnTo} /> : null}
    </LinearGradient>
  );
}

/** A media element kept on the page but not visible or clickable. */
const HIDDEN = { position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" } as const;

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1, alignItems: "center" },
    tabs: { flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 14, backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder, borderRadius: 24, padding: 4 },
    tab: { paddingVertical: 8, paddingHorizontal: 20, borderRadius: 20 },
    tabActive: { backgroundColor: p.selectedBg },
    tabText: { color: p.text, fontWeight: "700", fontSize: 15 },
    tabTextActive: { color: p.selectedText },
    stageRow: { flexDirection: "row", alignItems: "center", gap: 24 },
    stageRowWithButtons: { paddingLeft: SIDE_SPACE },
    stage: { borderRadius: 18, overflow: "hidden", backgroundColor: "#000", boxShadow: "0 10px 40px rgba(0,0,0,0.25)" },
    side: { width: 116, alignItems: "center", gap: 14 },
    navButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: p.buttonBg,
      alignItems: "center",
      justifyContent: "center",
    },
    navButtonDisabled: { opacity: 0.35 },
    hint: { color: p.textMuted, fontSize: 12, marginTop: 6 },
    message: { alignItems: "center", marginTop: 80, paddingHorizontal: 32, gap: 16 },
    messageText: { color: p.text, fontSize: 15, textAlign: "center" },
    primaryButton: { backgroundColor: p.buttonBg, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 20 },
    primaryButtonText: { color: p.buttonText, fontWeight: "700" },
  });
}
