/**
 * Web build: the map screens use the Leaflet stand-in for react-native-maps
 * (lib/web-shims/react-native-maps.tsx), which needs no API key, so the map is always shown.
 * iOS/Android use is-expo-go.ts.
 */
export const isExpoGo = true;
