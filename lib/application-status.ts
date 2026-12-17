import type { Ionicons } from "@expo/vector-icons";

import type { ApplicantStatus } from "@/lib/database.types";
import type { Palette } from "@/lib/theme";

export const APPLICATION_STATUS_LABEL: Record<ApplicantStatus, string> = {
  pending: "Application pending",
  accepted: "Application accepted",
  rejected: "Application rejected",
};

export const APPLICATION_STATUS_ICON: Record<ApplicantStatus, keyof typeof Ionicons.glyphMap> = {
  pending: "time-outline",
  accepted: "checkmark-circle",
  rejected: "close-circle",
};

export function getApplicationStatusColor(status: ApplicantStatus, palette: Palette): string {
  if (status === "accepted") return palette.statusAccepted;
  if (status === "rejected") return palette.statusRejected;
  return palette.appliedText;
}
