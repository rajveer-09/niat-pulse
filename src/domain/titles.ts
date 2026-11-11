// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * One style for names typed in many ways in the client's sheets: "Diwali holiday",
 * "Diwali Holiday", "innovators workshop" and "FINAL SKILL ASSESMENT" all read as Title Case.
 * Display only: what's stored stays as typed.
 *
 * - Each word starts with a capital; the rest of the word is kept as written ("72hr"), and a
 *   word with a capital inside ("iPad") is left alone.
 * - Short joining words stay lower case mid-title ("Off as 2nd Oct is Working").
 * - Known abbreviations stay in capitals ("NIEP", "GRIT", "KKH (BITS)"), and so does any all-caps
 *   word of 2–3 letters in a mixed-case title ("KT Session"). "CLUB Interviews" → "Club Interviews".
 * - A title typed all in capitals is calmed down word by word, keeping only known abbreviations.
 * Pure; tested.
 */

const SMALL = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "in",
  "is",
  "of",
  "on",
  "or",
  "the",
  "to",
  "via",
  "vs",
  "with",
]);

/** Abbreviations kept in capitals even when a whole title was typed in capitals. */
const ABBREVIATIONS = new Set([
  "NIAT",
  "NIEP",
  "SOD",
  "KT",
  "GRIT",
  "SIH",
  "NIDAR",
  "SPI",
  "NSS",
  "NCC",
  "AI",
  "ML",
  "IT",
  "CSE",
  "ECE",
  "HR",
  "QA",
  "GSOC",
  "KKH",
  "BITS",
  "CDU",
  "NRI",
  "NIU",
  "SNS",
  "SGU",
  "SGSU",
  "MRU",
  "MRV",
  "MVR",
  "VGU",
  "AMET",
  "BEST",
  "MRDU",
  "SMRU",
  "LIMAT",
  "GMRIT",
  "NSRIT",
  "ADYPU",
]);

const letters = (w: string) => w.replace(/[^A-Za-z]/g, "");

export function titleCase(input: string): string {
  const text = input.trim().replace(/\s+/g, " ");
  const all = letters(text);
  const shouting = all.length >= 4 && all === all.toUpperCase();
  let first = true;
  return (
    text
      .split(" ")
      .map((word) => {
        const core = letters(word);
        const isFirst = first;
        if (core) first = false;
        if (!core) return word;
        const upper = core === core.toUpperCase();
        // Abbreviations: kept as typed
        if (
          upper &&
          (ABBREVIATIONS.has(core) || (!shouting && core.length >= 2 && core.length <= 3))
        )
          return word;
        // A capital inside the word ("iPad", "eSports") is deliberate: kept as written
        if (!shouting && /^[a-z]/.test(core) && /[A-Z]/.test(core.slice(1))) return word;
        // Capitals that aren't an abbreviation ("CLUB") are calmed down too
        const lower = shouting || upper ? word.toLowerCase() : word;
        if (!isFirst && SMALL.has(lower.toLowerCase())) return lower.toLowerCase();
        // Capitalise the first letter (after any leading punctuation like "("); words that start
        // with a number ("2nd", "72hr") stay as they are
        return lower.replace(
          /^([^A-Za-z0-9]*)([a-z])/,
          (_, lead: string, c: string) => lead + c.toUpperCase(),
        );
      })
      .join(" ")
      // Words joined by a slash are words too: "Practical Exam/internal" → "Practical Exam/Internal"
      .replace(/\/([a-z])/g, (_, c: string) => `/${c.toUpperCase()}`)
  );
}
