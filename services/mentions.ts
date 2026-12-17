import type { Mention, Profile } from "@/lib/database.types";
import { extractUsernames, getUsedMentions, MAX_MENTIONS } from "@/lib/mentions";
import { supabase } from "@/lib/supabase";
import { getBlockedUserIds } from "@/services/blocks";
import { notifyUser } from "@/services/notifications";

export type MentionCandidate = Pick<Profile, "id" | "username" | "full_name" | "avatar_url">;

const MAX_SUGGESTIONS = 5;

/**
 * People to suggest for a tag: those whose username or name contains `query`, or the people you follow
 * when nothing is typed yet. Leaves out you and anyone in a block with you.
 */
export async function searchPeopleToMention(query: string): Promise<MentionCandidate[]> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const me = session?.user;
    if (!me) return [];

    const excluded = [me.id, ...(await getBlockedUserIds())];
    // Without characters that have a meaning in PostgREST's or() filter or in LIKE patterns.
    const trimmed = query.trim().replace(/[,()%"\\]/g, "");

    let request = supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .not("id", "in", `(${excluded.join(",")})`);

    if (trimmed) {
      request = request.or(`username.ilike.%${trimmed}%,full_name.ilike.%${trimmed}%`);
    } else {
      const { data: follows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", me.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!follows?.length) return [];
      request = request.in("id", follows.map((f) => f.following_id));
    }

    const { data, error } = await request.order("username").limit(MAX_SUGGESTIONS);
    if (error) {
      console.error("searchPeopleToMention failed:", error.message, error);
      return [];
    }
    return (data ?? []) as MentionCandidate[];
  } catch (err) {
    console.error("searchPeopleToMention failed:", err);
    return [];
  }
}

/**
 * Finds who the "@username" tags in a text point to; unknown usernames stay plain text. `known`
 * are tags saved earlier with the same text: they keep their person even if that person has
 * changed their username since.
 */
export async function resolveMentions(text: string, known: Mention[] = []): Promise<Mention[]> {
  const kept = getUsedMentions(text, known);
  const keptNames = new Set(kept.map((m) => m.name.toLowerCase()));
  const usernames = extractUsernames(text).filter((u) => !keptNames.has(u));
  if (usernames.length === 0) return kept.slice(0, MAX_MENTIONS);

  const [{ data, error }, blockedIds] = await Promise.all([
    supabase.from("profiles").select("id, username").in("username", usernames),
    getBlockedUserIds(),
  ]);
  if (error) console.error("resolveMentions failed:", error.message, error);

  const found = (data ?? [])
    .filter((p) => !blockedIds.includes(p.id) && !kept.some((m) => m.id === p.id))
    .map((p) => ({ id: p.id as string, name: p.username as string }));
  return [...kept, ...found].slice(0, MAX_MENTIONS);
}

/** Tells each tagged person where they were tagged; tapping the notification opens the video. */
export function notifyMentioned(
  mentions: Mention[],
  type: "comment_mention" | "video_mention",
  videoId: string,
  actor: { id: string; name: string | null | undefined }
) {
  const place = type === "comment_mention" ? "comment" : "video";
  for (const mention of mentions) {
    notifyUser(mention.id, type, `${actor.name || "Someone"} mentioned you in a ${place}`, videoId, actor.id);
  }
}
