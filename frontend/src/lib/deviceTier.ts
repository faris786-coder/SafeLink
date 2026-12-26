/**
 * Classifies this device so the map/UI can scale down gracefully on old or
 * low-RAM hardware instead of just being slow or crashing - and lets the
 * user manually override the guess from Settings (Auto/High/Battery Saver).
 */

export type PerformanceMode = "auto" | "high" | "battery-saver";
export type DeviceTier = "high" | "battery-saver";

export interface DeviceCapabilities {
  hardwareConcurrency: number;
  deviceMemoryGb: number | null; // Chrome-only; null elsewhere, don't penalize for it
  webgl1: boolean;
  webgl2: boolean;
  prefersReducedMotion: boolean;
}

const MODE_STORAGE_KEY = "safelink.performanceMode";

function detectWebGL(contextId: "webgl" | "webgl2"): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!canvas.getContext(contextId);
  } catch {
    return false;
  }
}

let cached: DeviceCapabilities | null = null;

export function getDeviceCapabilities(): DeviceCapabilities {
  if (cached) return cached;
  const nav = navigator as Navigator & { deviceMemory?: number };
  cached = {
    hardwareConcurrency: navigator.hardwareConcurrency || 2,
    deviceMemoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    webgl1: detectWebGL("webgl"),
    webgl2: detectWebGL("webgl2"),
    prefersReducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  };
  return cached;
}

function classify(caps: DeviceCapabilities): DeviceTier {
  if (caps.prefersReducedMotion) return "battery-saver";
  if (!caps.webgl1 && !caps.webgl2) return "battery-saver";
  if (caps.deviceMemoryGb !== null && caps.deviceMemoryGb < 2) return "battery-saver";
  if (caps.hardwareConcurrency < 4) return "battery-saver";
  return "high";
}

export function getPerformanceModeOverride(): PerformanceMode {
  const stored = localStorage.getItem(MODE_STORAGE_KEY);
  return stored === "high" || stored === "battery-saver" ? stored : "auto";
}

export function setPerformanceModeOverride(mode: PerformanceMode): void {
  localStorage.setItem(MODE_STORAGE_KEY, mode);
  applyTierClass();
}

export function getEffectiveTier(): DeviceTier {
  const override = getPerformanceModeOverride();
  if (override !== "auto") return override;
  return classify(getDeviceCapabilities());
}

/** Toggles a body class so plain CSS can disable backdrop-filter/blur (slow
 *  on old Adreno/Mali GPUs) without every component needing to read this
 *  module directly. Call once at startup and again after a manual override. */
export function applyTierClass(): void {
  const tier = getEffectiveTier();
  document.documentElement.classList.toggle("tier-battery-saver", tier === "battery-saver");
}
