import { useEffect, useRef } from "react";

/**
 * Accessible modal hook: traps Tab focus, closes on Escape, locks body scroll,
 * and restores focus to the trigger element when closed.
 */
export function useFocusTrap(isOpen, onClose) {
  const containerRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    document.body.classList.add("modal-open");

    const dialog = containerRef.current;
    const getFocusable = () =>
      dialog
        ? Array.from(
            dialog.querySelectorAll(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];

    const timer = setTimeout(() => {
      getFocusable()[0]?.focus();
    }, 60);

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "Tab") {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("modal-open");
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  return containerRef;
}
