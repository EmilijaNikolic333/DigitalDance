import { Redirect } from "expo-router";

/**
 * Website only: a visitor who isn't logged in lands on the public events page instead of the
 * app's onboarding screen. The mobile app keeps using (auth)/index.tsx.
 */
export default function WebLanding() {
  return <Redirect href="/explore" />;
}
