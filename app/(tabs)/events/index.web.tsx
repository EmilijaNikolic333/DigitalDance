import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";

import { EventsCalendar } from "@/components/events-calendar";
import { ExploreMap, type ExploreMapEvent } from "@/components/explore-map";
import { FiltersButton } from "@/components/filters-button";
import { PageTour } from "@/components/page-tour";
import { useTheme } from "@/contexts/theme-context";
import { EVENT_TYPE_LABEL } from "@/lib/event-types";
import { DANCE_STYLES } from "@/lib/profile-options";
import type { Palette } from "@/lib/theme";
import { getMyAppliedEventIds } from "@/services/applications";
import { type EventWithOrganizer, getActiveEvents, getRecommendedEvents } from "@/services/events";
import type { DateRange } from "@/services/public-events";
import {
  getEventRecommendationsCache,
  isRecommendationsStale,
  refreshEventRecommendations,
} from "@/services/recommendations";

type EventsTab = "all" | "recommended";
type ListedEvent = EventWithOrganizer & { reason?: string };

const DATE_RANGES: { value: DateRange; label: string; days?: number }[] = [
  { value: "any", label: "Any date" },
  { value: "week", label: "Next 7 days", days: 7 },
  { value: "month", label: "Next 30 days", days: 30 },
  { value: "three_months", label: "Next 3 months", days: 90 },
];

const WIDE_BREAKPOINT = 900;
const STICKY_MIN_HEIGHT = 860;

function formatEventDate(iso: string) {
  const date = new Date(iso);
  return (
    date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) +
    " · " +
    date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

function matchesFilters(event: EventWithOrganizer, danceStyle: string | null, city: string, dateRange: DateRange) {
  if (danceStyle && !(event.dance_styles ?? []).includes(danceStyle)) return false;
  const cityQuery = city.trim().toLowerCase();
  if (cityQuery && !(event.city ?? "").toLowerCase().includes(cityQuery)) return false;
  const days = DATE_RANGES.find((r) => r.value === dateRange)?.days;
  if (days) {
    const until = new Date();
    until.setHours(23, 59, 59, 999);
    until.setDate(until.getDate() + days);
    if (new Date(event.event_date) > until) return false;
  }
  return true;
}

/**
 * Website Events tab for logged-in users, in the same desktop layout as the public page:
 * filters on top, the list on the left, the calendar and map on the right. Clicking an event opens the
 * full event page (apply, save, share). The mobile app uses index.tsx (calendar + map).
 */
export default function EventsWebScreen() {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  // The calendar and map stay in view while the list scrolls, if the window fits them both.
  const stickySide = height >= STICKY_MIN_HEIGHT;

  const [tab, setTab] = useState<EventsTab>("all");
  const [danceStyle, setDanceStyle] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>("any");
  // In a narrow window the style and date filters are folded away behind a button.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const showChips = wide || filtersOpen;

  const [events, setEvents] = useState<EventWithOrganizer[]>([]);
  const [appliedEventIds, setAppliedEventIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const [recommendedEvents, setRecommendedEvents] = useState<(EventWithOrganizer & { reason: string })[]>([]);
  const [recommendedLoaded, setRecommendedLoaded] = useState(false);
  const [recommendedLoading, setRecommendedLoading] = useState(false);
  const [recommendedError, setRecommendedError] = useState<string | null>(null);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const topRef = useRef<ViewInstance>(null);
  const tabsRef = useRef<ViewInstance>(null);
  const filtersRef = useRef<ViewInstance>(null);
  const calendarRef = useRef<ViewInstance>(null);
  const mapRef = useRef<ViewInstance>(null);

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

  const selectTab = (next: EventsTab) => {
    setTab(next);
    if (next === "recommended" && !recommendedLoaded) loadRecommended(false);
  };

  const source: ListedEvent[] = tab === "all" ? events : recommendedEvents;
  const listLoading = tab === "all" ? loading : recommendedLoading && !recommendedLoaded;
  const listError = tab === "all" ? error : recommendedError;
  const shown = source.filter((e) => matchesFilters(e, danceStyle, city, dateRange));
  const hasFilters = !!danceStyle || !!city.trim() || dateRange !== "any";

  const mapEvents: ExploreMapEvent[] = shown
    .filter((e) => e.location_lat !== null && e.location_lng !== null)
    .map((e) => ({ id: e.id, title: e.title, latitude: e.location_lat as number, longitude: e.location_lng as number }));

  const openEvent = (id: string) => router.push({ pathname: "/event/[id]", params: { id } });

  const filters = (
    <View style={styles.filters}>
      <View style={styles.topRow}>
        <View ref={tabsRef} style={styles.tabs}>
          <Pressable style={[styles.tab, tab === "all" && styles.tabActive]} onPress={() => selectTab("all")}>
            <Text style={[styles.tabText, tab === "all" && styles.tabTextActive]}>The Stage</Text>
          </Pressable>
          <Pressable style={[styles.tab, tab === "recommended" && styles.tabActive]} onPress={() => selectTab("recommended")}>
            <Text style={[styles.tabText, tab === "recommended" && styles.tabTextActive]}>Your Rhythm</Text>
          </Pressable>
        </View>

        <View ref={filtersRef} style={wide ? null : styles.searchRow}>
          <View style={[styles.cityRow, !wide && styles.cityRowNarrow]}>
            <Ionicons name="location-outline" size={18} color={palette.text} />
            <TextInput
              style={styles.cityInput}
              value={city}
              onChangeText={setCity}
              placeholder="City"
              placeholderTextColor={palette.raisedTextMuted}
              maxLength={60}
            />
          </View>
          {wide ? null : (
            <FiltersButton
              open={filtersOpen}
              count={(danceStyle ? 1 : 0) + (dateRange !== "any" ? 1 : 0)}
              onPress={() => setFiltersOpen((current) => !current)}
            />
          )}
        </View>
      </View>

      {showChips ? (
        <>
          <View style={styles.chipRow}>
            <Pressable style={[styles.chip, !danceStyle && styles.chipSelected]} onPress={() => setDanceStyle(null)}>
              <Text style={[styles.chipText, !danceStyle && styles.chipTextSelected]}>All styles</Text>
            </Pressable>
            {DANCE_STYLES.map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, danceStyle === s && styles.chipSelected]}
                onPress={() => setDanceStyle(danceStyle === s ? null : s)}
              >
                <Text style={[styles.chipText, danceStyle === s && styles.chipTextSelected]}>{s}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.chipRow}>
            {DATE_RANGES.map((r) => (
              <Pressable
                key={r.value}
                style={[styles.chip, dateRange === r.value && styles.chipSelected]}
                onPress={() => setDateRange(r.value)}
              >
                <Text style={[styles.chipText, dateRange === r.value && styles.chipTextSelected]}>{r.label}</Text>
              </Pressable>
            ))}
            {hasFilters ? (
              <Pressable
                style={styles.clear}
                onPress={() => {
                  setDanceStyle(null);
                  setCity("");
                  setDateRange("any");
                }}
              >
                <Text style={styles.clearText}>Clear filters</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );

  const list = listLoading ? (
    <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 40 }} />
  ) : listError ? (
    <View style={styles.message}>
      <Text style={styles.emptyText}>Couldn&apos;t load events: {listError}</Text>
      <Pressable style={styles.primaryButton} onPress={tab === "all" ? load : () => loadRecommended(true)}>
        <Text style={styles.primaryButtonText}>Try again</Text>
      </Pressable>
    </View>
  ) : shown.length === 0 ? (
    <Text style={styles.emptyText}>
      {hasFilters
        ? "No events match these filters."
        : tab === "all"
          ? "There are no upcoming events right now."
          : "Apply to or save a few events so we can recommend more."}
    </Text>
  ) : (
    <View style={styles.list}>
      <Text style={styles.count}>
        {shown.length} {shown.length === 1 ? "event" : "events"}
      </Text>
      {shown.map((event) => (
        <Pressable key={event.id} style={styles.card} onPress={() => openEvent(event.id)} accessibilityRole="link">
          {event.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={[styles.cover, styles.coverPlaceholder]}>
              <Ionicons name="musical-notes" size={28} color={palette.accent} />
            </View>
          )}
          <View style={styles.cardBody}>
            <View style={styles.cardTop}>
              <Text style={styles.cardType}>{EVENT_TYPE_LABEL[event.event_type] ?? event.event_type}</Text>
              {appliedEventIds.has(event.id) ? (
                <View style={styles.appliedBadge}>
                  <Ionicons name="checkmark-circle" size={13} color={palette.selectedText} />
                  <Text style={styles.appliedText}>Applied</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {event.title}
            </Text>
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={14} color={palette.raisedTextMuted} />
              <Text style={styles.metaText}>{formatEventDate(event.event_date)}</Text>
            </View>
            {event.city ? (
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={palette.raisedTextMuted} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {event.city}
                </Text>
              </View>
            ) : null}
            {event.organizer ? (
              <Text style={styles.organizer} numberOfLines={1}>
                by {event.organizer.organization_name || event.organizer.full_name}
              </Text>
            ) : null}
            {event.reason ? <Text style={styles.reason}>{event.reason}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );

  const map = (
    <View ref={mapRef}>
      <ExploreMap events={mapEvents} height={wide ? 360 : 300} onSelect={openEvent} />
    </View>
  );
  const calendar = (
    <View ref={calendarRef}>
      <EventsCalendar events={shown} onSelect={openEvent} />
    </View>
  );

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        <View ref={topRef} style={styles.top} />
        <View style={styles.page}>
          <Text style={styles.title}>Events</Text>
          <Text style={styles.subtitle}>Auditions, workshops and dance events. Open one to apply.</Text>

          {filters}

          {wide ? (
            <View style={styles.columns}>
              <View style={styles.listColumn}>{list}</View>
              <View style={[styles.sideColumn, stickySide && styles.sideColumnSticky]}>
                {calendar}
                {map}
              </View>
            </View>
          ) : (
            <View style={styles.stacked}>
              {map}
              {calendar}
              {list}
            </View>
          )}
        </View>
      </ScrollView>
      <PageTour
        id="events"
        ready={!loading}
        scroll={{ view: scrollRef, top: topRef }}
        steps={[
          {
            target: tabsRef,
            title: "Two lists",
            text: "The Stage shows all upcoming events, Your Rhythm the ones picked for you.",
          },
          {
            target: filtersRef,
            title: "Find the right one",
            text: "Search by city, or use the filters for dance style and date.",
          },
          {
            target: calendarRef,
            title: "Event calendar",
            text: "Days with events are marked. Tap one to see what is on that day.",
          },
          { target: mapRef, title: "Events on the map", text: "Every pin is an event. Tap it to see the details." },
        ]}
      />
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    top: { position: "absolute", top: 0, left: 0, width: 1, height: 1 },
    scroll: { paddingBottom: 60 },
    page: { width: "100%", maxWidth: 1200, alignSelf: "center", paddingHorizontal: 20 },
    title: { fontSize: 32, fontWeight: "800", color: p.text, marginTop: 20 },
    subtitle: { fontSize: 16, color: p.text, opacity: 0.8, marginTop: 6, marginBottom: 20 },
    filters: { gap: 12, marginBottom: 20 },
    topRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, alignItems: "center" },
    tabs: {
      flexDirection: "row",
      gap: 4,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 24,
      padding: 4,
    },
    tab: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20 },
    tabActive: { backgroundColor: p.selectedBg },
    tabText: { color: p.raisedText, fontWeight: "700" },
    tabTextActive: { color: p.selectedText },
    cityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 22,
      paddingHorizontal: 16,
      width: 320,
    },
    cityInput: { flex: 1, minWidth: 0, paddingVertical: 11, fontSize: 15, color: p.raisedText },
    searchRow: { flexDirection: "row", gap: 10, width: "100%" },
    cityRowNarrow: { flex: 1, width: "auto", maxWidth: "none" },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
    chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder },
    chipSelected: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    chipText: { color: p.raisedText, fontWeight: "600", textTransform: "capitalize" },
    chipTextSelected: { color: p.selectedText },
    clear: { paddingHorizontal: 8 },
    clearText: { color: p.accent, fontWeight: "700" },
    columns: { flexDirection: "row", gap: 24, alignItems: "flex-start" },
    listColumn: { flex: 1 },
    sideColumn: { flex: 1, gap: 20 },
    sideColumnSticky: { position: "sticky" as "relative", top: 16 },
    stacked: { gap: 20 },
    list: { gap: 14, marginTop: 4 },
    count: { color: p.text, fontWeight: "700", marginBottom: 2 },
    card: {
      flexDirection: "row",
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 18,
      overflow: "hidden",
    },
    cover: { width: 120, minHeight: 120 },
    coverPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: p.gradient[0] },
    cardBody: { flex: 1, padding: 14, gap: 4 },
    cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    cardType: { color: p.raisedAccent, fontWeight: "700", fontSize: 12, textTransform: "uppercase" },
    appliedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: p.selectedBg,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    appliedText: { color: p.selectedText, fontSize: 12, fontWeight: "700" },
    cardTitle: { color: p.raisedText, fontWeight: "800", fontSize: 17 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    metaText: { color: p.raisedTextMuted, fontSize: 13, flexShrink: 1 },
    organizer: { color: p.raisedText, fontSize: 13, marginTop: 2 },
    reason: { color: p.raisedAccent, fontSize: 13, fontStyle: "italic", marginTop: 2 },
    message: { alignItems: "center", gap: 14, marginTop: 30 },
    emptyText: { color: p.text, fontSize: 15, marginTop: 30, textAlign: "center" },
    primaryButton: { backgroundColor: p.buttonBg, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 20 },
    primaryButtonText: { color: p.buttonText, fontWeight: "700" },
  });
}
