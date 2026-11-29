import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../utils/motionHelpers";

/**
 * Adds .is-visible once when the element enters the viewport.
 */
export function useScrollReveal(delayMs = 0) {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const el = ref.current;
    if (!el || isVisible) return undefined;

    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  return {
    ref,
    revealClass: isVisible ? "is-visible" : "",
    revealStyle: { "--stagger-delay": `${delayMs}ms` }
  };
}
