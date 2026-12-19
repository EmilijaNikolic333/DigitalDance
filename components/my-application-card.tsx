import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { APPLICATION_STATUS_ICON, APPLICATION_STATUS_LABEL, getApplicationStatusColor } from "@/lib/application-status";
import type { Palette } from "@/lib/theme";
import type { MyApplication } from "@/services/applications";

function formatEventDate(iso: string) {
  return (
    new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " +
    new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

interface MyApplicationCardProps {
  application: MyApplication;
  onViewDetails: () => void;
  /** Only present once the event has passed and this application was accepted. */
  rateButton?: { label: string; onPress: () => void };
}

export function MyApplicationCard({ application, onViewDetails, rateButton }: MyApplicationCardProps) {
  const event = application.event;
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const statusColor = getApplicationStatusColor(application.status, palette);
  const desktop = useIsDesktop();

  return (
    <View style={[styles.card, desktop && styles.cardDesktop]}>
      <View style={[styles.row, desktop && styles.rowDesktop]}>
        <View style={[styles.cover, desktop && styles.coverDesktop]}>
          {event?.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.coverImage} contentFit="cover" />
          ) : (
            <Ionicons name="calendar" size={22} color="#fff" />
          )}
        </View>

        <View style={[styles.info, desktop && styles.infoDesktop]}>
          <Text style={[styles.title, desktop && styles.titleDesktop]} numberOfLines={1}>
            {event?.title ?? "Event"}
          </Text>
          {event ? (
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={desktop ? 15 : 12} color={palette.appliedText} />
              <Text style={[styles.metaText, desktop && styles.metaTextDesktop]}>{formatEventDate(event.event_date)}</Text>
            </View>
          ) : null}
          {event?.city ? (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={desktop ? 15 : 12} color={palette.appliedText} />
              <Text style={[styles.metaText, desktop && styles.metaTextDesktop]} numberOfLines={1}>
                {event.city}
              </Text>
            </View>
          ) : null}
          <View style={styles.metaRow}>
            <Ionicons name={APPLICATION_STATUS_ICON[application.status]} size={desktop ? 16 : 13} color={statusColor} />
            <Text style={[styles.statusText, desktop && styles.metaTextDesktop, { color: statusColor }]}>
              {APPLICATION_STATUS_LABEL[application.status]}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.actionsRow}>
        {rateButton ? (
          <Pressable style={styles.rateButton} onPress={rateButton.onPress}>
            <Text style={styles.rateButtonText}>{rateButton.label}</Text>
          </Pressable>
        ) : null}
        <Pressable style={styles.detailsButton} onPress={onViewDetails}>
          <Text style={styles.detailsButtonText}>View details</Text>
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    card: {
      width: "100%",
      backgroundColor: p.appliedBg,
      borderWidth: 1,
      borderColor: p.appliedBorder,
      borderRadius: 16,
      padding: 10,
      marginTop: 14,
    },
    row: { flexDirection: "row", gap: 12 },
    cover: {
      width: 60,
      height: 60,
      borderRadius: 12,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    coverImage: { ...StyleSheet.absoluteFill },
    info: { flex: 1, justifyContent: "center", gap: 3 },
    title: { fontSize: 14, fontWeight: "700", color: p.appliedText },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { fontSize: 11, color: p.appliedText },
    statusText: { fontSize: 11, fontWeight: "700" },
    actionsRow: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 10 },
    rateButton: {
      backgroundColor: p.card,
      paddingVertical: 6,
      paddingHorizontal: 16,
      borderRadius: 14,
    },
    rateButtonText: { color: p.text, fontSize: 12, fontWeight: "700" },
    detailsButton: {
      backgroundColor: p.buttonBg,
      paddingVertical: 6,
      paddingHorizontal: 16,
      borderRadius: 14,
    },
    detailsButtonText: { color: p.buttonText, fontSize: 12, fontWeight: "700" },
    // Website desktop layout (see useIsDesktop); never used on phones.
    cardDesktop: { padding: 16, borderRadius: 20, marginTop: 16 },
    rowDesktop: { gap: 18 },
    coverDesktop: { width: 112, height: 112, borderRadius: 16 },
    infoDesktop: { gap: 6 },
    titleDesktop: { fontSize: 18 },
    metaTextDesktop: { fontSize: 14 },
  });
}
