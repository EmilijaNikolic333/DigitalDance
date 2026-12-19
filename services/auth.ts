import type { Session } from "@supabase/supabase-js";
import { Platform } from "react-native";

import { readFunctionErrorMessage } from "@/lib/edge-function-error";
import { supabase } from "@/lib/supabase";

/** The website, where the link in the confirmation email leads (also for accounts made in the phone app). */
const SITE_URL = "https://digitaldance.vercel.app";

export function signUp(
  email: string,
  password: string,
  fullName: string,
  username: string,
  roles: { isDancer: boolean; isOrganizer: boolean }
) {
  return supabase.auth.signUp({
    email,
    password,
    options: {
      // The page that says the email is confirmed; on the website the one it is open on (also locally).
      emailRedirectTo: `${Platform.OS === "web" ? window.location.origin : SITE_URL}/email-confirmed`,
      data: {
        full_name: fullName,
        // Put into the profile by the database when the account is created.
        username,
        is_dancer: roles.isDancer,
        is_organizer: roles.isOrganizer,
      },
    },
  });
}

/** Logs in with an email or a username (with or without "@" in front). */
export async function signIn(emailOrUsername: string, password: string): Promise<{ error?: string }> {
  const identifier = emailOrUsername.trim().replace(/^@/, "");

  if (identifier.includes("@")) {
    const { error } = await supabase.auth.signInWithPassword({ email: identifier, password });
    return { error: error?.message };
  }

  // Supabase logs in by email only, and the app must not be able to look up someone's email,
  // so the login-with-username Edge Function checks the password and returns just the session.
  const { data, error } = await supabase.functions.invoke("login-with-username", {
    body: { username: identifier.toLowerCase(), password },
  });
  if (error) {
    // 400 is an answer about this login; anything else means the function itself isn't working.
    if (error.context?.status === 400) return { error: await readFunctionErrorMessage(error) };
    console.error("signIn with username failed:", error);
    return { error: "Couldn't log in with a username right now. Try your email instead." };
  }

  const { error: sessionError } = await supabase.auth.setSession(data);
  return { error: sessionError?.message };
}

/**
 * Logs out on this device only. Supabase's default ("global") ended the session on every
 * device: logging out on the phone also logged you out on the laptop, and the other way round.
 */
export function signOut() {
  return supabase.auth.signOut({ scope: "local" });
}

export function changePassword(newPassword: string) {
  return supabase.auth.updateUser({ password: newPassword });
}

/** Sends an 8-digit recovery code to the given email. */
export function requestPasswordReset(email: string) {
  return supabase.auth.resetPasswordForEmail(email);
}

/** Verifies the recovery code and establishes a session, so the new password can then be set via changePassword(). */
export function verifyPasswordResetCode(email: string, code: string) {
  return supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
}

/**
 * signUp() stores full_name/roles in the auth user's metadata (works even before
 * the user has a session, e.g. while email confirmation is pending). The first
 * time a session becomes available for this account, copy those into the
 * profiles row, then mark the metadata as consumed (`profile_synced`) so later
 * logins never overwrite profile edits the user made in the meantime.
 */
export async function syncProfileFromMetadata(session: Session | null) {
  if (!session) return;

  const meta = session.user.user_metadata;
  if (!meta || meta.profile_synced) return;

  const updates: Record<string, unknown> = {};
  if (meta.full_name) updates.full_name = meta.full_name;
  if (typeof meta.is_dancer === "boolean") updates.is_dancer = meta.is_dancer;
  if (typeof meta.is_organizer === "boolean") updates.is_organizer = meta.is_organizer;

  if (Object.keys(updates).length > 0) {
    await supabase.from("profiles").update(updates).eq("id", session.user.id);
  }

  await supabase.auth.updateUser({ data: { profile_synced: true } });
}
