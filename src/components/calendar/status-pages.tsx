// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { NiatMark } from "@/components/brand";
import { BrandSplit } from "@/components/brand-split";
import { Skeleton } from "@/components/ui/skeleton";

/** §20 wording for a public link that doesn't work. */
export function LinkProblem({ kind }: { kind: "off" | "invalid" }) {
  return (
    <BrandSplit>
      <div className="flex flex-col gap-4">
        <h1 className="font-heading text-greeting font-black">
          {kind === "off" ? "This calendar isn't public right now." : "This link no longer works."}
        </h1>
        <p className="text-ink-2">
          {kind === "off"
            ? "Please check back later."
            : "Ask the person who shared it for the new one."}
        </p>
      </div>
    </BrandSplit>
  );
}

/** Skeleton placeholders while the calendar loads (§6.6: no whole-page spinners). */
export function CalendarSkeleton() {
  return (
    <div
      className="flex min-h-dvh flex-col"
      aria-busy="true"
      aria-label="Loading NIAT Campuswise Calendar"
    >
      <div className="bg-nav">
        <div className="mx-auto flex max-w-[1360px] items-center gap-3 px-4 py-2.5 sm:px-6">
          {/* The same tile and name as the real top bar, so nothing changes colour on arrival */}
          <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-[#BE123C]">
            <NiatMark size={17} />
          </span>
          <span className="flex flex-col gap-0.5 leading-none text-ink">
            <span className="font-heading text-[1.0625rem] font-black tracking-[-0.02em]">
              NIAT
            </span>
            <span className="hidden text-[0.625rem] font-semibold tracking-[0.16em] text-[#BE123C] uppercase sm:block dark:text-[#FB7185]">
              Campuswise Calendar
            </span>
          </span>
          <span className="ml-auto h-10 w-24 rounded-xl bg-overlay/10" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-4 px-4 pt-4 sm:px-6">
        {/* The banner's own background in each theme (white in light, the crimson tint in dark),
            so a reload never flashes a white box in dark mode */}
        <div className="h-56 rounded-3xl bg-hero dark:bg-banner-live" />
        <Skeleton className="h-14 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-[20px]" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-32 rounded-[18px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
