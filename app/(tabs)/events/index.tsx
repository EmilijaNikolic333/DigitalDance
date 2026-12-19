import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View, type ViewInstance } from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";

import { EventCard } from "@/components/event-card";
import { EventsCalendar } from "@/components/events-calendar";
import { PageTour } from "@/components/page-tour";
import { useTheme } from "@/contexts/theme-context";
import { isExpoGo } from "@/lib/is-expo-go";
import { DARK_MAP_STYLE } from "@/lib/map-style";
import type { Palette } from "@/lib/theme";
import { getMyAppliedEventIds } from "@/services/applications";
import { type EventWithOrganizer, getActiveEvents, getRecommendedEvents } from "@/services/events";
import {
  getEventRecommendationsCache,
  isRecommendationsStale,
  refreshEventRecommendations,
} from "@/services/recommendations";

const DEFAULT_REGION: Region = {
  latitude: 44.7866,
  longitude: 20.4489,
  latitudeDelta: 0.5,
  longitudeDelta: 0.5,
};

export default function EventsListScreen() {
  const [events, setEvents] = useState<EventWithOrganizer[]>([]);
  const [appliedEventIds, setAppliedEventIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const topRef = useRef<ViewInstance>(null);
  const mapRef = useRef<ViewInstance>(null);
  const calendarRef = useRef<ViewInstance>(null);
  const tabsRef = useRef<ViewInstance>(null);
  const { darkMode, palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [eventsTab, setEventsTab] = useState<"all" | "recommended">("all");
  const [recommendedEvents, setRecommendedEvents] = useState<(EventWithOrganizer & { reason: string })[]>([]);
  const [recommendedLoaded, setRecommendedLoaded] = useState(false);
  const [recommendedLoading, setRecommendedLoading] = useState(false);
  const [recommendedError, setRecommendedError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!hasLoadedRef.current) setLoading(true);
    Promise.all([getActiveEvents(), getMyAppliedEventIds()]).then(([{ data, error: loadError }, appliedIds]) => {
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

  const loadRecommended = useCallback(async (forceRefresh: boolean) => {
    setRecommendedLoading(true);
    setRecommendedError(null);

    const { updatedAt } = await getEventRecommendationsCache();
    if (forceRefresh || isRecommendationsStale(updatedAt)) {
      const { error: refreshError } = await refreshEventRecommendations();
      if (refreshError) {
        setRecommendedError(refreshError);
        setRecommendedLoading(false);
        setRecommendedLoaded(true);
        return;
      }
    }

    const { data, error: loadError } = await getRecommendedEvents();
    setRecommendedEvents(data);
    setRecommendedError(loadError ?? null);
    setRecommendedLoading(false);
    setRecommendedLoaded(true);
  }, []);

  // Recommendations load the first time their tab is opened.
  const selectEventsTab = (tab: "all" | "recommended") => {
    setEventsTab(tab);
    if (tab === "recommended" && !recommendedLoaded) loadRecommended(false);
  };

  const eventsWithLocation = events.filter((e) => e.location_lat !== null && e.location_lng !== null);

  const region = useMemo<Region>(() => {
    if (eventsWithLocation.length === 0) return DEFAULT_REGION;

    const lats = eventsWithLocation.map((e) => e.location_lat as number);
    const lngs = eventsWithLocation.map((e) => e.location_lng as number);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    return {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2,
      latitudeDelta: Math.max(0.08, (maxLat - minLat) * 1.6),
      longitudeDelta: Math.max(0.08, (maxLng - minLng) * 1.6),
    };
  }, [eventsWithLocation]);

  const goToEvent = (id: string) => router.push({ pathname: "/event/[id]", params: { id } });

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
        <View ref={topRef} style={styles.top} collapsable={false} />
        <Image
          source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
          style={styles.logo}
          contentFit="contain"
        />
        <Text style={styles.subtitle}>Find and apply to upcoming auditions and dance workshops!</Text>

        <View ref={mapRef} style={styles.mapCard} collapsable={false}>
          {isExpoGo ? (
            <MapView
              style={styles.map}
              region={region}
              userInterfaceStyle={darkMode ? "dark" : "light"}
              customMapStyle={darkMode ? DARK_MAP_STYLE : undefined}
            >
              {eventsWithLocation.map((event) => (
                <Marker
                  key={event.id}
                  coordinate={{ latitude: event.location_lat as number, longitude: event.location_lng as number }}
                  onPress={() => goToEvent(event.id)}
                  anchor={{ x: 0.5, y: 1 }}
                >
                  <View style={styles.pin}>
                    <View style={styles.pinLabel}>
                      <Text style={styles.pinLabelText} numberOfLines={2}>
                        {event.title}
                      </Text>
                    </View>
                    <Ionicons name="location" size={30} color={palette.accent} />
                  </View>
                </Marker>
              ))}
            </MapView>
          ) : (
            <View style={styles.mapUnavailable}>
              <Ionicons name="map-outline" size={28} color="#fff" />
              <Text style={styles.mapUnavailableText}>Map view unavailable in this build</Text>
            </View>
          )}
        </View>

        <View ref={calendarRef} style={styles.calendar} collapsable={false}>
          <EventsCalendar events={events} onSelect={goToEvent} />
        </View>

        <View ref={tabsRef} style={styles.tabRow} collapsable={false}>
          <Pressable style={[styles.tab, eventsTab === "all" && styles.tabActive]} onPress={() => selectEventsTab("all")}>
            <Text style={[styles.tabText, eventsTab === "all" && styles.tabTextActive]}>The Stage</Text>
          </Pressable>
          <Pressable
            style={[styles.tab, eventsTab === "recommended" && styles.tabActive]}
            onPress={() => selectEventsTab("recommended")}
          >
            <Text style={[styles.tabText, eventsTab === "recommended" && styles.tabTextActive]}>Your Rhythm</Text>
          </Pressable>
        </View>

        {eventsTab === "all" ? (
          loading ? (
            <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 40 }} />
          ) : error ? (
            <View style={styles.errorBox}>
              <Text style={styles.emptyText}>Couldn&apos;t load events. Check your connection.</Text>
              <Pressable style={styles.retryButton} onPress={load}>
                <Text style={styles.retryButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : events.length === 0 ? (
            <Text style={styles.emptyText}>No events yet. Check back soon!</Text>
          ) : (
            events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onPress={() => goToEvent(event.id)}
                isApplied={appliedEventIds.has(event.id)}
                isSaved={event.isSaved}
                isReposted={event.isReposted}
              />
            ))
          )
        ) : recommendedLoading && !recommendedLoaded ? (
          <View style={styles.errorBox}>
            <ActivityIndicator size="large" color={palette.text} />
          </View>
        ) : recommendedError ? (
          <View style={styles.errorBox}>
            <Text style={styles.emptyText}>Couldn&apos;t load recommendations: {recommendedError}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadRecommended(true)}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : recommendedEvents.length === 0 ? (
          <View style={styles.errorBox}>
            <Text style={styles.emptyText}>
              Save or repost a few events so we can learn what you&apos;re looking for, then check back here.
            </Text>
            <Pressable style={styles.retryButton} onPress={() => loadRecommended(true)}>
              <Text style={styles.retryButtonText}>Refresh</Text>
            </Pressable>
          </View>
        ) : (
          recommendedEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onPress={() => goToEvent(event.id)}
              isApplied={appliedEventIds.has(event.id)}
              isSaved={event.isSaved}
              isReposted={event.isReposted}
            />
          ))
        )}
      </ScrollView>
      <PageTour
        id="events"
        ready={!loading}
        scroll={{ view: scrollRef, top: topRef }}
        steps={[
          { target: mapRef, title: "Events on the map", text: "Every pin is an event. Tap it to see the details." },
          {
            target: calendarRef,
            title: "Event calendar",
            text: "Days with events are marked. Tap one to see what is on that day.",
          },
          {
            target: tabsRef,
            title: "Two lists",
            text: "The Stage shows all upcoming events, Your Rhythm the ones picked for you.",
          },
        ]}
      />
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    top: { position: "absolute", top: 0, left: 0, width: 1, height: 1 },
    container: { alignItems: "center", padding: 20, paddingTop: 60, paddingBottom: 40 },
    logo: { width: "100%", height: 60, marginBottom: 8 },
    subtitle: { fontSize: 13, color: p.textMuted, textAlign: "center", marginBottom: 16, paddingHorizontal: 16 },
    tabRow: { flexDirection: "row", gap: 8, width: "100%", marginBottom: 14 },
    tab: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 18,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      alignItems: "center",
    },
    tabActive: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    tabText: { fontSize: 13, fontWeight: "700", color: p.raisedText },
    tabTextActive: { color: p.selectedText },
    mapCard: {
      width: "100%",
      height: 200,
      borderRadius: 20,
      overflow: "hidden",
      marginBottom: 20,
      borderWidth: 3,
      borderColor: p.card,
    },
    map: { flex: 1 },
    mapUnavailable: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: p.accent,
    },
    mapUnavailableText: { color: "#fff", fontSize: 12, fontWeight: "700", paddingHorizontal: 24, textAlign: "center" },
    calendar: { width: "100%", marginBottom: 20 },
    pin: { alignItems: "center" },
    pinLabel: {
      backgroundColor: p.accent,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderRadius: 12,
      maxWidth: 170,
      marginBottom: 3,
    },
    pinLabelText: { color: "#fff", fontSize: 11, fontWeight: "700", textAlign: "center" },
    emptyText: { fontSize: 14, color: p.text, textAlign: "center", marginTop: 40 },
    errorBox: { alignItems: "center", marginTop: 40 },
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
