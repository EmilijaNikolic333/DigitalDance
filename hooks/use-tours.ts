import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { supabase } from "@/lib/supabase";

export type TourId = "welcome" | "spotlight" | "events" | "event" | "apply" | "search" | "inbox" | "profile";

const ALL_TOURS: TourId[] = ["welcome", "spotlight", "events", "event", "apply", "search", "inbox", "profile"];

/** Accounts made before the tips existed don't get them on their own, only from the profile menu. */
const TOURS_SINCE = new Date("2026-12-17T00:00:00Z").getTime();

interface ToursState {
  userId: string;
  enabled: boolean;
  seen: TourId[];
}

/**
 * Which tips the logged-in person has already seen. Kept in their account (auth metadata, as
 * `tours_seen` / `tours_on`), so they don't come back on another phone or in the browser.
 */
let state: ToursState | null = null;
const listeners = new Set<() => void>();
let started = false;

function setState(next: ToursState | null) {
  state = next;
  listeners.forEach((listener) => listener());
}

function readSession(session: Session | null) {
  const user = session?.user;
  if (!user) {
    if (state) setState(null);
    return;
  }
  // Already known: what happened on this device is newer than what the session carries.
  if (state?.userId === user.id) return;

  const meta = user.user_metadata ?? {};
  setState({
    userId: user.id,
    enabled: meta.tours_on === true || new Date(user.created_at).getTime() >= TOURS_SINCE,
    seen: Array.isArray(meta.tours_seen) ? meta.tours_seen : [],
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    // Also reports the current session right away.
    supabase.auth.onAuthStateChange((_event, session) => readSession(session));
  }
  return () => {
    listeners.delete(listener);
  };
}

async function save(data: { tours_seen: TourId[]; tours_on?: boolean }) {
  const { error } = await supabase.auth.updateUser({ data });
  // Best-effort: at worst the same tips show up once more next time.
  if (error) console.warn("saving tours failed:", error.message);
}

function markSeen(ids: TourId[]) {
  if (!state) return;
  const seen = [...new Set([...state.seen, ...ids])];
  if (seen.length === state.seen.length) return;
  setState({ ...state, seen });
  save({ tours_seen: seen });
}

/** No more tips on any page. */
function skipAll() {
  markSeen(ALL_TOURS);
}

/** Shows all the tips again, each on its page. Works for older accounts too. */
export function restartTours() {
  if (!state) return;
  setState({ ...state, enabled: true, seen: [] });
  save({ tours_seen: [], tours_on: true });
}

const getState = () => state;

export function useTours() {
  const current = useSyncExternalStore(subscribe, getState, getState);
  return {
    isPending: (id: TourId) => !!current?.enabled && !current.seen.includes(id),
    markSeen,
    skipAll,
  };
}
