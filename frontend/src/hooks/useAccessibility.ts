import { useCallback, useEffect, useState } from "react";

export type TextScale = "normal" | "large" | "xlarge";
const SCALE_FACTOR: Record<TextScale, string> = { normal: "1", large: "1.15", xlarge: "1.3" };

const SCALE_KEY = "safelink.textScale";
const CONTRAST_KEY = "safelink.highContrast";

function applyAccessibility(scale: TextScale, highContrast: boolean) {
  document.documentElement.style.setProperty("--text-scale", SCALE_FACTOR[scale]);
  document.documentElement.classList.toggle("high-contrast", highContrast);
}

export function useAccessibility() {
  const [textScale, setTextScaleState] = useState<TextScale>(
    () => (localStorage.getItem(SCALE_KEY) as TextScale) || "normal"
  );
  const [highContrast, setHighContrastState] = useState<boolean>(
    () => localStorage.getItem(CONTRAST_KEY) === "true"
  );

  useEffect(() => {
    applyAccessibility(textScale, highContrast);
  }, [textScale, highContrast]);

  const setTextScale = useCallback((next: TextScale) => {
    localStorage.setItem(SCALE_KEY, next);
    setTextScaleState(next);
  }, []);

  const setHighContrast = useCallback((next: boolean) => {
    localStorage.setItem(CONTRAST_KEY, String(next));
    setHighContrastState(next);
  }, []);

  return { textScale, setTextScale, highContrast, setHighContrast };
}
