import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ShareToSheet } from "@/components/share-to-sheet";
import { useRepostContext } from "@/contexts/repost-context";
import { useSavedContext } from "@/contexts/saved-context";
import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import type { Event } from "@/lib/database.types";
import type { Palette } from "@/lib/theme";
import { toggleRepostEvent } from "@/services/reposted-events";
import { toggleSaveEvent } from "@/services/saved-events";

function formatEventDate(iso: string) {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " +
    date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

interface ProfileEventCardProps {
  event: Event;
  /** Whole-card tap - for viewing someone else's event (and applying from there). */
  onPress?: () => void;
  /** Owner-only actions. Omit both to show a plain, read-only card. */
  onEditPress?: () => void;
  onApplicationsPress?: () => void;
  /** Highlights the card - the current user has already applied to this event. */
  isApplied?: boolean;
  /** Shows a bookmark toggle - for events you don't organize. */
  showSaveButton?: boolean;
  isSaved?: boolean;
  /** Shows a repost toggle, below the save button - for events you don't organize. */
  showRepostButton?: boolean;
  isReposted?: boolean;
  /** Shown to the left of "View applications"/"View details". */
  rateButton?: { label: string; onPress: () => void };
}

export function ProfileEventCard({
  event,
  onPress,
  onEditPress,
  onApplicationsPress,
  isApplied,
  showSaveButton,
  isSaved,
  showRepostButton,
  isReposted,
  rateButton,
}: ProfileEventCardProps) {
  const CardWrapper = onPress ? Pressable : View;
  const showViewDetails = onPress && !onEditPress && !onApplicationsPress;
  const { isEventReposted, setEventReposted } = useRepostContext();
  const reposted = isEventReposted(event.id, isReposted ?? false);
  const { isEventSaved, setEventSaved } = useSavedContext();
  const saved = isEventSaved(event.id, isSaved ?? false);
  const [showShare, setShowShare] = useState(false);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const metaColor = isApplied ? palette.appliedText : palette.raisedTextMuted;
  const desktop = useIsDesktop();

  const handleToggleSave = async () => {
    const nextSaved = !saved;
    setEventSaved(event.id, nextSaved);

    const { saved: confirmedSaved, error } = await toggleSaveEvent(event.id, event.organizer_id);
    if (error) {
      setEventSaved(event.id, !nextSaved);
      return;
    }
    setEventSaved(event.id, confirmedSaved);
  };

  const handleToggleRepost = async () => {
    const nextReposted = !reposted;
    setEventReposted(event.id, nextReposted);

    const { reposted: confirmedReposted, error } = await toggleRepostEvent(event.id, event.organizer_id);
    if (error) {
      setEventReposted(event.id, !nextReposted);
      return;
    }
    setEventReposted(event.id, confirmedReposted);
  };

  return (
    <CardWrapper style={[styles.card, desktop && styles.cardDesktop, isApplied && styles.cardApplied]} onPress={onPress}>
      <View style={[styles.row, desktop && styles.rowDesktop]}>
        <View style={[styles.cover, desktop && styles.coverDesktop]}>
          {event.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.coverImage} contentFit="cover" />
          ) : (
            <Ionicons name="calendar" size={22} color="#fff" />
          )}
        </View>
        <View style={[styles.info, desktop && styles.infoDesktop]}>
          <Text style={[styles.title, desktop && styles.titleDesktop, isApplied && styles.textApplied]} numberOfLines={1}>
            {event.title}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={desktop ? 15 : 12} color={metaColor} />
            <Text style={[styles.metaText, desktop && styles.metaTextDesktop, isApplied && styles.textApplied]}>{formatEventDate(event.event_date)}</Text>
          </View>
          {event.city ? (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={desktop ? 15 : 12} color={metaColor} />
              <Text style={[styles.metaText, desktop && styles.metaTextDesktop, isApplied && styles.textApplied]}>{event.city}</Text>
            </View>
          ) : null}
          {event.price !== null ? (
            <Text style={[styles.price, desktop && styles.metaTextDesktop, isApplied && styles.textApplied]}>{event.price === 0 ? "Free" : `${event.price} din`}</Text>
          ) : null}
        </View>

        <View style={styles.actionColumn}>
          {onEditPress ? (
            <Pressable style={styles.editButton} onPress={onEditPress} hitSlop={8}>
              <Ionicons name="pencil" size={16} color={palette.text} />
            </Pressable>
          ) : showSaveButton ? (
            <>
              <Pressable style={styles.editButton} onPress={handleToggleSave} hitSlop={8}>
                <Ionicons
                  name={saved ? "bookmark" : "bookmark-outline"}
                  size={16}
                  color={saved ? palette.accent : palette.text}
                />
              </Pressable>
              {showRepostButton ? (
                <Pressable style={styles.editButton} onPress={handleToggleRepost} hitSlop={8}>
                  <Ionicons name="repeat" size={16} color={reposted ? palette.accent : palette.text} />
                </Pressable>
              ) : null}
            </>
          ) : null}
          <Pressable style={styles.editButton} onPress={() => setShowShare(true)} hitSlop={8}>
            <Ionicons name="paper-plane-outline" size={16} color={palette.text} />
          </Pressable>
        </View>
      </View>

      {onApplicationsPress || showViewDetails || rateButton ? (
        <View style={styles.bottomActionsRow}>
          {rateButton ? (
            <Pressable style={styles.rateButton} onPress={rateButton.onPress}>
              <Text style={styles.rateButtonText}>{rateButton.label}</Text>
            </Pressable>
          ) : null}
          {onApplicationsPress ? (
            <Pressable style={styles.applicationsButton} onPress={onApplicationsPress}>
              <Text style={styles.applicationsButtonText}>View applications</Text>
            </Pressable>
          ) : null}
          {showViewDetails ? (
            <Pressable style={styles.applicationsButton} onPress={onPress}>
              <Text style={styles.applicationsButtonText}>View details</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <ShareToSheet eventId={event.id} visible={showShare} onClose={() => setShowShare(false)} />
    </CardWrapper>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    card: {
      width: "100%",
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 16,
      padding: 10,
      marginTop: 14,
    },
    cardApplied: { backgroundColor: p.appliedBg, borderColor: p.appliedBorder },
    textApplied: { color: p.appliedText },
    row: {
      flexDirection: "row",
      gap: 12,
    },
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
    title: { fontSize: 14, fontWeight: "700", color: p.raisedText },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { fontSize: 11, color: p.raisedTextMuted },
    price: { fontSize: 12, fontWeight: "700", color: p.raisedText, marginTop: 2 },
    editButton: {
      alignSelf: "flex-start",
      padding: 6,
      backgroundColor: p.gradient[0],
      borderRadius: 14,
    },
    actionColumn: { gap: 8 },
    bottomActionsRow: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 10 },
    rateButton: {
      backgroundColor: p.gradient[0],
      paddingVertical: 6,
      paddingHorizontal: 16,
      borderRadius: 14,
    },
    rateButtonText: { color: p.text, fontSize: 12, fontWeight: "700" },
    applicationsButton: {
      backgroundColor: p.buttonBg,
      paddingVertical: 6,
      paddingHorizontal: 16,
      borderRadius: 14,
    },
    applicationsButtonText: { color: p.buttonText, fontSize: 12, fontWeight: "700" },
    // Website desktop layout (see useIsDesktop); never used on phones.
    cardDesktop: { padding: 16, borderRadius: 20, marginTop: 16 },
    rowDesktop: { gap: 18 },
    coverDesktop: { width: 112, height: 112, borderRadius: 16 },
    infoDesktop: { gap: 6 },
    titleDesktop: { fontSize: 18 },
    metaTextDesktop: { fontSize: 14 },
  });
}
