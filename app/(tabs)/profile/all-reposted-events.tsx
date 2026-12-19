import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ProfileEventCard } from "@/components/profile-event-card";
import { useRepostContext } from "@/contexts/repost-context";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import { getMyAppliedEventIds } from "@/services/applications";
import { getRepostedEvents, type RepostedEventItem } from "@/services/reposted-events";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

export default function AllRepostedEventsScreen() {
  const [events, setEvents] = useState<RepostedEventItem[]>([]);
  const [appliedEventIds, setAppliedEventIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const { isEventReposted } = useRepostContext();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    Promise.all([getRepostedEvents(), getMyAppliedEventIds()]).then(([{ data, error: loadError }, appliedIds]) => {
      setEvents(data);
      setAppliedEventIds(appliedIds);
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

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView contentContainerStyle={[styles.container, WEB_PAGE_CONTENT]}>
        <Pressable onPress={() => router.back()} style={styles.closeButton} hitSlop={12}>
          <Ionicons name="close" size={26} color={palette.text} />
        </Pressable>

        <Text style={styles.title}>Reposted events</Text>

        {loading ? (
          <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.emptyText}>Couldn&apos;t load your reposted events. Check your connection.</Text>
            <Pressable style={styles.retryButton} onPress={load}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : events.filter((e) => isEventReposted(e.id, true)).length === 0 ? (
          <Text style={styles.emptyText}>You haven&apos;t reposted any events yet.</Text>
        ) : (
          <View style={styles.list}>
            {events
              .filter((event) => isEventReposted(event.id, true))
              .map((event) => (
                <ProfileEventCard
                  key={event.id}
                  event={event}
                  onPress={() => router.push({ pathname: "/event/[id]", params: { id: event.id } })}
                  isApplied={appliedEventIds.has(event.id)}
                  showSaveButton
                  isSaved={event.isSaved}
                  showRepostButton
                  isReposted
                />
              ))}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    container: { flexGrow: 1, alignItems: "center", padding: 24, paddingTop: 60, paddingBottom: 40 },
    closeButton: { position: "absolute", top: 50, left: 16 },
    title: { fontSize: 22, fontWeight: "700", color: p.text, marginBottom: 8 },
    list: { width: "100%" },
    errorBox: { alignItems: "center", marginTop: 40 },
    emptyText: { fontSize: 14, color: p.text, textAlign: "center" },
    retryButton: {
      marginTop: 16,
      backgroundColor: p.buttonBg,
      paddingVertical: 10,
      paddingHorizontal: 24,
      borderRadius: 20,
    },
    retryButtonText: { color: p.buttonText, fontWeight: "700", fontSize: 14 },
  });
}
