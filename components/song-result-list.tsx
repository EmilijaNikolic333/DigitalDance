import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useVideoPlayer } from "expo-video";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SongAudio } from "@/components/song-audio";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import type { Song } from "@/services/music";

interface SongResultListProps {
  songs: Song[];
  onSelect: (song: Song) => void;
  /** "dark": white text for the camera screen. Default: the app's colors. */
  variant?: "default" | "dark";
}

/**
 * Search results for picking a song. Tapping a song plays its preview (tap again to stop),
 * so it can be heard first; the arrow on the right picks it. Only one preview plays at a time,
 * and it stops when a song is picked or the list goes away.
 */
export function SongResultList({ songs, onSelect, variant = "default" }: SongResultListProps) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette, variant === "dark"), [palette, variant]);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const playing = songs.find((s) => s.id === playingId) ?? null;

  const player = useVideoPlayer(playing?.previewUrl ?? null, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    if (!playing) return;
    player.play();
    const subscription = player.addListener("playToEnd", () => setPlayingId(null));
    return () => subscription.remove();
  }, [player, playing]);

  const accent = variant === "dark" ? "#C06BE4" : palette.accent;
  const iconColor = variant === "dark" ? "#fff" : palette.text;

  return (
    <View style={styles.list}>
      {playing ? <SongAudio player={player} /> : null}
      {songs.map((song) => {
        const isPlaying = song.id === playingId;
        return (
          <View key={song.id} style={[styles.row, isPlaying && styles.rowPlaying]}>
            <Pressable
              style={styles.listen}
              onPress={() => setPlayingId(isPlaying ? null : song.id)}
              accessibilityLabel={isPlaying ? `Stop ${song.title}` : `Listen to ${song.title}`}
            >
              <View>
                <Image source={{ uri: song.artworkUrl }} style={styles.artwork} />
                <View style={styles.playBadge}>
                  <Ionicons name={isPlaying ? "pause" : "play"} size={16} color="#fff" />
                </View>
              </View>
              <View style={styles.info}>
                <Text style={styles.title} numberOfLines={1}>
                  {song.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {isPlaying ? "Playing preview..." : song.artist}
                </Text>
              </View>
            </Pressable>
            <Pressable
              style={styles.pick}
              onPress={() => {
                setPlayingId(null);
                onSelect(song);
              }}
              hitSlop={8}
              accessibilityLabel={`Use ${song.title}`}
            >
              <Ionicons name="arrow-forward-circle" size={32} color={isPlaying ? accent : iconColor} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

function createStyles(p: Palette, dark: boolean) {
  return StyleSheet.create({
    list: { width: "100%" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: dark ? "rgba(255,255,255,0.06)" : p.raisedCard,
      borderRadius: 14,
      padding: 8,
      width: "100%",
      marginBottom: 8,
      borderWidth: 1.5,
      borderColor: dark ? "transparent" : p.raisedCardBorder,
    },
    rowPlaying: { borderColor: dark ? "#C06BE4" : p.accent },
    listen: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
    artwork: { width: 44, height: 44, borderRadius: 8 },
    playBadge: {
      ...StyleSheet.absoluteFill,
      borderRadius: 8,
      backgroundColor: "rgba(0,0,0,0.35)",
      alignItems: "center",
      justifyContent: "center",
    },
    info: { flex: 1 },
    title: { fontSize: 13, fontWeight: "700", color: dark ? "#fff" : p.raisedText },
    artist: { fontSize: 12, color: dark ? "rgba(255,255,255,0.6)" : p.raisedTextMuted },
    pick: { paddingHorizontal: 4 },
  });
}
