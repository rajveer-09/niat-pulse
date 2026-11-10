// NIAT Pulse · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Pulse by NxtWave
import { createCn } from "cn/config";

/**
 * Class merging that knows our custom text sizes (globals.css `--text-*`). Without this, `cn()`
 * reads `text-small` or `text-kpi` as a colour and drops it when a real colour follows.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["hero", "greeting", "section", "card-title", "body", "small", "kpi"] },
      ],
    },
  },
});
