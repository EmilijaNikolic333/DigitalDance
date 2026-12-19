import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { useTheme } from "@/contexts/theme-context";
import type { ApplicantStatus } from "@/lib/database.types";
import type { Palette } from "@/lib/theme";
import {
  type ApplicantWithDancer,
  getApplicationsForEvent,
  updateApplicationStatus,
} from "@/services/applications";
import { getEventById } from "@/services/events";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";

const STATUS_LABEL: Record<ApplicantStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
};

export default function EventApplicationsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [eventTitle, setEventTitle] = useState("");
  const [applications, setApplications] = useState<ApplicantWithDancer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      Promise.all([getEventById(id), getApplicationsForEvent(id)]).then(([event, result]) => {
        if (isActive) {
          setEventTitle(event?.title ?? "");
          setApplications(result.applications);
          setLoadError(result.error ?? null);
          setLoading(false);
        }
      });
      return () => {
        isActive = false;
      };
    }, [id])
  );

  const handleUpdateStatus = (applicationId: string, status: ApplicantStatus) => {
    const verb = status === "accepted" ? "accept" : "reject";
    Alert.alert(
      status === "accepted" ? "Accept applicant" : "Reject applicant",
      `Are you sure you want to ${verb} this application?`,
      [
        { text: "No", style: "cancel" },
        { text: "Yes", onPress: () => applyStatusUpdate(applicationId, status) },
      ]
    );
  };

  const applyStatusUpdate = async (applicationId: string, status: ApplicantStatus) => {
    setUpdatingId(applicationId);
    const { error } = await updateApplicationStatus(applicationId, status);
    setUpdatingId(null);

    if (!error) {
      setApplications((current) => current.map((a) => (a.id === applicationId ? { ...a, status } : a)));
    }
  };

  return (
    <LinearGradient colors={palette.gradient} style={styles.background}>
      <ScrollView contentContainerStyle={[styles.container, WEB_PAGE_CONTENT]}>
        <Pressable onPress={() => router.back()} style={styles.closeButton} hitSlop={12}>
          <Ionicons name="close" size={26} color={palette.text} />
        </Pressable>

        <Text style={styles.title}>Applications</Text>
        {eventTitle ? <Text style={styles.subtitle}>{eventTitle}</Text> : null}

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}

        {loading ? (
          <ActivityIndicator size="large" color={palette.text} style={{ marginTop: 40 }} />
        ) : applications.length === 0 ? (
          <Text style={styles.emptyText}>No applications yet.</Text>
        ) : (
          <View style={styles.list}>
            {applications.map((application) => (
              <View key={application.id} style={styles.card}>
                <Pressable
                  style={styles.cardTop}
                  onPress={() => router.push({ pathname: "/user/[id]", params: { id: application.dancer_id } })}
                  hitSlop={4}
                >
                  <Avatar url={application.dancer?.avatar_url} size={44} />
                  <View style={styles.cardInfo}>
                    <Text style={styles.name} numberOfLines={1}>
                      {application.dancer?.full_name || "Dancer"}
                    </Text>
                    <Text
                      style={[
                        styles.statusText,
                        application.status === "accepted" && styles.statusAccepted,
                        application.status === "rejected" && styles.statusRejected,
                      ]}
                    >
                      {STATUS_LABEL[application.status]}
                    </Text>
                  </View>
                </Pressable>

                {application.message ? <Text style={styles.message}>{application.message}</Text> : null}

                <View style={styles.actionsRow}>
                  <Pressable
                    style={[styles.actionButton, application.status === "accepted" && styles.actionButtonAccept]}
                    onPress={() => handleUpdateStatus(application.id, "accepted")}
                    disabled={updatingId === application.id}
                  >
                    <Text
                      style={[styles.actionButtonText, application.status === "accepted" && styles.actionButtonTextActive]}
                    >
                      Accept
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.actionButton, application.status === "rejected" && styles.actionButtonReject]}
                    onPress={() => handleUpdateStatus(application.id, "rejected")}
                    disabled={updatingId === application.id}
                  >
                    <Text
                      style={[styles.actionButtonText, application.status === "rejected" && styles.actionButtonTextActive]}
                    >
                      Reject
                    </Text>
                  </Pressable>
                </View>
              </View>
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
    closeButton: { position: "absolute", top: 16, left: 16 },
    title: { fontSize: 22, fontWeight: "700", color: p.text },
    subtitle: { fontSize: 13, color: p.textMuted, marginTop: 4, marginBottom: 8, textAlign: "center" },
    emptyText: { fontSize: 14, color: p.text, textAlign: "center", marginTop: 40 },
    errorText: { fontSize: 12, color: "#D0342C", textAlign: "center", marginTop: 12, paddingHorizontal: 16 },
    list: { width: "100%", marginTop: 16 },
    card: {
      width: "100%",
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 16,
      padding: 14,
      marginBottom: 14,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    cardInfo: { flex: 1 },
    name: { fontSize: 15, fontWeight: "700", color: p.raisedText },
    statusText: { fontSize: 12, fontWeight: "700", color: p.raisedAccent, marginTop: 2 },
    statusAccepted: { color: "#2E9E5B" },
    statusRejected: { color: "#D0342C" },
    message: { fontSize: 13, color: p.raisedText, lineHeight: 19, marginTop: 10 },
    actionsRow: { flexDirection: "row", gap: 10, marginTop: 12 },
    actionButton: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: p.gradient[0],
    },
    actionButtonAccept: { backgroundColor: "#2E9E5B" },
    actionButtonReject: { backgroundColor: "#D0342C" },
    actionButtonText: { fontSize: 13, fontWeight: "700", color: p.raisedText },
    actionButtonTextActive: { color: "#fff" },
  });
}
