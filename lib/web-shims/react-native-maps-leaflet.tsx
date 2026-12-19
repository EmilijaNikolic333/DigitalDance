/**
 * Web stand-in for react-native-maps (wired up in metro.config.js, web builds only), built on
 * Leaflet + OpenStreetMap. It covers what the app uses: a controlled `region`, `onPress` with
 * the tapped coordinate, and `<Marker coordinate onPress>`. Custom marker children (the app's
 * pin views) are drawn as a standard pin on web; `userInterfaceStyle` "dark" darkens the map. iOS/Android use the real react-native-maps.
 */
import "leaflet/dist/leaflet.css";
import "../leaflet-dark.css";

import L from "leaflet";
import { type ReactNode, useEffect } from "react";
import { MapContainer, Marker as LeafletMarker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { StyleSheet, View, type ViewProps } from "react-native";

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

export type MapViewProps = ViewProps & {
  region?: Region;
  initialRegion?: Region;
  onPress?: (event: { nativeEvent: { coordinate: LatLng } }) => void;
  userInterfaceStyle?: "light" | "dark";
  customMapStyle?: unknown;
  children?: ReactNode;
};

const pinIcon = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#C06BE4;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

/** A region's latitudeDelta (degrees shown top to bottom) as a Leaflet zoom level. */
function zoomForDelta(latitudeDelta: number) {
  return Math.max(2, Math.min(18, Math.round(Math.log2(360 / Math.max(latitudeDelta, 0.0001)))));
}

/** Keeps the map centred on the `region` prop, like the native controlled MapView. */
function FollowRegion({ region }: { region?: Region }) {
  const map = useMap();
  const lat = region?.latitude;
  const lng = region?.longitude;
  const delta = region?.latitudeDelta;
  // Depends on the numbers, not the object, so a re-render doesn't undo the user's panning.
  useEffect(() => {
    if (lat === undefined || lng === undefined || delta === undefined) return;
    map.setView([lat, lng], zoomForDelta(delta));
  }, [map, lat, lng, delta]);
  return null;
}

function PressHandler({ onPress }: { onPress?: MapViewProps["onPress"] }) {
  useMapEvents({
    click(e) {
      onPress?.({ nativeEvent: { coordinate: { latitude: e.latlng.lat, longitude: e.latlng.lng } } });
    },
  });
  return null;
}

export default function MapView({ style, region, initialRegion, onPress, userInterfaceStyle, children }: MapViewProps) {
  const start = region ?? initialRegion ?? { latitude: 44.8125, longitude: 20.4612, latitudeDelta: 0.1, longitudeDelta: 0.1 };
  return (
    <View style={[styles.container, style]}>
      <div className={userInterfaceStyle === "dark" ? "leaflet-dark" : undefined} style={{ height: "100%", width: "100%" }}>
        <MapContainer
          center={[start.latitude, start.longitude]}
          zoom={zoomForDelta(start.latitudeDelta)}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FollowRegion region={region} />
          <PressHandler onPress={onPress} />
          {children}
        </MapContainer>
      </div>
    </View>
  );
}

export type MarkerProps = {
  coordinate: LatLng;
  anchor?: { x: number; y: number };
  onPress?: () => void;
  children?: ReactNode;
};

export function Marker({ coordinate, onPress }: MarkerProps) {
  return (
    <LeafletMarker
      position={[coordinate.latitude, coordinate.longitude]}
      icon={pinIcon}
      eventHandlers={onPress ? { click: () => onPress() } : undefined}
    />
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden" },
});
