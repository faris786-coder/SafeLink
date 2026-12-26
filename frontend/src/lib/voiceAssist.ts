export type VoiceLanguage = "en" | "ur";

const STORAGE_KEY = "safelink.voiceSettings";

export interface VoiceSettings {
  language: VoiceLanguage;
  rate: number; // 0.5 - 1.5, Web Speech API's normal range
  vibrationEnabled: boolean;
}

function defaultSettings(uiLanguage: string): VoiceSettings {
  return { language: uiLanguage === "ur" ? "ur" : "en", rate: 0.95, vibrationEnabled: true };
}

/** Voice language is a real, independent setting (not just mirroring the UI
 *  language) - a clinic worker might run the UI in English but want spoken
 *  readouts in Urdu for a colleague, or vice versa. */
export function getVoiceSettings(uiLanguage: string): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings(uiLanguage);
    return { ...defaultSettings(uiLanguage), ...JSON.parse(raw) };
  } catch {
    return defaultSettings(uiLanguage);
  }
}

export function setVoiceSettings(partial: Partial<VoiceSettings>, uiLanguage: string): VoiceSettings {
  const next = { ...getVoiceSettings(uiLanguage), ...partial };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function speak(text: string, uiLanguage: string): void {
  if (!("speechSynthesis" in window)) return;
  const settings = getVoiceSettings(uiLanguage);
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = settings.language === "ur" ? "ur-PK" : "en-US";
  utter.rate = settings.rate;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
  if (settings.vibrationEnabled) navigator.vibrate?.(60);
}
