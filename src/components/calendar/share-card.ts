// NIAT Pulse · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Pulse by NxtWave
/**
 * Draws a share card (1080 × 1350, the portrait size WhatsApp and Instagram use) on a canvas, in the
 * live design: maroon stage, NIAT shield, LIVE line, the two-line headline, stats, today's list.
 * Everything comes from the page's own data, so nothing is sent anywhere.
 */
import { NIAT_SHIELD_PATH } from "@/components/brand";
import type { Category } from "@/domain/types";
import type { ShareCardModel } from "@/features/calendar/share-card";

const W = 1080;
const H = 1350;
const PAD = 72;
const CATEGORY_COLOUR: Record<Category, string> = {
  academic: "#60A5FA",
  cocurricular: "#A78BFA",
  extracurricular: "#F472B6",
  holiday: "#2DD4BF",
};

type Ctx = CanvasRenderingContext2D;

function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function glow(g: Ctx, x: number, y: number, r: number, colour: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Shortens text with "…" until it fits. */
function fit(g: Ctx, text: string, max: number) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** The largest font size (down to `min`) at which the text fits on one line. */
function fitSize(
  g: Ctx,
  text: string,
  font: (px: number) => string,
  start: number,
  min: number,
  max: number,
) {
  let px = start;
  g.font = font(px);
  while (px > min && g.measureText(text).width > max) {
    px -= 4;
    g.font = font(px);
  }
  return px;
}

function fontVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export async function renderShareCard(
  model: ShareCardModel,
  link: string,
): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const display = fontVar("--font-satoshi", "system-ui, sans-serif");
  const body = fontVar("--font-inter", "system-ui, sans-serif");
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;

  // Stage: maroon to near-black, two glows, a faint grid, the outlined NIAT
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#300C15");
  bg.addColorStop(0.55, "#140608");
  bg.addColorStop(1, "#0B0A0B");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  glow(g, 160, 140, 640, "rgba(225,29,72,0.18)");
  g.strokeStyle = "rgba(255,255,255,0.04)";
  g.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 760);
    g.stroke();
  }
  for (let y = 0; y <= 760; y += 60) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.font = `900 400px ${display}`;
  g.strokeStyle = "rgba(255,255,255,0.05)";
  g.lineWidth = 2;
  g.strokeText("NIAT", 30, H - 40);

  // Brand: shield tile, name
  const tile = g.createLinearGradient(PAD, PAD, PAD + 96, PAD + 96);
  tile.addColorStop(0, "#E11D48");
  tile.addColorStop(1, "#7F1018");
  g.fillStyle = tile;
  roundRect(g, PAD, PAD, 96, 96, 26);
  g.fill();
  g.save();
  const s = 54 / 56;
  g.translate(PAD + (96 - 44.211 * s) / 2, PAD + (96 - 56 * s) / 2);
  g.scale(s, s);
  g.beginPath();
  g.rect(0, 0, 44.211, 56);
  g.clip();
  g.fillStyle = "#FFFFFF";
  g.fill(new Path2D(NIAT_SHIELD_PATH));
  g.restore();
  g.fillStyle = "#FFFFFF";
  g.font = `900 46px ${display}`;
  g.fillText("NIAT Pulse", PAD + 120, PAD + 46);
  g.fillStyle = "rgba(255,255,255,0.62)";
  g.font = `500 25px ${body}`;
  g.fillText("NxtWave of Innovation in Advanced Technologies", PAD + 120, PAD + 84);

  // LIVE pill + date line
  const lineY = 236;
  g.fillStyle = "#E11D48";
  roundRect(g, PAD, lineY, 122, 46, 23);
  g.fill();
  g.fillStyle = "#FFFFFF";
  g.beginPath();
  g.arc(PAD + 26, lineY + 23, 6, 0, Math.PI * 2);
  g.fill();
  g.font = `800 24px ${body}`;
  g.fillText("LIVE", PAD + 42, lineY + 32);
  g.fillStyle = "#FB7185";
  g.font = `700 25px ${body}`;
  g.fillText(fit(g, model.eyebrow.toUpperCase(), W - PAD * 2 - 146), PAD + 146, lineY + 32);

  // Headline: white, then the gradient
  const headline = (px: number) => `900 ${px}px ${display}`;
  const max = W - PAD * 2;
  const px = Math.min(
    fitSize(g, model.title[0], headline, 124, 64, max),
    fitSize(g, model.title[1], headline, 124, 64, max),
  );
  g.font = headline(px);
  g.fillStyle = "#FFFFFF";
  g.fillText(fit(g, model.title[0], max), PAD - 4, 300 + px);
  const sheen = g.createLinearGradient(PAD, 0, PAD + 640, 0);
  sheen.addColorStop(0, "#FB7185");
  sheen.addColorStop(0.5, "#FB7185");
  sheen.addColorStop(1, "#FB7185");
  g.fillStyle = sheen;
  g.fillText(fit(g, model.title[1], max), PAD - 4, 300 + px * 2);

  // Stats
  const statsY = 616;
  const gap = 20;
  const n = model.stats.length;
  const bw = (W - PAD * 2 - gap * (n - 1)) / n;
  model.stats.forEach((st, i) => {
    const x = PAD + i * (bw + gap);
    g.fillStyle = "rgba(255,255,255,0.055)";
    roundRect(g, x, statsY, bw, 150, 28);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.1)";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#FFFFFF";
    g.font = `900 76px ${display}`;
    g.fillText(String(st.value), x + 28, statsY + 86);
    g.fillStyle = "rgba(255,255,255,0.65)";
    g.font = `500 26px ${body}`;
    g.fillText(fit(g, st.label, bw - 56), x + 28, statsY + 126);
  });

  // Today's list
  let y = 822;
  g.fillStyle = "#FFFFFF";
  g.font = `700 36px ${display}`;
  g.fillText(model.items.length ? "Happening now" : "Nothing on today", PAD, y);
  y += 28;
  for (const item of model.items) {
    g.fillStyle = "rgba(255,255,255,0.045)";
    roundRect(g, PAD, y, W - PAD * 2, 64, 20);
    g.fill();
    g.fillStyle = CATEGORY_COLOUR[item.category];
    roundRect(g, PAD + 22, y + 13, 7, 38, 4);
    g.fill();
    g.fillStyle = "#FFFFFF";
    g.font = `700 29px ${body}`;
    const placeW = 300;
    g.fillText(fit(g, item.title, W - PAD * 2 - placeW - 70), PAD + 50, y + 42);
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.font = `500 24px ${body}`;
    g.textAlign = "right";
    g.fillText(fit(g, item.place, placeW), W - PAD - 24, y + 41);
    g.textAlign = "left";
    y += 74;
  }
  if (model.more > 0) {
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.font = `600 25px ${body}`;
    g.fillText(`+${model.more} more on the calendar`, PAD, y + 22);
  }

  // Footer
  g.strokeStyle = "rgba(255,255,255,0.1)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(PAD, H - 78);
  g.lineTo(W - PAD, H - 78);
  g.stroke();
  g.fillStyle = "#FB7185";
  g.font = `600 25px ${body}`;
  g.fillText(fit(g, link, 560), PAD, H - 34);
  g.textAlign = "right";
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.font = `700 25px ${body}`;
  g.fillText("Every campus, every day.", W - PAD, H - 34);
  g.textAlign = "left";
  return canvas;
}
