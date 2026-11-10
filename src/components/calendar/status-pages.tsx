// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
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
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Loading NIAT Pulse">
      <div className="bg-nav">
        <div className="mx-auto flex max-w-[1360px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <NiatMark size={28} />
          <span className="font-heading font-black text-white">NIAT Pulse</span>
          <span className="ml-auto h-10 w-24 rounded-xl bg-overlay/10" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-4 px-4 pt-4 sm:px-6">
        <div className="h-56 rounded-3xl bg-hero opacity-90" />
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
