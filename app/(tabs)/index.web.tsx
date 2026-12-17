import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { VideoFeedItem } from "@/components/video-feed-item";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import {
  getFeedRecommendationsCache,
  isRecommendationsStale,
  refreshFeedRecommendations,
} from "@/services/recommendations";
import { type FeedVideo, getFeedVideos, getRecommendedFeedVideos } from "@/services/videos";

type FeedTab = "spotlight" | "recommended";
type RecommendedVideo = FeedVideo & { reason: string };

/** Height taken by the top navigation bar and the tab pills above the video. */
const CHROME_HEIGHT = 150;
/** One wheel "notch" changes video at most this often, so a trackpad swipe moves one video. */
const WHEEL_COOLDOWN_MS = 700;

/**
 * Website Spotlight: one video at a time in the middle of the page, like a desktop video feed.
 * Next / previous with the arrow buttons, the keyboard (↑ ↓) or the mouse wheel.
 * The mobile app uses index.tsx (full-screen swipe feed).
 */
export default function SpotlightWebScreen() {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { height: windowHeight } = useWindowDimensions();
  const isFocused = useIsFocused();

  const [activeTab, setActiveTab] = useState<FeedTab>("spotlight");
  const [index, setIndex] = useState(0);

  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const [recommendedVideos, setRecommendedVideos] = useState<RecommendedVideo[]>([]);
  const [recommendedLoaded, setRecommendedLoaded] = useState(false);
  const [recommendedLoading, setRecommendedLoading] = useState(false);
  const [recommendedError, setRecommendedError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    getFeedVideos().then(({ data, error: loadError }) => {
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

  const selectTab = (tab: FeedTab) => {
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
  const reason = activeTab === "recommended" ? recommendedVideos[current]?.reason : undefined;

  const count = activeVideos.length;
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

  const videoHeight = Math.max(420, windowHeight - CHROME_HEIGHT);
  const videoWidth = Math.round((videoHeight * 9) / 16);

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
      <View style={styles.stageRow}>
        <View ref={(el) => setStage(el as unknown as HTMLElement | null)} style={[styles.stage, { width: videoWidth, height: videoHeight }]}>
          {/* Keyed by id: each video gets a fresh player, and the previous one is released. */}
          <VideoFeedItem key={video.id} video={video} height={videoHeight} active={isFocused} />
        </View>

        <View style={styles.side}>
          <Pressable
            style={[styles.navButton, current === 0 && styles.navButtonDisabled]}
            onPress={goPrev}
            disabled={current === 0}
            accessibilityLabel="Previous video"
          >
            <Ionicons name="chevron-up" size={26} color={palette.buttonText} />
          </Pressable>
          <Text style={styles.position}>
            {current + 1} / {count}
          </Text>
          <Pressable
            style={[styles.navButton, current >= count - 1 && styles.navButtonDisabled]}
            onPress={goNext}
            disabled={current >= count - 1}
            accessibilityLabel="Next video"
          >
            <Ionicons name="chevron-down" size={26} color={palette.buttonText} />
          </Pressable>
          <Text style={styles.hint}>↑ ↓ or scroll</Text>
          {reason ? <Text style={styles.reason}>{reason}</Text> : null}
        </View>
      </View>
    );
  }

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <View style={styles.tabs}>
        <Pressable style={[styles.tab, activeTab === "spotlight" && styles.tabActive]} onPress={() => selectTab("spotlight")}>
          <Text style={[styles.tabText, activeTab === "spotlight" && styles.tabTextActive]}>Spotlight</Text>
        </Pressable>
        <Pressable style={[styles.tab, activeTab === "recommended" && styles.tabActive]} onPress={() => selectTab("recommended")}>
          <Text style={[styles.tabText, activeTab === "recommended" && styles.tabTextActive]}>Your Rhythm</Text>
        </Pressable>
      </View>
      {body}
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1, alignItems: "center" },
    tabs: { flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 14, backgroundColor: p.card, borderRadius: 24, padding: 4 },
    tab: { paddingVertical: 8, paddingHorizontal: 20, borderRadius: 20 },
    tabActive: { backgroundColor: p.selectedBg },
    tabText: { color: p.text, fontWeight: "700", fontSize: 15 },
    tabTextActive: { color: p.selectedText },
    stageRow: { flexDirection: "row", alignItems: "center", gap: 24, paddingLeft: 140 },
    stage: { borderRadius: 18, overflow: "hidden", backgroundColor: "#000", boxShadow: "0 10px 40px rgba(0,0,0,0.25)" },
    side: { width: 116, alignItems: "center", gap: 12 },
    navButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: p.buttonBg,
      alignItems: "center",
      justifyContent: "center",
    },
    navButtonDisabled: { opacity: 0.35 },
    position: { color: p.text, fontWeight: "700" },
    hint: { color: p.textMuted, fontSize: 12, marginTop: 6 },
    reason: { color: p.text, fontSize: 13, textAlign: "center", marginTop: 10 },
    message: { alignItems: "center", marginTop: 80, paddingHorizontal: 32, gap: 16 },
    messageText: { color: p.text, fontSize: 15, textAlign: "center" },
    primaryButton: { backgroundColor: p.buttonBg, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 20 },
    primaryButtonText: { color: p.buttonText, fontWeight: "700" },
  });
}
