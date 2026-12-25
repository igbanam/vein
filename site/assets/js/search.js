// Search scoring for the docs palette. Pure: no DOM.
// An entry is { title, heading?, text }. Every word of the query must match somewhere; each word
// scores by its best place: title prefix > start of a title word > heading > text.

const WEIGHT = { titlePrefix: 100, titleWord: 60, titleInner: 40, heading: 25, text: 5 };

function words(query) {
  return String(query ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean);
}

function startsWord(haystack, needle) {
  // True when needle starts any word of haystack (a word starts after a non-letter or digit).
  let at = haystack.indexOf(needle);
  while (at >= 0) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(haystack[at - 1])) return true;
    at = haystack.indexOf(needle, at + 1);
  }
  return false;
}

function scoreWord(w, title, heading, text) {
  if (title.startsWith(w)) return WEIGHT.titlePrefix;
  if (startsWord(title, w)) return WEIGHT.titleWord;
  if (title.includes(w)) return WEIGHT.titleInner;
  if (heading && heading.includes(w)) return WEIGHT.heading;
  if (text.includes(w)) return WEIGHT.text;
  return 0;
}

/** 0 when the entry does not match; higher is better. */
export function score(query, entry) {
  const ws = words(query);
  if (!ws.length || !entry) return 0;
  const title = String(entry.title ?? '').toLowerCase();
  const heading = String(entry.heading ?? '').toLowerCase();
  const text = String(entry.text ?? '').toLowerCase();
  let total = 0;
  for (const w of ws) {
    const s = scoreWord(w, title, heading, text);
    if (s === 0) return 0;
    total += s;
  }
  return total;
}

/** Matching entries, best first; equal scores keep their input order. */
export function search(query, entries, limit = 8) {
  if (!words(query).length) return [];
  return entries
    .map((entry, i) => ({ entry, i, s: score(query, entry) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.entry);
}

/** A page-level entry from the nav data alone: { slug, title, summary, group } → search entry. */
export function navEntry(page) {
  return { slug: page.slug, hash: '', group: page.group, title: page.title, text: page.summary, blurb: page.summary };
}

/**
 * The search index from the nav pages and what crawling them gave: `crawled[i]` is the entries
 * read from pages[i], or null (or empty) when that page failed to load. A failed page keeps its
 * nav entry, so the index is never worse than nav-only search.
 */
export function mergeIndex(pages, crawled) {
  return pages.flatMap((page, i) => {
    const got = crawled[i];
    return Array.isArray(got) && got.length ? got : [navEntry(page)];
  });
}
