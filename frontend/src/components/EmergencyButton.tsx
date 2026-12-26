import { useState } from "react";
import { useCreateAlert } from "../hooks/useAlerts";
import { useMyLocation } from "../hooks/useMyLocation";
import { useNodes } from "../hooks/useStock";
import { haversineKm } from "../lib/geo";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export function EmergencyButton() {
  const { position } = useMyLocation(true);
  const nodesQuery = useNodes();
  const createAlert = useCreateAlert();
  const [sent, setSent] = useState(false);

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
    await createAlert.mutateAsync({
      location: position ? `Lat ${position[0].toFixed(4)}, Lng ${position[1].toFixed(4)}` : "Location unknown",
      resource: "EMERGENCY — immediate assistance needed",
      status: "DEPLETED",
      description: "Sent via one-tap Emergency button.",
    });
    setSent(true);
    Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    setTimeout(() => setSent(false), 5000);
  }

  return (
    <div
      className="fixed right-4 z-30 flex flex-col items-end gap-2"
      style={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
    >
      {sent && (
        <div className="stagger-item rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white shadow-lg">
          Emergency alert broadcast ✓
        </div>
      )}
      <div className="flex items-center gap-2">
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
        <button
          onClick={broadcastEmergency}
          disabled={createAlert.isPending}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-2xl text-white shadow-lg transition-transform active:scale-90 disabled:opacity-60"
          aria-label="Broadcast emergency alert"
        >
          🆘
        </button>
      </div>
    </div>
  );
}
