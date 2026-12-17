/**
 * Web stand-in for react-native-maps (wired up in metro.config.js, web builds only).
 * The app's map screens don't render a native map on web, so these only need to keep
 * the imports and types working. The public web map uses Leaflet (components/explore-map.web.tsx).
 */
import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

export interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

type MapViewProps = ViewProps & {
  region?: Region;
  initialRegion?: Region;
  onPress?: (event: { nativeEvent: { coordinate: LatLng } }) => void;
  userInterfaceStyle?: "light" | "dark";
  customMapStyle?: unknown;
  children?: ReactNode;
};

export default function MapView({ style }: MapViewProps) {
  return <View style={style} />;
}

type MarkerProps = {
  coordinate: LatLng;
  anchor?: { x: number; y: number };
  onPress?: () => void;
  children?: ReactNode;
};

export function Marker(_props: MarkerProps) {
  return null;
}
