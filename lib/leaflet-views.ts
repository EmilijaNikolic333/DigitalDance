// Website: everything drawn with Leaflet, in one piece that is downloaded the first time a page
// shows a map (see components/explore-map.web.tsx and lib/web-shims/react-native-maps.tsx).
// One piece rather than two, so Leaflet doesn't end up in what every page loads.
export { ExploreMap } from "@/components/explore-map-leaflet";
export { default as MapView, Marker } from "@/lib/web-shims/react-native-maps-leaflet";
