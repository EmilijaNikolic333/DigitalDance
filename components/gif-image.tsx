import { Image } from "expo-image";

import type { Gif } from "@/lib/database.types";

/** A sent GIF or sticker in its own proportions, fitted into the given box so the list doesn't jump while it loads. */
export function GifImage({ gif, maxWidth, maxHeight }: { gif: Gif; maxWidth: number; maxHeight: number }) {
  const ratio = gif.width > 0 && gif.height > 0 ? gif.width / gif.height : 1;
  const width = Math.round(Math.min(maxWidth, maxHeight * ratio));

  const kind = gif.sticker ? "Sticker" : "GIF";

  return (
    <Image
      source={{ uri: gif.url }}
      style={{ width, height: Math.round(width / ratio), borderRadius: gif.sticker ? 0 : 12 }}
      contentFit="cover"
      accessibilityLabel={gif.title ? `${kind}: ${gif.title}` : kind}
    />
  );
}
