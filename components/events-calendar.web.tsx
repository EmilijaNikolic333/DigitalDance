import { type ComponentProps, lazy, Suspense } from "react";
import { View } from "react-native";

import type { EventsCalendar as CalendarView } from "./events-calendar-view";

export type { CalendarEvent } from "./events-calendar-view";

/** The calendar and its date libraries are loaded only when a page shows it, not when the site opens. */
const LazyCalendar = lazy(() => import("./events-calendar-view").then((m) => ({ default: m.EventsCalendar })));

export function EventsCalendar(props: ComponentProps<typeof CalendarView>) {
  return (
    <Suspense fallback={<View style={{ minHeight: 360 }} />}>
      <LazyCalendar {...props} />
    </Suspense>
  );
}
