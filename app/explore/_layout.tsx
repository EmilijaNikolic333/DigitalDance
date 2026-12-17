import { Redirect, Stack, useGlobalSearchParams, usePathname } from "expo-router";

import { useIsSignedIn } from "@/hooks/use-is-signed-in";

/**
 * Public website pages (no login needed): events list/map and event details.
 * Someone who is logged in is sent to the same page inside the app instead.
 */
export default function ExploreLayout() {
  const signedIn = useIsSignedIn();
  const pathname = usePathname();
  const { id } = useGlobalSearchParams<{ id?: string }>();

  if (signedIn) {
    if (id && pathname.startsWith("/explore/")) {
      return <Redirect href={{ pathname: "/event/[id]", params: { id } }} />;
    }
    return <Redirect href="/events" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
