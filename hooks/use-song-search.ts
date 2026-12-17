import { useEffect, useState } from "react";

import { type Song, searchSongs } from "@/services/music";

/** Debounced song search shared by the camera, new video and edit video screens. */
export function useSongSearch() {
  const [songQuery, setSongQuery] = useState("");
  const [results, setResults] = useState<Song[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const query = songQuery.trim();
    if (!query) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      setSearching(true);
      searchSongs(query)
        .then((found) => {
          // Ignore a slow response for a query the user has already changed.
          if (!cancelled) setResults(found);
        })
        .finally(() => setSearching(false));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [songQuery]);

  const hasQuery = !!songQuery.trim();

  /** Clears the query and results, e.g. after a song is picked. */
  const resetSongSearch = () => {
    setSongQuery("");
    setResults([]);
  };

  return {
    songQuery,
    setSongQuery,
    // An empty query shows nothing, without clearing state inside the effect.
    songResults: hasQuery ? results : [],
    searching: searching && hasQuery,
    resetSongSearch,
  };
}
