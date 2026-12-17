import { type Href, Redirect, Stack, useGlobalSearchParams, usePathname } from "expo-router";

import { useIsSignedIn } from "@/hooks/use-is-signed-in";
import { getLoginLanding } from "@/lib/post-login-redirect";

/**
 * Public website pages (no login needed): events list/map and event details.
 * Someone who is logged in is sent to the same page inside the app instead.
 */
export default function ExploreLayout() {
  const signedIn = useIsSignedIn();
  const pathname = usePathname();
  const { id } = useGlobalSearchParams<{ id?: string }>();

  if (signedIn) {
    // Just logged in with this page still open underneath: go where the login leads.
    const landing = getLoginLanding();
    if (landing) return <Redirect href={landing as Href} />;
    if (id && pathname.startsWith("/explore/")) {
      return <Redirect href={{ pathname: "/event/[id]", params: { id } }} />;
    }
    return <Redirect href="/events" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
