import type { ViewInstance } from "react-native";

/** The website's navigation (links or menu button), which is outside the pages that explain it. */
export const navigationTarget: { current: ViewInstance | null } = { current: null };

export function setNavigationTarget(element: ViewInstance | null) {
  navigationTarget.current = element;
}
