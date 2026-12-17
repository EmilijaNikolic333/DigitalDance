import type { Mention } from "@/lib/database.types";

/** Most people one comment or description can tag (also enforced by the database). */
export const MAX_MENTIONS = 10;

/** "@..." being typed right before the cursor. */
const MENTION_QUERY = /(?:^|[\s(])@([^\s@]*)$/;

export interface TextSegment {
  text: string;
  /** Set when this piece of the text is a tag. */
  mention?: Mention;
}

function isWordCharacter(char: string | undefined) {
  if (!char) return false;
  return /[0-9_]/.test(char) || char.toLowerCase() !== char.toUpperCase();
}

/** Splits text into plain pieces and tags. Only "@name" of people in `mentions` counts as a tag. */
export function splitMentions(text: string, mentions: Mention[] | null | undefined): TextSegment[] {
  if (!mentions?.length) return [{ text }];

  const segments: TextSegment[] = [];
  let plainStart = 0;
  let at = text.indexOf("@");
  while (at !== -1) {
    const start = at;
    const mention = mentions.find((m) => {
      const end = start + 1 + m.name.length;
      return (
        m.name && text.slice(start + 1, end).toLowerCase() === m.name.toLowerCase() && !isWordCharacter(text[end])
      );
    });
    if (!mention || isWordCharacter(text[start - 1])) {
      at = text.indexOf("@", start + 1);
      continue;
    }
    const end = start + 1 + mention.name.length;
    if (start > plainStart) segments.push({ text: text.slice(plainStart, start) });
    segments.push({ text: text.slice(start, end), mention });
    plainStart = end;
    at = text.indexOf("@", end);
  }
  if (plainStart < text.length) segments.push({ text: text.slice(plainStart) });
  return segments;
}

/** Which of `mentions` are still in the text - a tag that was deleted or changed no longer counts. */
export function getUsedMentions(text: string, mentions: Mention[]): Mention[] {
  const used = new Map<string, Mention>();
  for (const { mention } of splitMentions(text, mentions)) {
    if (mention) used.set(mention.id, { id: mention.id, name: mention.name });
  }
  return [...used.values()];
}

/** Every "@username" written in the text, lowercase and without repeats. Emails don't count. */
export function extractUsernames(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/@([a-z0-9_]{3,20})/gi)) {
    const start = match.index ?? 0;
    if (isWordCharacter(text[start - 1]) || isWordCharacter(text[start + match[0].length])) continue;
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

/** What is typed after "@" right before the cursor, or null when no tag is being typed. */
export function getMentionQuery(text: string, cursor: number): string | null {
  return MENTION_QUERY.exec(text.slice(0, cursor))?.[1] ?? null;
}
