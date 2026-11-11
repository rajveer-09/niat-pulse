// NIAT Campuswise Calendar · Author: Rajveer Sharma · 10 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
/**
 * Profile pictures: an emoji, or an illustrated character drawn from a seed ("lorelei", CC0 art).
 * Stored as "emoji:🦊" or "char:<seed>"; nothing stored means a character seeded by the person's id,
 * so everyone has one from day one. Pure; tested.
 */

export type Avatar = { kind: "emoji"; emoji: string } | { kind: "char"; seed: string };

/** The emojis people can pick from. */
export const AVATAR_EMOJIS = [
  "🦊", "🐼", "🐯", "🦁", "🐸", "🐙", "🦄", "🐧",
  "🐨", "🐰", "🦉", "🐳", "🐝", "🦋", "🐢", "🐬",
  "🌸", "🌻", "🌈", "⭐", "🔥", "⚡", "🎯", "🚀",
  "🎨", "🎧", "🎮", "📚", "🧠", "💡", "🏆", "☕",
] as const; // prettier-ignore

const SEED = /^[A-Za-z0-9_-]{1,64}$/;

export function isAvatarSeed(seed: string): boolean {
  return SEED.test(seed);
}

/** A saved value is valid when it's one of the emojis, or a character seed. */
export function isValidAvatar(value: string): boolean {
  if (value.startsWith("emoji:"))
    return (AVATAR_EMOJIS as readonly string[]).includes(value.slice(6));
  if (value.startsWith("char:")) return isAvatarSeed(value.slice(5));
  return false;
}

/** What to show for a person: their choice, else a character from their id. */
export function avatarFor(value: string | null | undefined, personId: string): Avatar {
  if (value && isValidAvatar(value))
    return value.startsWith("emoji:")
      ? { kind: "emoji", emoji: value.slice(6) }
      : { kind: "char", seed: value.slice(5) };
  return { kind: "char", seed: personId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "pulse" };
}
