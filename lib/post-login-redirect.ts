/**
 * Where to send a website visitor after they log in, e.g. back to the event they wanted to
 * apply to. Stored for the browser tab only. The mobile app never sets it, so on iOS/Android
 * these are no-ops.
 */
const KEY = "digitaldance:post-login-redirect";

function storage(): Storage | null {
  return typeof window !== "undefined" && window.sessionStorage ? window.sessionStorage : null;
}

export function setPostLoginRedirect(path: string) {
  storage()?.setItem(KEY, path);
}

export function clearPostLoginRedirect() {
  storage()?.removeItem(KEY);
}

let loginLanding: string | null = null;

/**
 * Remembers where this login leads: the saved path, or the profile. The public /explore pages,
 * which may still be open underneath the login page, use it so they don't send the person
 * somewhere else. Call with false when there is no new login (e.g. after logging out).
 */
export function setLoginLanding(justLoggedIn: boolean) {
  loginLanding = justLoggedIn ? (storage()?.getItem(KEY) ?? "/profile") : null;
}

export function getLoginLanding(): string | null {
  return loginLanding;
}

/** Returns the saved path once and clears it. */
export function takePostLoginRedirect(): string | null {
  const s = storage();
  const path = s?.getItem(KEY) ?? null;
  if (path) s?.removeItem(KEY);
  return path;
}
