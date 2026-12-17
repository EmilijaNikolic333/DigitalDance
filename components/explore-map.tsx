/**
 * The public events map exists only on the website (explore-map.web.tsx, Leaflet).
 * The mobile app never shows the explore pages, so on iOS/Android this renders nothing.
 */
export interface ExploreMapEvent {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
}

export interface ExploreMapProps {
  events: ExploreMapEvent[];
  height: number;
  onSelect?: (id: string) => void;
}

export function ExploreMap(_props: ExploreMapProps) {
  return null;
}
