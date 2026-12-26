export interface EmergencyNumberEntry {
  label: string;
  number: string;
}

export interface EmergencyNumbers {
  countryCode: string;
  entries: EmergencyNumberEntry[];
}

const UNIVERSAL: EmergencyNumberEntry = { label: "Universal (GSM)", number: "112" };

const BY_COUNTRY: Record<string, EmergencyNumberEntry[]> = {
  PK: [
    { label: "Rescue 1122", number: "1122" },
    { label: "Police", number: "15" },
    { label: "Edhi Ambulance", number: "115" },
  ],
  US: [{ label: "Emergency", number: "911" }],
  CA: [{ label: "Emergency", number: "911" }],
  GB: [{ label: "Emergency", number: "999" }],
  IN: [
    { label: "Ambulance", number: "102" },
    { label: "Police", number: "100" },
    { label: "Fire", number: "101" },
  ],
  AU: [{ label: "Emergency", number: "000" }],
};

export function detectCountryCode(): string {
  try {
    const region = new Intl.Locale(navigator.language).region;
    if (region) return region;
  } catch {
    // fall through to the language-tag heuristic below
  }
  const parts = navigator.language.split("-");
  return (parts[1] || "").toUpperCase();
}

export function getEmergencyNumbers(countryCode: string = detectCountryCode()): EmergencyNumbers {
  const entries = BY_COUNTRY[countryCode] ?? [];
  const hasUniversal = entries.some((e) => e.number === UNIVERSAL.number);
  return { countryCode, entries: hasUniversal ? entries : [...entries, UNIVERSAL] };
}
