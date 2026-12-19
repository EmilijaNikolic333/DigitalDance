import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { ExploreMap } from "@/components/explore-map";
import { SiteHeader } from "@/components/site-header";
import { useTheme } from "@/contexts/theme-context";
import { useIsSignedIn } from "@/hooks/use-is-signed-in";
import { isEventPast } from "@/lib/event-dates";
import { EVENT_TYPE_LABEL } from "@/lib/event-types";
import { setPostLoginRedirect } from "@/lib/post-login-redirect";
import type { Palette } from "@/lib/theme";
import { getPublicEventById, type PublicEvent } from "@/services/public-events";

function formatEventDate(iso: string) {
  const date = new Date(iso);
  return (
    date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) +
    " at " +
    date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

/** Public event page: everything about the event, and a button to apply (log in first if needed). */
export default function ExploreEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const signedIn = useIsSignedIn();

  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const loading = loadedId !== id;

  useEffect(() => {
    let cancelled = false;
    getPublicEventById(id).then((data) => {
      if (cancelled) return;
      setEvent(data);
      setLoadedId(id);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const apply = () => {
    const appEventPath = `/event/${id}`;
    if (signedIn) {
      router.push({ pathname: "/event/[id]", params: { id } });
      return;
    }
    // Come back to this event's sign-up screen in the app right after logging in.
    setPostLoginRedirect(appEventPath);
    router.push("/(auth)/login");
  };

  const createAccount = () => {
    setPostLoginRedirect(`/event/${id}`);
    router.push("/(auth)/register");
  };

  if (loading) {
    return (
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <SiteHeader />
        <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 60 }} />
      </LinearGradient>
    );
  }

  if (!event) {
    return (
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <SiteHeader />
        <View style={styles.page}>
          <Text style={styles.title}>Event not found</Text>
          <Text style={styles.body}>This event doesn&apos;t exist or is no longer available.</Text>
          <Pressable style={styles.secondaryButton} onPress={() => router.replace("/explore")}>
            <Text style={styles.secondaryButtonText}>See all events</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  const ended = isEventPast(event.event_date) || event.status !== "active";
  const hasLocation = event.location_lat !== null && event.location_lng !== null;
  const organizerName = event.organizer?.organization_name || event.organizer?.full_name;

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <SiteHeader returnTo={`/event/${id}`} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <Pressable onPress={() => router.push("/explore")} style={styles.back}>
            <Ionicons name="arrow-back" size={18} color={palette.text} />
            <Text style={styles.backText}>All events</Text>
          </Pressable>

          {event.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.cover} contentFit="cover" />
          ) : null}

          <Text style={styles.type}>{EVENT_TYPE_LABEL[event.event_type] ?? event.event_type}</Text>
          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={18} color={palette.text} />
            <Text style={styles.metaText}>{formatEventDate(event.event_date)}</Text>
          </View>
          {event.city ? (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={18} color={palette.text} />
              <Text style={styles.metaText}>{event.city}</Text>
            </View>
          ) : null}
          <View style={styles.metaRow}>
            <Ionicons name="pricetag-outline" size={18} color={palette.text} />
            <Text style={styles.metaText}>
              {event.price === null ? "Price not set" : event.price === 0 ? "Free" : `${event.price} din`}
            </Text>
          </View>

          {event.dance_styles?.length ? (
            <View style={styles.chipRow}>
              {event.dance_styles.map((s) => (
                <View key={s} style={styles.chip}>
                  <Text style={styles.chipText}>#{s.replace(" ", "")}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {ended ? (
            <View style={styles.endedBadge}>
              <Ionicons name="time-outline" size={18} color={palette.text} />
              <Text style={styles.endedText}>Event has ended</Text>
            </View>
          ) : (
            <View style={styles.ctaRow}>
              <Pressable style={styles.primaryButton} onPress={apply}>
                <Text style={styles.primaryButtonText}>Sign up for the event</Text>
              </Pressable>
              {!signedIn ? (
                <Pressable style={styles.secondaryButton} onPress={createAccount}>
                  <Text style={styles.secondaryButtonText}>Create a free account</Text>
                </Pressable>
              ) : null}
            </View>
          )}
          {!ended && !signedIn ? (
            <Text style={styles.hint}>You&apos;ll need to log in or create an account to apply.</Text>
          ) : null}

          {event.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.body}>{event.description}</Text>
            </View>
          ) : null}

          {event.requirements ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Requirements</Text>
              <Text style={styles.body}>{event.requirements}</Text>
            </View>
          ) : null}

          {event.organizer ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Organizer</Text>
              <View style={styles.organizerRow}>
                <Avatar url={event.organizer.avatar_url} size={44} />
                <Text style={styles.organizerName}>{organizerName}</Text>
              </View>
            </View>
          ) : null}

          {hasLocation ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Location</Text>
              <ExploreMap
                height={300}
                events={[
                  {
                    id: event.id,
                    title: event.title,
                    latitude: event.location_lat as number,
                    longitude: event.location_lng as number,
                  },
                ]}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1 },
    scroll: { paddingTop: 20, paddingBottom: 60 },
    page: { width: "100%", maxWidth: 820, alignSelf: "center", paddingHorizontal: 20 },
    back: { flexDirection: "row", alignItems: "center", gap: 6, marginVertical: 8 },
    backText: { color: p.text, fontWeight: "700" },
    cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: 20, marginBottom: 16 },
    type: { color: p.accent, fontWeight: "800", textTransform: "uppercase", fontSize: 13 },
    title: { fontSize: 30, fontWeight: "800", color: p.text, marginTop: 4, marginBottom: 12 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
    metaText: { color: p.text, fontSize: 15, flexShrink: 1 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
    chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder },
    chipText: { color: p.raisedText, fontWeight: "600" },
    ctaRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 22 },
    primaryButton: { backgroundColor: p.accent, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 28 },
    primaryButtonText: { color: "#fff", fontWeight: "800", fontSize: 16 },
    secondaryButton: {
      paddingVertical: 14,
      paddingHorizontal: 28,
      borderRadius: 28,
      borderWidth: 1.5,
      borderColor: p.buttonBg,
      alignSelf: "flex-start",
      marginTop: 0,
    },
    secondaryButtonText: { color: p.text, fontWeight: "800", fontSize: 16 },
    hint: { color: p.text, opacity: 0.75, marginTop: 8 },
    endedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 24,
      alignSelf: "flex-start",
      marginTop: 22,
    },
    endedText: { color: p.raisedText, fontWeight: "700" },
    section: { marginTop: 28 },
    sectionTitle: { color: p.text, fontWeight: "800", fontSize: 18, marginBottom: 8 },
    body: { color: p.text, fontSize: 15, lineHeight: 23 },
    organizerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    organizerName: { color: p.text, fontWeight: "700", fontSize: 16 },
  });
}
