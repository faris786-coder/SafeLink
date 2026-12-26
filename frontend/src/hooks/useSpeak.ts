import { useTranslation } from "react-i18next";
import { speak } from "../lib/voiceAssist";

/** Reads text aloud via the Web Speech API, using the user's Voice & Alerts
 *  settings (language/rate/vibration) rather than hardcoded defaults. */
export function useSpeak() {
  const { i18n } = useTranslation();
  return (text: string) => speak(text, i18n.language);
}
