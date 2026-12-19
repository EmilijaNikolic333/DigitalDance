import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewInstance,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { FollowBadge } from "@/components/follow-badge";
import { CharCounter } from "@/components/char-counter";
import { ExploreMap } from "@/components/explore-map";
import { PageTour } from "@/components/page-tour";
import { ShareToSheet } from "@/components/share-to-sheet";
import { useFollowContext } from "@/contexts/follow-context";
import { useRepostContext } from "@/contexts/repost-context";
import { useSavedContext } from "@/contexts/saved-context";
import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useTopOffset } from "@/hooks/use-top-offset";
import { APPLICATION_STATUS_ICON, APPLICATION_STATUS_LABEL, getApplicationStatusColor } from "@/lib/application-status";
import type { Applicant } from "@/lib/database.types";
import { isEventPast } from "@/lib/event-dates";
import { LIMITS } from "@/lib/field-limits";
import { goToUserProfile } from "@/lib/profile-navigation";
import { supabase } from "@/lib/supabase";
import type { Palette } from "@/lib/theme";
import { suggestApplicationMessage } from "@/services/application-assist";
import { applyToEvent, cancelApplication, getMyApplication } from "@/services/applications";
import { type EventWithOrganizer, getEventById } from "@/services/events";
import { isFollowing as fetchIsFollowing, toggleFollow } from "@/services/follows";
import { toggleRepostEvent } from "@/services/reposted-events";
import { toggleSaveEvent } from "@/services/saved-events";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

const EVENT_TYPE_LABEL: Record<string, string> = {
  audition: "Audition",
  festival: "Festival",
  workshop: "Workshop",
  concert: "Concert",
  music_video: "Music video",
  promotion: "Promotion",
  celebration: "Celebration",
  corporate_event: "Corporate event",
  other: "Other",
};

function formatEventDate(iso: string) {
  const date = new Date(iso);
  return (
    date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) +
    " at " +
    date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

export default function EventDetailScreen() {
  const { id, actorId, actorName, actorAvatar, actorIcon } = useLocalSearchParams<{
    id: string;
    actorId?: string;
    actorName?: string;
    actorAvatar?: string;
    actorIcon?: "heart" | "bookmark" | "repeat";
  }>();
  const [event, setEvent] = useState<EventWithOrganizer | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [myApplication, setMyApplication] = useState<Applicant | null>(null);
  const [serverFollowingOrganizer, setServerFollowingOrganizer] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const { isEventSaved, setEventSaved } = useSavedContext();
  const { isEventReposted, setEventReposted } = useRepostContext();
  const { isFollowingUser, setFollowingUser } = useFollowContext();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const topRef = useRef<ViewInstance>(null);
  const actionsRef = useRef<ViewInstance>(null);
  const signUpRef = useRef<ViewInstance>(null);
  const suggestRef = useRef<ViewInstance>(null);
  const messageRef = useRef<ViewInstance>(null);
  const sendRef = useRef<ViewInstance>(null);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  // Website, wide window: details on the left, date, map and sign-up on the right.
  const desktop = useIsDesktop();
  const topOffset = useTopOffset(true);
  const followingOrganizer = event?.organizer_id
    ? isFollowingUser(event.organizer_id, serverFollowingOrganizer)
    : false;

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);

  useEffect(() => {
    Promise.all([getEventById(id), getMyApplication(id), supabase.auth.getUser()]).then(
      ([eventData, applicationData, { data: userData }]) => {
        setEvent(eventData);
        setMyApplication(applicationData);
        setCurrentUserId(userData.user?.id ?? null);
        setLoading(false);

        if (eventData?.organizer_id && eventData.organizer_id !== userData.user?.id) {
          fetchIsFollowing(eventData.organizer_id).then(setServerFollowingOrganizer);
        }
      }
    );
  }, [id]);

  const handleToggleFollowOrganizer = async () => {
    if (!event?.organizer_id) return;
    const organizerId = event.organizer_id;

    const nextFollowing = !followingOrganizer;
    setFollowingUser(organizerId, nextFollowing);

    const { following: confirmedFollowing, error } = await toggleFollow(organizerId);
    if (error) {
      setFollowingUser(organizerId, !nextFollowing);
      return;
    }
    setFollowingUser(organizerId, confirmedFollowing);
  };

  const handleSuggestMessage = async () => {
    setApplyError(null);
    setSuggesting(true);
    const { message: suggested, error } = await suggestApplicationMessage(id);
    setSuggesting(false);

    if (error || !suggested) {
      setApplyError(error ?? "Couldn't generate a suggestion.");
      return;
    }
    setMessage(suggested.slice(0, LIMITS.applicationMessage));
  };

  const handleApply = async () => {
    setApplyError(null);
    setSubmitting(true);
    const { error } = await applyToEvent(id, message, event?.organizer_id);
    setSubmitting(false);

    if (error) {
      setApplyError(error.message);
      return;
    }

    setShowApplyModal(false);
    setMessage("");
    const updated = await getMyApplication(id);
    setMyApplication(updated);
    Alert.alert("Successfully signed up", "The organizer will review your application.");
  };

  const handleCancelApplication = () => {
    if (!myApplication) return;

    Alert.alert("Cancel application", "Are you sure you want to cancel your application?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, cancel",
        style: "destructive",
        onPress: async () => {
          const { error } = await cancelApplication(myApplication.id);
          if (error) {
            Alert.alert("Couldn't cancel", error.message);
            return;
          }

          setMyApplication(null);
          Alert.alert("Successfully canceled your application");
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={palette.text} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFoundText}>Event not found.</Text>
      </View>
    );
  }

  const saved = isEventSaved(event.id, event.isSaved);
  const reposted = isEventReposted(event.id, event.isReposted);
  const isOwnEvent = event.organizer_id === currentUserId;
  const eventEnded = isEventPast(event.event_date);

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

  // Pieces of the page, arranged in one column on phones and in two on the website desktop layout.
  const titleBlock = (
    <>
      <Text style={styles.title}>{event.title}</Text>

      {event.organizer ? (
        <Pressable
          style={styles.organizerRow}
          onPress={() => router.push({ pathname: "/user/[id]", params: { id: event.organizer!.id } })}
          hitSlop={8}
        >
          <View style={styles.organizerAvatarWrap}>
            <Avatar url={event.organizer.avatar_url} size={28} />
            {event.organizer_id !== currentUserId && !followingOrganizer ? (
              <FollowBadge onPress={handleToggleFollowOrganizer} size={14} />
            ) : null}
          </View>
          <Text style={styles.organizerText}>
            {event.organizer.organization_name || event.organizer.full_name || "Organizer"}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
  const descriptionBlock = (
    <>
      <Text style={styles.description}>{event.description}</Text>
    </>
  );
  const metaBlock = (
    <>
      <View style={styles.metaRow}>
        <Ionicons name="calendar-outline" size={16} color={palette.accent} />
        <Text style={styles.metaText}>{formatEventDate(event.event_date)}</Text>
      </View>
      {event.city ? (
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={16} color={palette.accent} />
          <Text style={styles.metaText}>{event.city}</Text>
        </View>
      ) : null}
    </>
  );
  const detailsBlock = (
    <>
      <Text style={styles.sectionHeading}>More details</Text>
      <View style={styles.detailsCard}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Type</Text>
          <Text style={styles.detailValue}>{EVENT_TYPE_LABEL[event.event_type] ?? event.event_type}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Price</Text>
          <Text style={styles.detailValue}>
            {event.price === null ? "/" : event.price === 0 ? "Free" : `${event.price} din`}
          </Text>
        </View>
        {event.requirements ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Requirements</Text>
            <Text style={[styles.detailValue, styles.detailValueMultiline]}>{event.requirements}</Text>
          </View>
        ) : null}
      </View>
    </>
  );
  const actionsBlock = (
    <>
      {eventEnded ? (
        <View style={styles.appliedBadge}>
          <Ionicons name="time-outline" size={18} color={palette.text} />
          <Text style={styles.appliedText}>Event has ended</Text>
        </View>
      ) : null}

      {event.organizer_id !== currentUserId ? (
        myApplication ? (
          <>
            <View style={styles.appliedBadge}>
              <Ionicons
                name={APPLICATION_STATUS_ICON[myApplication.status]}
                size={18}
                color={getApplicationStatusColor(myApplication.status, palette)}
              />
              <Text style={[styles.appliedText, { color: getApplicationStatusColor(myApplication.status, palette) }]}>
                {APPLICATION_STATUS_LABEL[myApplication.status]}
              </Text>
            </View>

            {myApplication.status === "rejected" || eventEnded ? null : (
              <Pressable style={styles.cancelButton} onPress={handleCancelApplication}>
                <Text style={styles.cancelButtonText}>Cancel application</Text>
              </Pressable>
            )}
          </>
        ) : eventEnded ? null : (
          <Pressable ref={signUpRef} style={styles.signUpButton} onPress={() => setShowApplyModal(true)}>
            <Text style={styles.signUpButtonText}>Sign up for the event</Text>
          </Pressable>
        )
      ) : null}
    </>
  );

  return (
    <View style={styles.background}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.container, desktop ? styles.desktopPage : WEB_PAGE_CONTENT]}
      >
        <View ref={topRef} style={styles.top} collapsable={false} />
        <View style={[styles.cover, desktop && styles.desktopCover]}>
          {event.cover_image_url ? (
            <Image source={{ uri: event.cover_image_url }} style={styles.coverImage} contentFit="cover" />
          ) : (
            <Ionicons name="calendar" size={48} color="#fff" />
          )}
          <Pressable onPress={() => router.back()} style={[styles.closeButton, { top: topOffset }]} hitSlop={12}>
            <Ionicons name="close" size={22} color={palette.text} />
          </Pressable>
          <View ref={actionsRef} style={[styles.actionRow, { top: topOffset }]} collapsable={false}>
            {!isOwnEvent ? (
              <>
                <Pressable onPress={handleToggleSave} style={styles.coverActionButton} hitSlop={12}>
                  <Ionicons
                    name={saved ? "bookmark" : "bookmark-outline"}
                    size={20}
                    color={saved ? palette.accent : palette.text}
                  />
                </Pressable>
                <Pressable onPress={handleToggleRepost} style={styles.coverActionButton} hitSlop={12}>
                  <Ionicons name="repeat" size={20} color={reposted ? palette.accent : palette.text} />
                </Pressable>
              </>
            ) : null}
            <Pressable onPress={() => setShowShare(true)} style={styles.coverActionButton} hitSlop={12}>
              <Ionicons name="paper-plane-outline" size={20} color={palette.text} />
            </Pressable>
          </View>
          {actorId ? (
            <Pressable style={[styles.actorPill, { top: topOffset }]} onPress={() => goToUserProfile(actorId, currentUserId)}>
              <Ionicons name={actorIcon ?? "bookmark"} size={16} color={palette.accent} />
              <Avatar url={actorAvatar} size={26} />
              <Text style={styles.actorName} numberOfLines={1}>
                {actorName || "Unknown"}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {desktop ? (
          <View style={styles.desktopContent}>
            {titleBlock}
            {descriptionBlock}
            {metaBlock}
            {event.location_lat !== null && event.location_lng !== null ? (
              <View style={styles.desktopMap}>
                <ExploreMap
                  events={[{ id: event.id, title: event.title, latitude: event.location_lat, longitude: event.location_lng }]}
                  height={260}
                />
              </View>
            ) : null}
            {detailsBlock}
            <View style={styles.desktopActions}>{actionsBlock}</View>
          </View>
        ) : (
          <View style={styles.content}>
            {titleBlock}
            {descriptionBlock}
            {metaBlock}
            {detailsBlock}
            {actionsBlock}
          </View>
        )}
      </ScrollView>

      <Modal visible={showApplyModal} transparent animationType="fade" onRequestClose={() => setShowApplyModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Pressable onPress={() => setShowApplyModal(false)} style={styles.modalCloseButton} hitSlop={12}>
              <Ionicons name="close" size={22} color={palette.text} />
            </Pressable>

            <Text style={styles.modalTitle}>Sign up for this event</Text>
            <Text style={styles.modalSubtitle}>Add a message for the organizer (optional).</Text>

            <Pressable ref={suggestRef} style={styles.suggestButton} onPress={handleSuggestMessage} disabled={suggesting}>
              {suggesting ? (
                <ActivityIndicator size="small" color={palette.accent} />
              ) : (
                <>
                  <Ionicons name="sparkles" size={14} color={palette.accent} />
                  <Text style={styles.suggestButtonText}>Suggest message</Text>
                </>
              )}
            </Pressable>

            <View ref={messageRef} collapsable={false}>
            <TextInput
              style={styles.modalInput}
              value={message}
              onChangeText={setMessage}
              placeholder="Tell the organizer about yourself..."
              placeholderTextColor={palette.textMuted}
              multiline
              maxLength={LIMITS.applicationMessage}
            />
            </View>
            <CharCounter value={message} max={LIMITS.applicationMessage} />

            {applyError ? <Text style={styles.error}>{applyError}</Text> : null}

            <Pressable ref={sendRef} style={styles.signUpButton} onPress={handleApply} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.signUpButtonText}>Sign up</Text>}
            </Pressable>
          </View>
          <PageTour
            id="apply"
            ready={showApplyModal}
            hasNavigation={false}
            steps={[
              {
                target: messageRef,
                title: "Introduce yourself",
                text: "Write a few words for the organizer: your experience, styles and why you would like to join. You can also leave it empty.",
              },
              {
                target: suggestRef,
                title: "Not sure what to write?",
                text: "Tap Suggest message and we will write one from your profile and the event. You can change it before sending.",
              },
              {
                target: sendRef,
                title: "Send your application",
                text: "The organizer sees your profile and message. You will get a notification with the answer, and it will also be in your Profile, under Applications.",
              },
            ]}
          />
        </View>
      </Modal>

      <PageTour
        id="event"
        ready={!showShare && !showApplyModal}
        hasNavigation={Platform.OS === "web"}
        scroll={{ view: scrollRef, top: topRef }}
        steps={[
          {
            target: actionsRef,
            title: isOwnEvent ? "Spread the word" : "Keep it for later",
            text: isOwnEvent ? "Send your event to a friend." : "Save the event, repost it or send it to a friend.",
          },
          {
            target: signUpRef,
            title: "Sign up here",
            text: "Tap here to apply. You can add a message for the organizer, and the answer will be in your Profile, under Applications.",
          },
        ]}
      />

      <ShareToSheet eventId={id} visible={showShare} onClose={() => setShowShare(false)} />
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    background: { flex: 1, backgroundColor: p.gradient[0] },
    centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: p.gradient[0] },
    notFoundText: { fontSize: 15, color: p.text },
    container: { paddingBottom: 40 },
    top: { position: "absolute", top: 0, left: 0, width: 1, height: 1 },
    cover: {
      width: "100%",
      height: 240,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    coverImage: { width: "100%", height: "100%" },
    actionRow: {
      position: "absolute",
      top: 50,
      left: 60,
      flexDirection: "row",
      gap: 8,
    },
    coverActionButton: {
      backgroundColor: p.card,
      borderRadius: 16,
      padding: 6,
    },
    closeButton: {
      position: "absolute",
      top: 50,
      left: 16,
      backgroundColor: p.card,
      borderRadius: 16,
      padding: 6,
    },
    actorPill: {
      position: "absolute",
      top: 50,
      right: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "rgba(9, 58, 125, 0.7)",
      borderRadius: 20,
      paddingVertical: 6,
      paddingHorizontal: 10,
      maxWidth: 200,
    },
    actorName: { color: "#fff", fontWeight: "700", fontSize: 13, flexShrink: 1 },
    content: { padding: 24 },
    // Website desktop layout (see useIsDesktop); never used on phones.
    desktopPage: { width: "100%", maxWidth: 900, alignSelf: "center", paddingHorizontal: 24, paddingTop: 24 },
    desktopCover: { height: 340, borderRadius: 24, overflow: "hidden" },
    desktopContent: { paddingTop: 24, paddingHorizontal: 8 },
    desktopMap: { marginTop: 16, borderRadius: 16, overflow: "hidden" },
    // Buttons and status badges: one comfortable width, centred (not shrunk to their text).
    desktopActions: { width: "100%", maxWidth: 420, alignSelf: "center", marginTop: 8 },
    title: { fontSize: 22, fontWeight: "700", color: p.text, marginBottom: 8 },
    organizerRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 },
    organizerAvatarWrap: { width: 28, height: 28 },
    organizerText: { fontSize: 13, fontWeight: "700", color: p.text },
    description: { fontSize: 14, color: p.text, lineHeight: 21, marginBottom: 16 },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    metaText: { fontSize: 14, color: p.text, fontWeight: "700" },
    sectionHeading: { fontSize: 15, fontWeight: "700", color: p.text, marginTop: 16, marginBottom: 10 },
    detailsCard: { backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder, borderRadius: 16, padding: 16, gap: 12 },
    detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
    detailLabel: { fontSize: 13, color: p.raisedTextMuted, fontWeight: "700" },
    detailValue: { fontSize: 13, color: p.raisedText, fontWeight: "700", flexShrink: 1, textAlign: "right" },
    detailValueMultiline: { textAlign: "left", flex: 1 },
    signUpButton: {
      marginTop: 24,
      backgroundColor: p.accent,
      paddingVertical: 15,
      borderRadius: 28,
      alignItems: "center",
    },
    signUpButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
    appliedBadge: {
      marginTop: 24,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      paddingVertical: 14,
      borderRadius: 28,
    },
    appliedText: { color: p.raisedText, fontWeight: "700", fontSize: 15 },
    cancelButton: {
      marginTop: 12,
      paddingVertical: 12,
      alignItems: "center",
    },
    cancelButtonText: { color: "#D0342C", fontWeight: "700", fontSize: 14 },
    error: { color: "#D0342C", fontSize: 13, marginBottom: 12, textAlign: "center" },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(9, 58, 125, 0.4)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    modalCard: {
      width: "100%",
      // Website: a compact dialog instead of one stretched across the window.
      maxWidth: Platform.OS === "web" ? 460 : undefined,
      backgroundColor: p.card,
      borderRadius: 20,
      padding: 24,
    },
    modalCloseButton: { position: "absolute", top: 14, left: 14, zIndex: 1 },
    modalTitle: { fontSize: 18, fontWeight: "700", color: p.text, textAlign: "center", marginBottom: 6 },
    modalSubtitle: { fontSize: 12, color: p.textMuted, textAlign: "center", marginBottom: 16 },
    suggestButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      alignSelf: "center",
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 16,
      marginBottom: 12,
      minHeight: 32,
    },
    suggestButtonText: { fontSize: 12, fontWeight: "700", color: p.raisedAccent },
    modalInput: {
      width: "100%",
      minHeight: 90,
      backgroundColor: p.gradient[0],
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 14,
      color: p.text,
      textAlignVertical: "top",
      marginBottom: 16,
    },
  });
}
