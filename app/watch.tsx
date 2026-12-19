import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { DesktopColumn } from "@/components/desktop-column";
import { VideoFeedItem } from "@/components/video-feed-item";
import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useTopOffset } from "@/hooks/use-top-offset";
import { type FeedVideo, getFeedVideoById } from "@/services/videos";

/** Website: height taken by the navigation bar and the space around the video. */
const WEB_CHROME_HEIGHT = 110;

/** Bare player, for videos we don't have full Feed data for (no videoId passed). */
function BarePlayer({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  const isFocused = useIsFocused();

  useEffect(() => {
    if (isFocused) player.play();
    else player.pause();
  }, [isFocused, player]);

  return <VideoView playsInline player={player} style={styles.video} contentFit="contain" nativeControls />;
}

export default function WatchVideoScreen() {
  const { url, videoId } = useLocalSearchParams<{ url: string; videoId?: string }>();
  const { height: windowHeight } = useWindowDimensions();
  const { palette } = useTheme();
  // False while another screen (e.g. a profile) covers this one: it stays mounted underneath,
  // so the video has to be paused or its sound would keep playing.
  const isFocused = useIsFocused();
  // Website, wide window: the video sits centred in an upright frame, like on Spotlight.
  const desktop = useIsDesktop();
  const topOffset = useTopOffset(false);
  // Phones: the space actually left for the video. On the website the top bar takes part of the
  // window, and a video as tall as the window would hide its bottom (the progress line) below it.
  const [areaHeight, setAreaHeight] = useState(0);
  const height = desktop ? Math.max(420, windowHeight - WEB_CHROME_HEIGHT) : areaHeight || windowHeight;
  const stageWidth = Math.round((height * 9) / 16);
  const [feedVideo, setFeedVideo] = useState<FeedVideo | null>(null);
  const [loading, setLoading] = useState(!!videoId);

  useEffect(() => {
    if (!videoId) return;
    getFeedVideoById(videoId).then((video) => {
      setFeedVideo(video);
      setLoading(false);
    });
  }, [videoId]);

  return (
    <View
      style={desktop ? styles.desktopContainer : styles.container}
      onLayout={(e) => setAreaHeight(Math.round(e.nativeEvent.layout.height))}
    >
      {/* Same light/dark page background as Spotlight. */}
      {desktop ? <LinearGradient colors={palette.gradient} style={StyleSheet.absoluteFill} /> : null}
      <DesktopColumn desktop={desktop} style={[styles.desktopStage, { width: stageWidth, height }]}>
      {videoId ? (
        loading ? (
          <ActivityIndicator size="large" color="#fff" style={styles.loading} />
        ) : feedVideo ? (
          <VideoFeedItem video={feedVideo} height={height} active={isFocused} contentFit={desktop ? "contain" : "cover"} />
        ) : (
          <BarePlayer url={url} />
        )
      ) : (
        <BarePlayer url={url} />
      )}
      </DesktopColumn>
      <Pressable
        onPress={() => router.back()}
        style={[styles.closeButton, { top: topOffset }, desktop && styles.desktopCloseButton]}
        hitSlop={12}
      >
        <Ionicons name={desktop ? "arrow-back" : "close"} size={28} color={desktop ? palette.text : "#fff"} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  video: { flex: 1 },
  loading: { flex: 1 },
  closeButton: { position: "absolute", top: 50, left: 16, zIndex: 1 },
  // Website desktop layout (see useIsDesktop); never used on phones.
  desktopContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  desktopStage: { borderRadius: 18, overflow: "hidden", backgroundColor: "#000", boxShadow: "0 10px 40px rgba(0,0,0,0.25)" },
  desktopCloseButton: { top: 20, left: 24 },
});
