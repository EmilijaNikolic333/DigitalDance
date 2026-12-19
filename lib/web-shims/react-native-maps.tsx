/**
 * Web stand-in for react-native-maps (wired up in metro.config.js, web builds only). The map
 * itself (Leaflet, see react-native-maps-leaflet.tsx) is loaded only when a page shows one, so
 * it isn't part of what every visitor downloads when the site opens.
 */
import { lazy, Suspense } from "react";
import { View } from "react-native";

import type { MapViewProps, MarkerProps } from "./react-native-maps-leaflet";

export type { LatLng, Region } from "./react-native-maps-leaflet";

const load = () => import("../leaflet-views");
const LazyMapView = lazy(() => load().then((m) => ({ default: m.MapView })));
const LazyMarker = lazy(() => load().then((m) => ({ default: m.Marker })));

export default function MapView(props: MapViewProps) {
  return (
    <Suspense fallback={<View style={props.style} />}>
      <LazyMapView {...props} />
    </Suspense>
  );
}

export function Marker(props: MarkerProps) {
  return (
    <Suspense fallback={null}>
      <LazyMarker {...props} />
    </Suspense>
  );
}
