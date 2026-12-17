/**
 * Start of today (local time) as an ISO string. Public event lists show events from
 * this point on, so an event stays listed for the rest of its day and drops off the next day.
 */
export function startOfTodayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** True once the event's day is over - the same cut-off the public event lists use. */
export function isEventPast(eventDate: string): boolean {
  return new Date(eventDate).getTime() < new Date(startOfTodayIso()).getTime();
}
