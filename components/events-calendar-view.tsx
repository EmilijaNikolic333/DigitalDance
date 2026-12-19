import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type DateData } from "react-native-calendars";

import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";

export interface CalendarEvent {
  id: string;
  title: string;
  event_date: string;
  cover_image_url: string | null;
}

/** Local-time YYYY-MM-DD key, matching how dates are shown elsewhere (device local time, not UTC). */
function toDateKey(iso: string) {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatEventTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Month calendar with the days that have events highlighted; picking a day lists its events below. */
export function EventsCalendar({ events, onSelect }: { events: CalendarEvent[]; onSelect: (id: string) => void }) {
  const { darkMode, palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = toDateKey(event.event_date);
      const list = map.get(key);
      if (list) list.push(event);
      else map.set(key, [event]);
    }
    return map;
  }, [events]);

  const markedDates = useMemo(() => {
    const eventDayStyle = { container: { backgroundColor: palette.accent, borderRadius: 16 }, text: { color: "#fff", fontWeight: "700" as const } };
    const selectedDayStyle = { container: { backgroundColor: palette.selectedBg, borderRadius: 16 }, text: { color: palette.selectedText, fontWeight: "700" as const } };

    const marks: Record<string, { customStyles: typeof eventDayStyle }> = {};
    for (const key of eventsByDate.keys()) {
      marks[key] = { customStyles: eventDayStyle };
    }
    if (selectedDate) {
      marks[selectedDate] = { customStyles: selectedDayStyle };
    }
    return marks;
  }, [eventsByDate, selectedDate, palette]);

  const selectedDateEvents = selectedDate ? eventsByDate.get(selectedDate) ?? [] : [];

  return (
    <View style={styles.calendarCard}>
      <Calendar
        markingType="custom"
        markedDates={markedDates}
        onDayPress={(day: DateData) => setSelectedDate((current) => (current === day.dateString ? null : day.dateString))}
        theme={{
          backgroundColor: palette.raisedCard,
          calendarBackground: palette.raisedCard,
          textSectionTitleColor: palette.raisedTextMuted,
          dayTextColor: palette.raisedText,
          todayTextColor: palette.raisedAccent,
          // Days of the neighbouring months: fainter than the rest, also in dark mode.
          ...(darkMode ? { textDisabledColor: "#9A86C8" } : null),
          monthTextColor: palette.raisedText,
          arrowColor: palette.raisedText,
          selectedDayBackgroundColor: palette.selectedBg,
          selectedDayTextColor: palette.selectedText,
          dotColor: palette.accent,
          textDayFontWeight: "600",
          textMonthFontWeight: "700",
        }}
        key={darkMode ? "dark" : "light"}
      />

      {selectedDate ? (
        selectedDateEvents.length === 0 ? (
          <Text style={styles.calendarEmptyText}>No auditions on this day.</Text>
        ) : (
          <View style={styles.calendarEventsList}>
            {selectedDateEvents.map((event) => (
              <Pressable key={event.id} style={styles.calendarEventRow} onPress={() => onSelect(event.id)}>
                <View style={styles.calendarEventCover}>
                  {event.cover_image_url ? (
                    <Image source={{ uri: event.cover_image_url }} style={styles.calendarEventCoverImage} contentFit="cover" />
                  ) : (
                    <Ionicons name="calendar" size={16} color="#fff" />
                  )}
                </View>
                <View style={styles.calendarEventInfo}>
                  <Text style={styles.calendarEventTitle} numberOfLines={1}>
                    {event.title}
                  </Text>
                  <Text style={styles.calendarEventTime}>{formatEventTime(event.event_date)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            ))}
          </View>
        )
      ) : null}
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    calendarCard: {
      width: "100%",
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: p.raisedCard,
      borderWidth: 3,
      borderColor: p.raisedCardBorder,
    },
    calendarEmptyText: { fontSize: 13, color: p.raisedTextMuted, textAlign: "center", paddingVertical: 16 },
    calendarEventsList: { padding: 12, paddingTop: 0, gap: 8 },
    calendarEventRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: p.gradient[0],
      borderRadius: 14,
      padding: 8,
    },
    calendarEventCover: {
      width: 36,
      height: 36,
      borderRadius: 9,
      backgroundColor: p.accent,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    calendarEventCoverImage: { width: "100%", height: "100%" },
    calendarEventInfo: { flex: 1, gap: 1 },
    calendarEventTitle: { fontSize: 13, fontWeight: "700", color: p.text },
    calendarEventTime: { fontSize: 11, color: p.textMuted },
  });
}
