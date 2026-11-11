// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { Skeleton } from "@/components/ui/skeleton";

/** Shown while an admin section loads inside the frame, so the section list stays put. */
export function SectionSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-20 w-full max-w-xl rounded-[20px]" />
      <Skeleton className="h-[420px] w-full rounded-[20px]" />
    </div>
  );
}
