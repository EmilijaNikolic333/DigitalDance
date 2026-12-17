import { type Href, Redirect, Stack, useGlobalSearchParams, usePathname } from "expo-router";
import { useState } from "react";

import { useIsSignedIn } from "@/hooks/use-is-signed-in";
import { getLoginLanding } from "@/lib/post-login-redirect";

/** The app page matching a public one. "(tabs)" is Spotlight; plain "/" would also match onboarding. */
function appPageFor(pathname: string, id?: string): Href {
  if (pathname === "/explore/spotlight") return "/(tabs)";
  if (id && pathname.startsWith("/explore/")) return { pathname: "/event/[id]", params: { id } };
  return "/events";
}

/**
 * Public website pages (no login needed): Spotlight, events list/map and event details.
 * Someone who is logged in is sent to the same page inside the app instead.
 */
export default function ExploreLayout() {
  const signedIn = useIsSignedIn();
  const pathname = usePathname();
  const { id } = useGlobalSearchParams<{ id?: string }>();

  // Decided once, when the person turns out to be logged in: the address already changes while
  // the redirect is under way. If they just logged in with this page still open underneath,
  // go where the login leads.
  const [target, setTarget] = useState<Href | null>(null);
  if (signedIn && !target) setTarget((getLoginLanding() as Href | null) ?? appPageFor(pathname, id));
  if (!signedIn && target) setTarget(null);

  if (signedIn) return target ? <Redirect href={target} /> : null;

  return <Stack screenOptions={{ headerShown: false }} />;
}
