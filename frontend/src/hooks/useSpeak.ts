import { useTranslation } from "react-i18next";

/** Reads text aloud via the Web Speech API - works in Android's WebView with no native plugin. */
export function useSpeak() {
  const { i18n } = useTranslation();

  return (text: string) => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = i18n.language === "ur" ? "ur-PK" : "en-US";
    utter.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };
}
