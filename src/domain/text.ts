// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/** Text normalisation for matching names (university spellings on import, keyword search). */

/** Lower-case, strip accents and punctuation, "&" → "and", single spaces. */
export function normaliseName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const GENERIC_WORDS = new Set([
  "university",
  "univ",
  "college",
  "institute",
  "institution",
  "of",
  "the",
  "and",
  "campus",
  "deemed",
  "to",
  "be",
]);

/** normaliseName without generic words: "Geeta University" and "geeta" both become "geeta". */
export function coreName(value: string): string {
  return normaliseName(value)
    .split(" ")
    .filter((w) => !GENERIC_WORDS.has(w))
    .join(" ");
}

export function slugify(value: string): string {
  return normaliseName(value).replace(/ /g, "-");
}
