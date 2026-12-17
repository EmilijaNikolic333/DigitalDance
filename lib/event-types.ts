import type { EventType } from "@/lib/database.types";

/** Display names for event types (same wording as the app's event screens). */
export const EVENT_TYPE_LABEL: Record<EventType, string> = {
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
