import { useState } from "react";
import { useCreateAlert } from "../hooks/useAlerts";
import { useMyLocation } from "../hooks/useMyLocation";
import { useNodes } from "../hooks/useStock";
import { getEmergencyNumbers } from "../lib/emergencyNumbers";
import { haversineKm } from "../lib/geo";
import { SafetyDrawer } from "./SafetyDrawer";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export function EmergencyButton() {
  const { position } = useMyLocation(true);
  const nodesQuery = useNodes();
  const createAlert = useCreateAlert();
  const [result, setResult] = useState<"sent" | "queued" | "failed" | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const localNumber = getEmergencyNumbers().entries[0];

  const nearest = (() => {
    const candidates = (nodesQuery.data ?? []).filter((n) => n.contact_phone);
    if (candidates.length === 0) return null;
    if (!position) return candidates[0];
    return candidates.reduce((closest, n) => {
      const d = haversineKm(position[0], position[1], n.lat, n.lng);
      const closestD = haversineKm(position[0], position[1], closest.lat, closest.lng);
      return d < closestD ? n : closest;
    });
  })();

  async function broadcastEmergency() {
    Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    try {
      const { queued } = await createAlert.mutateAsync({
        location: position ? `Lat ${position[0].toFixed(4)}, Lng ${position[1].toFixed(4)}` : "Location unknown",
        resource: "EMERGENCY — immediate assistance needed",
        status: "DEPLETED",
        description: "Sent via one-tap Emergency button.",
      });
      // queued:true means it only made it into local IndexedDB, not out to
      // the mesh yet - telling the user "broadcast (checkmark)" either way would
      // claim success on the exact failure mode this app exists to survive.
      setResult(queued ? "queued" : "sent");
      Haptics.notification({ type: queued ? NotificationType.Warning : NotificationType.Success }).catch(() => {});
    } catch {
      // useCreateAlert already falls back to the offline queue on a failed
      // network request - this catch only fires if that queueing itself
      // throws (e.g. IndexedDB unavailable/full), so the user must still
      // know their SOS did not go anywhere.
      setResult("failed");
    }
    setTimeout(() => setResult(null), 5000);
  }

  return (
    <>
      <div
        className="fixed right-4 z-30 flex flex-col items-end gap-2"
        style={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
      >
        {result === "sent" && (
          <div
            role="status"
            className="stagger-item rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white shadow-lg"
          >
            Emergency alert broadcast ✓
          </div>
        )}
        {result === "queued" && (
          <div
            role="status"
            className="stagger-item rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white shadow-lg"
          >
            Saved — no connection yet, will send the moment one's reached
          </div>
        )}
        {result === "failed" && (
          <div
            role="alert"
            className="stagger-item rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white shadow-lg"
          >
            Couldn't save the alert — call {localNumber?.label ?? "emergency services"} directly
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSafetyOpen(true)}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-lg text-gray-700 shadow-lg dark:bg-gray-800 dark:text-gray-200"
            aria-label="Safety: emergency numbers, share location, medical ID, first aid"
            title="Safety"
          >
            ℹ️
          </button>
          {nearest && (
            <a
              href={`tel:${nearest.contact_phone}`}
              onClick={() => Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-800 text-lg text-white shadow-lg dark:bg-gray-700"
              aria-label={`Call ${nearest.name}`}
              title={`Call ${nearest.name}`}
            >
              📞
            </a>
          )}
          <a
            href={localNumber ? `tel:${localNumber.number}` : undefined}
            onClick={() => Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {})}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-2xl text-white shadow-lg transition-transform active:scale-90"
            aria-label={localNumber ? `Call ${localNumber.label} (${localNumber.number})` : "Emergency"}
            title={localNumber ? `Call ${localNumber.label}` : undefined}
          >
            🆘
          </a>
        </div>
        <button
          onClick={broadcastEmergency}
          disabled={createAlert.isPending}
          className="rounded-full bg-gray-900/80 px-3 py-1.5 text-[10px] font-bold text-white shadow-md disabled:opacity-60 dark:bg-gray-700/80"
        >
          {createAlert.isPending ? "Broadcasting..." : "Also broadcast to mesh"}
        </button>
      </div>
      <SafetyDrawer open={safetyOpen} onClose={() => setSafetyOpen(false)} position={position} />
    </>
  );
}
