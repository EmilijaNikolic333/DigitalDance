import "leaflet/dist/leaflet.css";
import "@/lib/leaflet-dark.css";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";

import { useTheme } from "@/contexts/theme-context";

import type { ExploreMapEvent, ExploreMapProps } from "./explore-map";

export type { ExploreMapEvent, ExploreMapProps };

// Belgrade, used when there are no events to frame.
const DEFAULT_CENTER: [number, number] = [44.8125, 20.4612];
const ACCENT = "#C06BE4";

// A plain HTML pin, so no marker image assets are needed.
const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:${ACCENT};transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 22],
  tooltipAnchor: [0, -22],
});

// On touch screens one finger scrolls the page instead of getting stuck on the map; two fingers
// move and zoom it.
const TOUCH_SCREEN = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** Zooms the map to show every event whenever the list changes. */
function FitToEvents({ events }: { events: ExploreMapEvent[] }) {
  const map = useMap();
  useEffect(() => {
    if (events.length === 0) {
      map.setView(DEFAULT_CENTER, 11);
      return;
    }
    if (events.length === 1) {
      map.setView([events[0].latitude, events[0].longitude], 14);
      return;
    }
    const bounds = L.latLngBounds(events.map((e) => [e.latitude, e.longitude] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [events, map]);
  return null;
}

/** Public events map for the website: OpenStreetMap tiles, a pin per event. */
export function ExploreMap({ events, height, onSelect }: ExploreMapProps) {
  const { darkMode } = useTheme();
  const handlers = useMemo(
    () => new Map(events.map((e) => [e.id, { click: () => onSelect?.(e.id) }])),
    [events, onSelect]
  );

  return (
    <div
      className={darkMode ? "leaflet-dark" : undefined}
      style={{ height, width: "100%", borderRadius: 20, overflow: "hidden" }}
    >
      <MapContainer center={DEFAULT_CENTER} zoom={11} style={{ height: "100%", width: "100%" }} scrollWheelZoom dragging={!TOUCH_SCREEN}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToEvents events={events} />
        {events.map((event) => (
          <Marker
            key={event.id}
            position={[event.latitude, event.longitude]}
            icon={pinIcon}
            eventHandlers={handlers.get(event.id)}
          >
            <Tooltip direction="top">{event.title}</Tooltip>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
