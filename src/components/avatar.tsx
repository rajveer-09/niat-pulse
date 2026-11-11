// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { avatarFor } from "@/domain/avatar";
import { cn } from "@/lib/utils";

/** A person's picture: their emoji or illustrated character (see domain/avatar.ts). */
export function PersonAvatar({
  avatar,
  id,
  name,
  className,
}: {
  avatar: string | null | undefined;
  id: string;
  name: string;
  /** Size and shape, e.g. "size-9". Round by default. */
  className?: string;
}) {
  const a = avatarFor(avatar, id);
  return a.kind === "emoji" ? (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-overlay/[.08] leading-none",
        className,
      )}
    >
      <span aria-hidden className="text-[1.15em]">
        {a.emoji}
      </span>
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- a small same-site SVG, cached for a year
    <img
      src={`/api/avatar/${a.seed}`}
      alt={name}
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      className={cn("shrink-0 rounded-full bg-overlay/[.08] object-cover", className)}
    />
  );
}
