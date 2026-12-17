import { Stack } from "expo-router";

/** Public website pages (no login needed): events list/map and event details. */
export default function ExploreLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
