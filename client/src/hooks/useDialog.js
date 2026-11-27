import { useEffect, useRef } from "react";

// Shared behaviour for modals/drawers: Esc closes the top-most one, body scroll is locked,
// focus moves inside (and is restored on close), Tab stays inside the dialog.
const stack = []; // open dialogs, last = top-most
let lockCount = 0;

export default function useDialog(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const id = Symbol("dialog");
    stack.push(id);
    const previous = document.activeElement;

    if (lockCount++ === 0) document.body.style.overflow = "hidden";
    // Focus the first control (e.g. search input), otherwise the dialog itself
    const el = ref.current;
    (el?.querySelector("[autofocus], input, button, select") || el)?.focus();

    const onKey = (e) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && el) {
        const items = [...el.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
          (n) => !n.disabled && n.offsetParent !== null
        );
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
      if (--lockCount === 0) document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, []);

  return ref;
}
