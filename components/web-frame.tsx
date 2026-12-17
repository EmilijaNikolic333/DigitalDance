import type { ReactNode } from "react";

/** iOS/Android: the app fills the screen, so nothing is added. The website uses web-frame.web.tsx. */
export function WebFrame({ children }: { children: ReactNode; signedIn: boolean }) {
  return children;
}
