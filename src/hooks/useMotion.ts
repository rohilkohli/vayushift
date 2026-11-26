"use client";
import { useCallback, useEffect, useState } from "react";

export const MOTION_STORAGE_KEY = "vayushift-motion";

/** `?motion=paused|running` (a shareable link) beats the saved choice. Storage can be blocked, so it is guarded. */
function initialChoice(): string | null {
  const asked = new URLSearchParams(globalThis.location.search).get("motion");
  if (asked === "paused" || asked === "running") return asked;
  try {
    return localStorage.getItem(MOTION_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Pause control for the moving sky (WCAG 2.2.2: content that moves on its own for more than five seconds needs a way
 * to stop it). Sets data-motion on <html>; globals.css freezes every sky animation. People whose device asks for
 * reduced motion already get a still sky; this is for everyone else. The choice is remembered in this browser only.
 */
export function useMotion() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setPaused(initialChoice() === "paused");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (paused) root.dataset.motion = "paused";
    else delete root.dataset.motion;
  }, [paused]);

  const toggle = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MOTION_STORAGE_KEY, next ? "paused" : "running");
      } catch {
        // not remembered; still applied for this visit
      }
      return next;
    });
  }, []);

  return { paused, toggle };
}
