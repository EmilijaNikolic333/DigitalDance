import { SpotlightWeb } from "@/components/spotlight-web";

/** Public website Spotlight: anyone can watch and read comments; the rest asks to join first. */
export default function ExploreSpotlightScreen() {
  return <SpotlightWeb visitor />;
}
