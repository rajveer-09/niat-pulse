// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

import { Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export interface ShareCardImage {
  url: string;
  blob: Blob;
  fileName: string;
}

/** The share card preview with Download, Share (phones) and Copy image. */
export function ShareCardDialog({
  open,
  onOpenChange,
  card,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: ShareCardImage | null;
}) {
  const file = card ? new File([card.blob], card.fileName, { type: "image/png" }) : null;
  const canShareFile =
    !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({
        files: [file],
        title: "NIAT Campuswise Calendar",
        text: "Every campus, every day.",
      });
    } catch {
      /* the person closed the share sheet */
    }
  };
  const copy = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": card.blob })]);
      toast.success("Card copied. Paste it into WhatsApp or anywhere.");
    } catch {
      toast.error("This browser can't copy images. Download it instead.");
    }
  };

  const btn =
    "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 font-bold no-underline transition-transform hover:-translate-y-0.5";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] gap-4 border-overlay/10 bg-surface p-5">
        <DialogTitle className="font-display text-[1.375rem] font-black tracking-[-0.02em]">
          Share card
        </DialogTitle>
        <DialogDescription className="-mt-2 text-ink-2">
          Today on NIAT Campuswise Calendar, ready for WhatsApp or Instagram.
        </DialogDescription>
        <div className="overflow-hidden rounded-2xl border border-overlay/10 bg-black/30">
          {card ? (
            // A generated image (blob URL); next/image has nothing to optimise here
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.url}
              alt="Share card: today's activities across NIAT campuses"
              className="block aspect-[4/5] w-full"
            />
          ) : (
            <div className="grid aspect-[4/5] place-items-center text-ink-3" role="status">
              Making your card…
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {card && (
            <a
              href={card.url}
              download={card.fileName}
              className={`${btn} bg-[#E11D48] text-white hover:bg-[#EF2D57]`}
            >
              <Download aria-hidden className="size-4.5" /> Download
            </a>
          )}
          {canShareFile && (
            <button
              type="button"
              onClick={share}
              className={`${btn} border border-overlay/15 bg-overlay/5 text-ink`}
            >
              <Share2 aria-hidden className="size-4.5" /> Share
            </button>
          )}
          {card && (
            <button
              type="button"
              onClick={copy}
              className={`${btn} border border-overlay/15 bg-overlay/5 text-ink`}
            >
              <Copy aria-hidden className="size-4.5" /> Copy image
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
