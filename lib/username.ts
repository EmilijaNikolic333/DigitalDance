import { LIMITS } from "@/lib/field-limits";

/** Same rule as the database (supabase/migrations/*_usernames.sql). */
const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export const USERNAME_TAKEN = "That username is already taken.";

/** Keeps only characters a username can have, while it is being typed. */
export function cleanUsername(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, LIMITS.username);
}

/** What is wrong with a username, or null when it is fine. */
export function getUsernameError(username: string): string | null {
  if (!username) return "Choose a username.";
  if (!USERNAME_PATTERN.test(username)) return "Username must have 3-20 characters: letters a-z, numbers and _.";
  return null;
}
