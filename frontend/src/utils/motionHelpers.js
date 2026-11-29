/**
 * Shared motion helpers for SpendWise AI.
 * Ready for real data connections without displaying fake values.
 */

export function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly animates a numeric value from 0 to targetValue using easeOutExpo.
 * Not called with fake values; connect to real summary/chart totals later.
 */
export function animateCountUp(element, targetValue, duration = 900, prefix = "₹", suffix = "") {
  if (!element || typeof targetValue !== "number") return;

  if (prefersReducedMotion() || duration <= 0) {
    element.textContent = `${prefix}${targetValue.toLocaleString("en-IN")}${suffix}`;
    return;
  }

  const startTime = performance.now();
  const easeOutExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const current = Math.round(targetValue * easeOutExpo(progress));
    element.textContent = `${prefix}${current.toLocaleString("en-IN")}${suffix}`;
    if (progress < 1) {
      requestAnimationFrame(tick);
    }
  }

  requestAnimationFrame(tick);
}

/**
 * Smoothly crossfades a skeleton placeholder out and real content in.
 */
export function swapSkeletonToContent(skeletonEl, contentEl) {
  if (!skeletonEl || !contentEl) return;

  if (prefersReducedMotion()) {
    skeletonEl.hidden = true;
    contentEl.hidden = false;
    return;
  }

  skeletonEl.classList.add("is-crossfading-out");
  skeletonEl.addEventListener(
    "transitionend",
    () => {
      skeletonEl.hidden = true;
      contentEl.hidden = false;
      contentEl.classList.add("is-crossfading-in");
    },
    { once: true }
  );
}
