import { lazy, Suspense } from "react";
import { View } from "react-native";

import type { ExploreMapEvent, ExploreMapProps } from "./explore-map";

export type { ExploreMapEvent, ExploreMapProps };

/** The map (Leaflet) is loaded only when a page shows it, not when the site opens. */
const LeafletMap = lazy(() => import("@/lib/leaflet-views").then((m) => ({ default: m.ExploreMap })));

export function ExploreMap(props: ExploreMapProps) {
  return (
    <Suspense fallback={<View style={{ height: props.height }} />}>
      <LeafletMap {...props} />
    </Suspense>
  );
}
