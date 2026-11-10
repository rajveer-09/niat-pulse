"use client";

import { Toaster as Sonner } from "sonner";

/** Toasts after every change, with Undo for 5 seconds (§6.6). The app is dark only. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      theme="dark"
      duration={5000}
      offset={{ bottom: 88 }}
      mobileOffset={{ bottom: 88 }}
      toastOptions={{ classNames: { toast: "font-sans text-body", actionButton: "font-medium" } }}
    />
  );
}
