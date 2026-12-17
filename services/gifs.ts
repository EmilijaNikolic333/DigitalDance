import type { Gif } from "@/lib/database.types";

/**
 * GIF and sticker search (https://docs.klipy.com). KLIPY requires requests to come straight from the app, so
 * the key is part of it by design; it only allows searching. Without a key the GIF buttons are hidden.
 */
const API_KEY = process.env.EXPO_PUBLIC_KLIPY_API_KEY;

export const GIFS_ENABLED = !!API_KEY;

export type GifKind = "gifs" | "stickers";

export interface GifResult {
  id: string;
  /** Small version for the picker. */
  previewUrl: string;
  /** What gets saved with the message or comment. */
  gif: Gif;
}

export interface GifPage {
  data: GifResult[];
  hasNext: boolean;
  error?: string;
}

interface KlipyFile {
  url: string;
  width: number;
  height: number;
}

interface KlipyItem {
  id: number | string;
  title?: string;
  file?: Partial<Record<"hd" | "md" | "sm" | "xs", { webp?: KlipyFile; gif?: KlipyFile }>>;
}

// Test keys allow 100 requests an hour, so the same search isn't repeated during one visit.
const pageCache = new Map<string, GifPage>();

function toResult(item: KlipyItem, kind: GifKind): GifResult | null {
  const full = item.file?.md?.webp ?? item.file?.md?.gif ?? item.file?.hd?.webp ?? item.file?.hd?.gif;
  if (!full) return null;
  const preview = item.file?.sm?.webp ?? item.file?.sm?.gif ?? full;
  return {
    id: String(item.id),
    previewUrl: preview.url,
    gif: {
      url: full.url,
      width: full.width,
      height: full.height,
      title: (item.title ?? "").slice(0, 100),
      ...(kind === "stickers" ? { sticker: true as const } : null),
    },
  };
}

/** One page (from 1) of GIFs or stickers matching the words, in KLIPY's order, without adult content. */
export async function searchGifs(kind: GifKind, query: string, page: number): Promise<GifPage> {
  if (!API_KEY) return { data: [], hasNext: false, error: "GIFs aren't available" };

  const label = kind === "gifs" ? "GIFs" : "stickers";
  const q = query.trim().toLowerCase();
  const cacheKey = `${kind}|${q}|${page}`;
  const cached = pageCache.get(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      q,
      page: String(page),
      per_page: "24",
      content_filter: "high",
      format_filter: "webp,gif",
    });
    const response = await fetch(`https://api.klipy.com/api/v1/${API_KEY}/${kind}/search?${params.toString()}`);
    if (!response.ok) {
      console.error("searchGifs failed:", response.status);
      return {
        data: [],
        hasNext: false,
        error: response.status === 429 ? "Too many searches. Try again later." : `Couldn't load ${label}.`,
      };
    }

    const json = (await response.json()) as { data?: { data?: KlipyItem[]; has_next?: boolean } };
    const result: GifPage = {
      data: (json.data?.data ?? []).map((item) => toResult(item, kind)).filter((item): item is GifResult => item !== null),
      hasNext: json.data?.has_next ?? false,
    };
    pageCache.set(cacheKey, result);
    return result;
  } catch (err) {
    console.error("searchGifs failed:", err);
    return { data: [], hasNext: false, error: `Couldn't load ${label}. Check your connection.` };
  }
}
