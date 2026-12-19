import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { EventsCalendar } from "@/components/events-calendar";
import { ExploreMap, type ExploreMapEvent } from "@/components/explore-map";
import { FiltersButton } from "@/components/filters-button";
import { SiteHeader } from "@/components/site-header";
import { useTheme } from "@/contexts/theme-context";
import { EVENT_TYPE_LABEL } from "@/lib/event-types";
import { DANCE_STYLES } from "@/lib/profile-options";
import type { Palette } from "@/lib/theme";
import { type DateRange, getPublicEvents, type PublicEvent } from "@/services/public-events";

const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: "any", label: "Any date" },
  { value: "week", label: "Next 7 days" },
  { value: "month", label: "Next 30 days" },
  { value: "three_months", label: "Next 3 months" },
];

// Side-by-side list and map from this width up.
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

/** Public website home: every active, upcoming event as a list, in a calendar and on a map, with filters. */
export default function ExploreScreen() {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  // The calendar and map stay in view while the list scrolls, if the window fits them both.
  const stickySide = height >= STICKY_MIN_HEIGHT;

  const [danceStyle, setDanceStyle] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>("any");
  // In a narrow window the style and date filters are folded away behind a button.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const showChips = wide || filtersOpen;

  const [events, setEvents] = useState<PublicEvent[]>([]);
  // The filters the current list belongs to; while they differ, a load is pending.
  const filterKey = JSON.stringify([danceStyle, city.trim(), dateRange]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = loadedFor !== filterKey;

  useEffect(() => {
    let cancelled = false;
    // Typing a city waits a moment before searching; chips apply right away.
    const timeout = setTimeout(() => {
      getPublicEvents({ danceStyle, city, dateRange }).then(({ data, error: loadError }) => {
        if (cancelled) return;
        setEvents(data);
        setError(loadError ?? null);
        setLoadedFor(filterKey);
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [danceStyle, city, dateRange, filterKey]);

  const mapEvents: ExploreMapEvent[] = useMemo(
    () =>
      events
        .filter((e) => e.location_lat !== null && e.location_lng !== null)
        .map((e) => ({ id: e.id, title: e.title, latitude: e.location_lat as number, longitude: e.location_lng as number })),
    [events]
  );

  const openEvent = (id: string) => router.push({ pathname: "/explore/[id]", params: { id } });
  const hasFilters = !!danceStyle || !!city.trim() || dateRange !== "any";

  const filters = (
    <View style={styles.filters}>
      <View style={wide ? null : styles.searchRow}>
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
          </View>
        </>
      ) : null}

      {hasFilters ? (
        <Pressable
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
  );

  const list = loading ? (
    <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 40 }} />
  ) : error ? (
    <Text style={styles.emptyText}>Couldn&apos;t load events. Check your connection and try again.</Text>
  ) : events.length === 0 ? (
    <Text style={styles.emptyText}>
      {hasFilters ? "No events match these filters." : "There are no upcoming events right now."}
    </Text>
  ) : (
    <View style={styles.list}>
      <Text style={styles.count}>
        {events.length} {events.length === 1 ? "event" : "events"}
      </Text>
      {events.map((event) => (
        <Pressable key={event.id} style={styles.card} onPress={() => openEvent(event.id)} accessibilityRole="link">
          {event.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={[styles.cover, styles.coverPlaceholder]}>
              <Ionicons name="musical-notes" size={28} color={palette.accent} />
            </View>
          )}
          <View style={styles.cardBody}>
            <Text style={styles.cardType}>{EVENT_TYPE_LABEL[event.event_type] ?? event.event_type}</Text>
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
          </View>
        </Pressable>
      ))}
    </View>
  );

  const map = <ExploreMap events={mapEvents} height={wide ? 360 : 300} onSelect={openEvent} />;
  const calendar = <EventsCalendar events={events} onSelect={openEvent} />;

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <SiteHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <Text style={styles.title}>Auditions & dance events</Text>
          <Text style={styles.subtitle}>
            Find upcoming auditions, workshops and dance events. Sign up for free to apply.
          </Text>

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
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    scroll: { paddingBottom: 60 },
    page: { width: "100%", maxWidth: 1200, alignSelf: "center", paddingHorizontal: 20 },
    title: { fontSize: 32, fontWeight: "800", color: p.text, marginTop: 20 },
    subtitle: { fontSize: 16, color: p.text, opacity: 0.8, marginTop: 6, marginBottom: 20 },
    filters: { gap: 12, marginBottom: 20 },
    cityRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 22,
      paddingHorizontal: 16,
      maxWidth: 360,
    },
    cityInput: { flex: 1, minWidth: 0, paddingVertical: 11, fontSize: 15, color: p.raisedText },
    searchRow: { flexDirection: "row", gap: 10, width: "100%" },
    cityRowNarrow: { flex: 1, width: "auto", maxWidth: "none" },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder },
    chipSelected: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    chipText: { color: p.raisedText, fontWeight: "600", textTransform: "capitalize" },
    chipTextSelected: { color: p.selectedText },
    clearText: { color: p.accent, fontWeight: "700" },
    columns: { flexDirection: "row", gap: 24, alignItems: "flex-start" },
    listColumn: { flex: 1 },
    sideColumn: { flex: 1, gap: 20 },
    sideColumnSticky: { position: "sticky" as "relative", top: 16 },
    stacked: { gap: 20 },
    list: { gap: 14, marginTop: 4 },
    count: { color: p.text, fontWeight: "700", marginBottom: 2 },
    card: { flexDirection: "row", backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder, borderRadius: 18, overflow: "hidden" },
    cover: { width: 120, minHeight: 120 },
    coverPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: p.gradient[0] },
    cardBody: { flex: 1, padding: 14, gap: 4 },
    cardType: { color: p.raisedAccent, fontWeight: "700", fontSize: 12, textTransform: "uppercase" },
    cardTitle: { color: p.raisedText, fontWeight: "800", fontSize: 17 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    metaText: { color: p.raisedTextMuted, fontSize: 13, flexShrink: 1 },
    organizer: { color: p.raisedText, fontSize: 13, marginTop: 2 },
    emptyText: { color: p.text, fontSize: 15, marginTop: 30, textAlign: "center" },
  });
}
