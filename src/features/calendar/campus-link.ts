// NIAT Campuswise Calendar · Author: Rajveer Sharma · 11 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/** The public visitor's saved campus, as a cookie the site root reads. Keep in sync with src/proxy.ts. */
export const CAMPUS_COOKIE = "niat_campus";
/** The campus chooser; ?pick stops the site root forwarding to the saved campus. */
export const CHOOSE_CAMPUS_HREF = "/?pick=1";
/** Marks a tab opened through the team's Student view, so it offers the way back (team-return.tsx). */
export const TEAM_PARAM = "team";
/** Student view (user, 13 Nov 2026): a campus's student page, or the chooser. */
export const studentViewHref = (campus: string | null) =>
  campus ? `/${campus}?${TEAM_PARAM}=1` : `${CHOOSE_CAMPUS_HREF}&${TEAM_PARAM}=1`;
