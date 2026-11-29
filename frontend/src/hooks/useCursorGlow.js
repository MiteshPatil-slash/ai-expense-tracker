import { useCallback } from "react";
import { prefersReducedMotion } from "../utils/motionHelpers";

/**
 * Updates CSS custom properties (--mouse-x, --mouse-y) on glass cards
 * for the cursor-following glossy highlight.
 */
export function useCursorGlow() {
  return useCallback((event) => {
    if (prefersReducedMotion()) return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
    card.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
  }, []);
}
