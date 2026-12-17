import type { Event, Profile } from "@/lib/database.types";
import { startOfTodayIso } from "@/lib/event-dates";
import { supabase } from "@/lib/supabase";

/** Organizer fields that are safe to show to anyone (never the email). */
export type PublicOrganizer = Pick<Profile, "id" | "full_name" | "organization_name" | "avatar_url">;

export type PublicEvent = Event & { organizer: PublicOrganizer | null };

export type DateRange = "any" | "week" | "month" | "three_months";

export interface PublicEventFilters {
  danceStyle?: string | null;
  city?: string | null;
  dateRange?: DateRange;
}

const RANGE_DAYS: Record<Exclude<DateRange, "any">, number> = {
  week: 7,
  month: 30,
  three_months: 90,
};

async function attachOrganizers(events: Event[]): Promise<PublicEvent[]> {
  const organizerIds = [...new Set(events.map((e) => e.organizer_id))];
  if (organizerIds.length === 0) return [];

  const { data: organizers } = await supabase
    .from("profiles")
    .select("id, full_name, organization_name, avatar_url")
    .in("id", organizerIds);
  const byId = new Map((organizers ?? []).map((o) => [o.id, o as PublicOrganizer]));
  return events.map((e) => ({ ...e, organizer: byId.get(e.organizer_id) ?? null }));
}

/**
 * Active, upcoming events for the public website (no login needed), soonest first.
 * Same visibility rules as the app's Events tab: active, not hidden, from today on.
 */
export async function getPublicEvents(
  filters: PublicEventFilters = {}
): Promise<{ data: PublicEvent[]; error?: string }> {
  try {
    let query = supabase
      .from("events")
      .select("*")
      .eq("status", "active")
      .eq("is_hidden", false)
      .gte("event_date", startOfTodayIso())
      .order("event_date", { ascending: true });

    if (filters.danceStyle) query = query.contains("dance_styles", [filters.danceStyle]);

    const city = filters.city?.trim().replace(/[,()%]/g, "");
    if (city) query = query.ilike("city", `%${city}%`);

    if (filters.dateRange && filters.dateRange !== "any") {
      const until = new Date();
      until.setHours(23, 59, 59, 999);
      until.setDate(until.getDate() + RANGE_DAYS[filters.dateRange]);
      query = query.lte("event_date", until.toISOString());
    }

    const { data, error } = await query;
    if (error) return { data: [], error: error.message };
    return { data: await attachOrganizers((data as Event[]) ?? []) };
  } catch (err) {
    return { data: [], error: err instanceof Error ? err.message : "Network error" };
  }
}

/** One event for the public detail page, or null if it doesn't exist or is hidden. */
export async function getPublicEventById(id: string): Promise<PublicEvent | null> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .eq("is_hidden", false)
    .maybeSingle();
  if (error || !data) return null;
  const [event] = await attachOrganizers([data as Event]);
  return event ?? null;
}
