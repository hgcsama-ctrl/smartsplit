import { useEffect, useState } from "react";

const KEY = "smartsplit:demo";

/**
 * Global "Demo mode" — toggled with backslash `\`.
 * Adds a `demo` class to <body> so CSS can hide chrome (pitch strip,
 * sample picker, debug toggles, reset button) for clean screen recording.
 * State persists across reloads so the recording survives a refresh.
 */
export function useDemoModeHotkey(onToggle?: (on: boolean) => void) {
  const [on, setOn] = useState<boolean>(() => localStorage.getItem(KEY) === "1");

  // Apply class on mount + every change.
  useEffect(() => {
    document.body.classList.toggle("demo", on);
    localStorage.setItem(KEY, on ? "1" : "0");
  }, [on]);

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      // Only trigger when not typing into an input/textarea/contenteditable.
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === "\\") {
        e.preventDefault();
        setOn((prev) => {
          const next = !prev;
          onToggle?.(next);
          return next;
        });
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onToggle]);

  return on;
}
