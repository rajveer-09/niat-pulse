// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * §15.5 category suggestion from the activity title.
 *
 * "Mixed titles take the first matching category": the keyword that appears earliest in the title
 * wins ("Module quiz & grit slots" → Academic). Two refinements:
 * - Keywords with priority ≥ 10 win wherever they appear, so "Diwali holiday" is a Holiday,
 *   not a festival celebration.
 * - External is a tag on top of a category: any external keyword anywhere sets it.
 * Keywords match whole words, with an optional plural "s"/"es".
 */
import { normaliseName } from "./text";
import type { Category } from "./types";

export interface CategoryKeyword {
  keyword: string;
  category: Category;
  isExternal: boolean;
  priority: number;
}

export interface CategorySuggestion {
  category: Category;
  isExternal: boolean;
  /** The keyword that decided the category. */
  matched: string;
}

const OVERRIDE_PRIORITY = 10;

function keywordPattern(keyword: string): RegExp {
  const escaped = normaliseName(keyword)
    .split(" ")
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(" ");
  return new RegExp(`(?<![a-z0-9])${escaped}(?:s|es)?(?![a-z0-9])`);
}

export function suggestCategory(
  title: string,
  keywords: readonly CategoryKeyword[],
): CategorySuggestion | null {
  const text = normaliseName(title);
  const hits = keywords
    .map((k) => ({ k, index: text.search(keywordPattern(k.keyword)) }))
    .filter((h) => h.index >= 0);
  if (hits.length === 0) return null;

  hits.sort((a, b) => {
    const aOverride = a.k.priority >= OVERRIDE_PRIORITY ? 1 : 0;
    const bOverride = b.k.priority >= OVERRIDE_PRIORITY ? 1 : 0;
    return (
      bOverride - aOverride ||
      a.index - b.index ||
      b.k.keyword.length - a.k.keyword.length ||
      b.k.priority - a.k.priority
    );
  });
  const winner = hits[0].k;
  return {
    category: winner.category,
    isExternal: hits.some((h) => h.k.isExternal),
    matched: winner.keyword,
  };
}

/**
 * Starting keyword list from §15.5 (seeded into category_keywords; ops can correct it in the
 * admin panel). The client must confirm GRIT, SK-2 and Trilight.
 */
export const DEFAULT_CATEGORY_KEYWORDS: readonly CategoryKeyword[] = [
  // Academic
  ...[
    "university class",
    "university slot",
    "class",
    "mid 1",
    "mid 2",
    "mid",
    "unit test",
    "model practical",
    "practical",
    "module quiz",
    "quiz",
    "semester exam",
    "sem exam",
    "exam",
    "internal",
    "lab exam",
    "viva",
  ].map((keyword) => ({ keyword, category: "academic" as const, isExternal: false, priority: 0 })),
  // Co-curricular
  ...[
    "grit",
    "trilight",
    "sk 2",
    "sk2",
    "hackathon",
    "gsoc",
    "open source",
    "spi awareness",
    "spi",
    "workshop",
    "seminar",
    "webinar",
    "bootcamp",
    "training",
  ].map((keyword) => ({
    keyword,
    category: "cocurricular" as const,
    isExternal: false,
    priority: 0,
  })),
  // External (a tag; their own category is co-curricular)
  ...["nidar", "sih", "smart india hackathon"].map((keyword) => ({
    keyword,
    category: "cocurricular" as const,
    isExternal: true,
    priority: 1,
  })),
  // Extracurricular
  ...[
    "club",
    "club activity",
    "festival",
    "celebration",
    "diwali",
    "sports",
    "sport",
    "cultural",
    "fest",
    "annual day",
  ].map((keyword) => ({
    keyword,
    category: "extracurricular" as const,
    isExternal: false,
    priority: 0,
  })),
  // Holiday (override: wins wherever it appears)
  ...[
    "holiday",
    "vacation",
    "public holiday",
    // Added 9 Nov 2026 from the client's OND sheet
    "gandhi jayanti",
    "gandhi jayanthi",
    "republic day",
    "independence day",
    "university off",
    "semester break",
  ].map((keyword) => ({
    keyword,
    category: "holiday" as const,
    isExternal: false,
    priority: OVERRIDE_PRIORITY,
  })),
  // Festival days the campuses mark as off (not overrides: "Navratri event" stays an event)
  ...[
    "dussehra",
    "dusshera",
    "dasara",
    "vijayadashami",
    "vijaya dashami",
    "ayudha pooja",
    "pongal",
    "sankranti",
    "christmas",
  ].map((keyword) => ({ keyword, category: "holiday" as const, isExternal: false, priority: 0 })),
  // From the client's OND sheet: assessments, festivals and well-known events
  ...[
    "cat 1",
    "cat 2",
    "cat 3",
    "skill assessment",
    "mock assessment",
    "assessment",
    "mse",
    "term exam",
  ].map((keyword) => ({ keyword, category: "academic" as const, isExternal: false, priority: 0 })),
  ...["hacktoberfest", "hacktober", "build to ship"].map((keyword) => ({
    keyword,
    category: "cocurricular" as const,
    isExternal: false,
    priority: 0,
  })),
  ...["navratri", "navaratri", "dandiya", "fresher", "freshers", "esports", "e sports"].map(
    (keyword) => ({
      keyword,
      category: "extracurricular" as const,
      isExternal: false,
      priority: 0,
    }),
  ),
];
