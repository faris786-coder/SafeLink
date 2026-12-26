const STORAGE_KEY = "safelink.medicalId";

export interface MedicalId {
  bloodType: string;
  allergies: string;
  medications: string;
  conditions: string;
}

const EMPTY: MedicalId = { bloodType: "", allergies: "", medications: "", conditions: "" };

/** Deliberately local-only (never sent to the backend) - this is sensitive
 *  personal health information, and the only consumer that needs it is
 *  this same device's own SOS/Safety screen. */
export function getMedicalId(): MedicalId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function setMedicalId(id: MedicalId): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(id));
}

export function hasMedicalId(id: MedicalId): boolean {
  return Object.values(id).some((v) => v.trim().length > 0);
}
