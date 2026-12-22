// Web search is never fetched by the app: it only builds a link the user opens.
import type { SearchEngineId } from "./types";

export const SEARCH_ENGINES: Record<SearchEngineId, { label: string; url: string }> = {
  duckduckgo: { label: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
  google: { label: "Google", url: "https://www.google.com/search?q=" },
  brave: { label: "Brave Search", url: "https://search.brave.com/search?q=" },
  wikipedia: { label: "Wikipédia", url: "https://fr.wikipedia.org/w/index.php?search=" },
};

export function buildSearchUrl(engine: SearchEngineId, query: string): string | null {
  const q = query.trim();
  if (!q) return null;
  return SEARCH_ENGINES[engine].url + encodeURIComponent(q);
}

/** Opens the search in a new tab. Must be called from a user gesture. */
export function openSearch(
  engine: SearchEngineId,
  query: string,
): { ok: true } | { ok: false; reason: "empty" | "offline" | "blocked" } {
  const url = buildSearchUrl(engine, query);
  if (!url) return { ok: false, reason: "empty" };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, reason: "offline" };
  }
  const win = window.open(url, "_blank", "noopener,noreferrer");
  // With "noopener" some browsers return null even on success, so only an
  // exception counts as blocked.
  void win;
  return { ok: true };
}