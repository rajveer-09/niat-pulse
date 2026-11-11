// NIAT Campuswise Calendar · Author: Rajveer Sharma · 8 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * What goes on a share card (the Share menu's "Create a share card"): today's numbers and what is
 * happening, for all campuses or one. The numbers come from todaySnapshot, the same function the
 * Today page uses, so the card and the page always agree. Pure, so it is tested;
 * components/calendar/share-card.ts draws it. Only public fields are used (§13.1).
 */
import { formatGreetingDate } from "@/domain/format";
import type { Category, DateStr } from "@/domain/types";

import { placeLabel, todaySnapshot } from "./selectors";
import type { PublicEvent } from "./types";

export interface ShareCardModel {
  eyebrow: string;
  /** Two lines: the first white, the second in the brand gradient. */
  title: [string, string];
  stats: { value: number; label: string }[];
  items: { title: string; place: string; category: Category }[];
  more: number;
}

export const SHARE_CARD_ITEMS = 5;

export function shareCardModel({
  events,
  today,
  universityName,
  campus,
  totalCampuses,
  horizonEnd,
}: {
  events: readonly PublicEvent[];
  today: DateStr;
  universityName: (slug: string) => string;
  /** The university filter, when one is chosen. */
  campus: string | null;
  totalCampuses: number;
  horizonEnd: DateStr;
}): ShareCardModel {
  const snap = todaySnapshot(events, today, {
    name: universityName,
    universitySelected: !!campus,
    totalUniversities: totalCampuses,
    horizonEnd,
  });
  const count = snap.happening.length;
  // The list shows activities; holidays are in the count but would crowd the list out
  const listed = snap.happening.filter((e) => e.category !== "holiday");
  const items = listed.slice(0, SHARE_CARD_ITEMS).map((e) => ({
    title: e.title,
    place: placeLabel(e, universityName, 1),
    category: e.category,
  }));
  const more = Math.max(0, listed.length - items.length);

  return campus
    ? {
        eyebrow: formatGreetingDate(today),
        title: [universityName(campus), "Today."],
        stats: [
          { value: count, label: count === 1 ? "Event today" : "Events today" },
          { value: snap.startingNext7, label: "Start in the next 7 days" },
        ],
        items,
        more,
      }
    : {
        eyebrow: `${formatGreetingDate(today)} · ${totalCampuses} campuses`,
        title: ["Every campus.", "Every day."],
        stats: [
          { value: count, label: "Live today" },
          {
            value: snap.universities,
            label: snap.universities === 1 ? "Campus" : "Campuses",
          },
          { value: snap.startingNext7, label: "Start in the next 7 days" },
        ],
        items,
        more,
      };
}
