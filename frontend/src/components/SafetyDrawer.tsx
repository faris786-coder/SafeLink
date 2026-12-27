import { useEffect, useState } from "react";
import { useDialogA11y } from "../hooks/useDialogA11y";
import { getEmergencyNumbers } from "../lib/emergencyNumbers";
import { FIRST_AID_TOPICS } from "../lib/firstAidGuide";
import { fetchNearbyFacilities, type HealthFacility } from "../lib/healthFacilities";
import { getMedicalId, hasMedicalId } from "../lib/medicalId";
import { nearestOf } from "../lib/nearestFacility";
import { externalNavUrl } from "../lib/osrm";

interface Props {
  open: boolean;
  onClose: () => void;
  position: [number, number] | null;
}

type Tab = "numbers" | "medical" | "firstaid";

/** Offline SOS companion: local emergency numbers, a one-tap way to share
 *  live GPS, this device's Digital Medical ID, and a static First-Aid
 *  Quick Guide - none of it needs a network connection to work. */
export function SafetyDrawer({ open, onClose, position }: Props) {
  const [tab, setTab] = useState<Tab>("numbers");
  const [openTopic, setOpenTopic] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [facilities, setFacilities] = useState<HealthFacility[]>([]);
  const [facilitiesError, setFacilitiesError] = useState(false);
  const numbers = getEmergencyNumbers();
  const medicalId = getMedicalId();

  useEffect(() => {
    if (!open || !position) return;
    let cancelled = false;
    fetchNearbyFacilities(position[0], position[1])
      .then((result) => {
        if (cancelled) return;
        setFacilities(result);
        setFacilitiesError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFacilitiesError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, position]);

  const nearestEmergency = nearestOf(facilities, position, (f) => f.emergency === true);
  const nearestHospital = nearestOf(facilities, position, (f) => f.category === "hospital");

  async function shareLocation() {
    const text = position
      ? `My location: https://www.openstreetmap.org/?mlat=${position[0]}&mlon=${position[1]}#map=16/${position[0]}/${position[1]}`
      : "I need help but my location is unavailable.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "My location", text });
        return;
      } catch {
        // user cancelled or share failed - fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareStatus("Copied to clipboard - paste it into a message.");
    } catch {
      setShareStatus(text);
    }
  }

  const dialogRef = useDialogA11y(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Safety"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-t-2xl border-t border-gray-200 bg-white shadow-lg dark:border-gray-800 dark:bg-gray-900"
        style={{ animation: "page-in 220ms var(--ease-spring) both" }}
      >
        <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-gray-300 dark:bg-gray-700" />
        <div className="flex shrink-0 items-center justify-between px-5 pt-3">
          <h2 className="font-serif text-lg font-semibold">Safety</h2>
          <button onClick={onClose} className="min-h-[48px] min-w-[48px] text-xl text-gray-500" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex shrink-0 gap-2 px-5 pb-2 pt-1">
          {([
            ["numbers", "Numbers"],
            ["medical", "Medical ID"],
            ["firstaid", "First Aid"],
          ] as [Tab, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={
                "min-h-[44px] flex-1 rounded-lg border text-sm font-semibold " +
                (tab === key
                  ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                  : "border-gray-200 text-gray-500 dark:border-gray-800")
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {tab === "numbers" && (
            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={shareLocation}
                className="min-h-[48px] w-full rounded-lg bg-brand-700 text-sm font-bold text-white"
              >
                📍 Share My Location
              </button>
              {shareStatus && <p className="text-xs text-gray-500">{shareStatus}</p>}

              {(nearestEmergency || nearestHospital) && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950">
                  <p className="text-xs font-bold uppercase text-red-700 dark:text-red-400">
                    {nearestEmergency ? "Nearest Verified Emergency Facility" : "Nearest Hospital (emergency status unverified)"}
                  </p>
                  <p className="mt-1 text-sm font-bold">{(nearestEmergency ?? nearestHospital)!.facility.name}</p>
                  <p className="text-xs tabular-nums text-gray-500">
                    {(nearestEmergency ?? nearestHospital)!.distanceKm.toFixed(1)} km away
                  </p>
                  <a
                    href={externalNavUrl((nearestEmergency ?? nearestHospital)!.facility.lat, (nearestEmergency ?? nearestHospital)!.facility.lng)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 flex min-h-[40px] items-center justify-center rounded-lg bg-red-600 text-xs font-bold text-white"
                  >
                    Navigate There
                  </a>
                </div>
              )}
              {facilitiesError && !nearestEmergency && !nearestHospital && (
                <p role="alert" className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Couldn't look up nearby facilities right now - use "Share My Location" above or call your
                  local emergency number directly.
                </p>
              )}

              <p className="mt-1 text-xs font-bold uppercase text-gray-500">
                Local Emergency Numbers {numbers.countryCode && `(${numbers.countryCode})`}
              </p>
              <div className="flex flex-col gap-2">
                {numbers.entries.map((e) => (
                  <a
                    key={e.number}
                    href={`tel:${e.number}`}
                    className="flex min-h-[48px] items-center justify-between rounded-lg border border-gray-200 px-3 dark:border-gray-800"
                  >
                    <span className="font-semibold">{e.label}</span>
                    <span className="font-bold tabular-nums text-brand-700 dark:text-brand-400">{e.number}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {tab === "medical" && (
            <div className="flex flex-col gap-2 pt-2 text-sm">
              {!hasMedicalId(medicalId) ? (
                <p className="text-gray-500">
                  No Medical ID set up yet. Add it in Settings so responders can see it here offline.
                </p>
              ) : (
                <>
                  {medicalId.bloodType && (
                    <div className="flex justify-between border-b border-gray-100 py-2 dark:border-gray-800">
                      <span className="text-gray-500">Blood type</span>
                      <span className="font-bold">{medicalId.bloodType}</span>
                    </div>
                  )}
                  {medicalId.allergies && (
                    <div className="border-b border-gray-100 py-2 dark:border-gray-800">
                      <span className="text-gray-500">Allergies</span>
                      <p className="font-semibold">{medicalId.allergies}</p>
                    </div>
                  )}
                  {medicalId.medications && (
                    <div className="border-b border-gray-100 py-2 dark:border-gray-800">
                      <span className="text-gray-500">Medications</span>
                      <p className="font-semibold">{medicalId.medications}</p>
                    </div>
                  )}
                  {medicalId.conditions && (
                    <div className="py-2">
                      <span className="text-gray-500">Conditions</span>
                      <p className="font-semibold">{medicalId.conditions}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "firstaid" && (
            <div className="flex flex-col gap-2 pt-2">
              {FIRST_AID_TOPICS.map((topic) => {
                const isOpen = openTopic === topic.id;
                return (
                  <div key={topic.id} className="rounded-lg border border-gray-200 dark:border-gray-800">
                    <button
                      onClick={() => setOpenTopic(isOpen ? null : topic.id)}
                      className="flex min-h-[48px] w-full items-center gap-2 px-3 text-left font-bold"
                    >
                      <span className="text-lg">{topic.icon}</span>
                      {topic.title}
                    </button>
                    {isOpen && (
                      <ol className="stagger-item list-decimal flex-col gap-1 border-t border-gray-100 px-8 py-3 text-sm dark:border-gray-800">
                        {topic.steps.map((step, i) => (
                          <li key={i} className="py-0.5">
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
