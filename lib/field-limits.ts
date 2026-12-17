/**
 * Maximum lengths for every free-text field in the app. The same numbers are enforced in the
 * database (supabase/migrations/*_field_limits.sql), so keep the two in sync.
 */
export const LIMITS = {
  // Profile
  name: 50,
  username: 20,
  city: 60,
  bio: 150,
  about: 150,
  availability: 100,
  organizationName: 80,
  website: 200,
  // Events
  eventTitle: 80,
  eventDescription: 1000,
  eventRequirements: 500,
  // Videos (the description is also stored as the video title)
  videoDescription: 300,
  // Conversation
  comment: 500,
  message: 1000,
  applicationMessage: 500,
  ratingComment: 300,
  reportReason: 300,
} as const;

/** Highest price an event can have, in dinars. */
export const PRICE_MAX = 1_000_000;

/**
 * Parses the optional price field. Empty means "no price". Prices are whole dinars: anything
 * that isn't a whole number from 0 to PRICE_MAX is rejected. Spaces and dots used as thousands
 * separators ("1 500", "1.500") are allowed.
 */
export function parsePrice(input: string): { value: number | null; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) return { value: null };

  const normalized = trimmed.replace(/[\s.]/g, "");
  if (!/^\d+$/.test(normalized)) {
    return { value: null, error: "Price must be a whole number of dinars, e.g. 1500." };
  }
  const value = Number(normalized);
  if (value > PRICE_MAX) {
    return { value: null, error: `Price can't be more than ${PRICE_MAX.toLocaleString()} din.` };
  }
  return { value };
}

/** Loose website check: no spaces and a dot in the domain, with or without http(s)://. */
export function isValidWebsite(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return true;
  return /^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}(\/\S*)?$/i.test(trimmed);
}
