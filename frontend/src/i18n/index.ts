import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import ur from "./locales/ur.json";

const LANG_KEY = "safelink.lang";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ur: { translation: ur },
  },
  lng: localStorage.getItem(LANG_KEY) || "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  localStorage.setItem(LANG_KEY, lng);
  document.documentElement.lang = lng;
  document.documentElement.dir = lng === "ur" ? "rtl" : "ltr";
});

document.documentElement.lang = i18n.language;
document.documentElement.dir = i18n.language === "ur" ? "rtl" : "ltr";

export default i18n;
