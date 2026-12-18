import type { ExperienceLevel } from "@/lib/database.types";

/**
 * Dance styles to pick from on profiles, videos and events, and to filter by in Search and on the
 * website. Stored as written here, so existing values must stay as they are (only add new ones).
 */
export const DANCE_STYLES = [
  // Street and studio
  "hip hop",
  "breakdance",
  "popping",
  "locking",
  "house",
  "krump",
  "waacking",
  "voguing",
  "dancehall",
  "afro",
  "commercial",
  "k-pop",
  "heels",
  // Stage and technique
  "contemporary",
  "modern",
  "lyrical",
  "ballet",
  "jazz",
  "tap",
  // Couple and social
  "latin",
  "salsa",
  "bachata",
  "tango",
  "ballroom",
  // Traditional
  "folk",
];

export const EXPERIENCE_LEVELS: { value: ExperienceLevel; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "professional", label: "Professional" },
];
