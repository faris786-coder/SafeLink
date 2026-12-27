import type { FacilityCategory, HealthFacility } from "./healthFacilities";

const SYNONYMS: Record<FacilityCategory, string[]> = {
  hospital: ["hospital", "hospitals", "government hospital", "private hospital", "emergency hospital"],
  clinic: ["clinic", "clinics"],
  doctors: ["doctor", "doctors", "physician"],
  pharmacy: ["pharmacy", "pharmacies", "medical store", "chemist"],
  laboratory: ["lab", "laboratory", "diagnostic", "diagnostics", "imaging"],
  blood_bank: ["blood bank", "blood donation", "blood"],
  dentist: ["dentist", "dental"],
  optometrist: ["eye", "optometrist", "optician"],
};

/** Simple keyword matching, not a real NLP parser - handles queries like
 *  "pharmacy near me", "nearest clinic", "dental clinics nearby" by
 *  substring-matching the facility name and category synonyms. Doesn't
 *  attempt to parse "open now" since OSM opening_hours coverage is too
 *  sparse to answer that reliably without risking a wrong confident answer. */
export function matchesQuery(facility: HealthFacility, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (facility.name.toLowerCase().includes(q)) return true;
  return SYNONYMS[facility.category].some((s) => q.includes(s) || s.includes(q));
}
