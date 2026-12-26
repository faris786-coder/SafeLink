import { IconClock, IconSignal, IconUsers } from "./icons";
import { timeAgo } from "../lib/time";

interface TelemetryHeaderProps {
  /** true once the node directory has loaded and at least one node is known. */
  active: boolean;
  /** How many hospital/clinic nodes this device currently knows about. */
  peerCount: number;
  /** This app relays over the open internet to a shared backend, or queues
   *  locally when offline for a courier to carry by hand later - there's no
   *  real device-to-device radio link, so the label says exactly that
   *  instead of claiming Bluetooth/Wi-Fi Direct that doesn't exist. */
  online: boolean;
  /** This device's own short id, so two phones comparing screens can tell
   *  which one is which. */
  localNodeId: string;
  /** Most recent stock report timestamp across every known node, if any. */
  lastSync: Date | null;
}

export function TelemetryHeader({ active, peerCount, online, localNodeId, lastSync }: TelemetryHeaderProps) {
  return (
    <div
      className={
        "mb-4 rounded-xl p-3.5 shadow-md " + (active ? "bg-green-600" : "bg-gray-700 dark:bg-gray-800")
      }
    >
      <div className="flex items-center gap-2 text-white">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {active && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/60" />
          )}
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
        </span>
        <span className="text-sm font-bold tracking-wide">{active ? "MESH ACTIVE" : "NO NODES IN RANGE"}</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/20 pt-3">
        <div className="flex flex-col gap-0.5 text-white/90">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-white/60">
            <IconUsers className="h-3 w-3" /> Peers
          </span>
          <span className="text-sm font-bold tabular-nums">{peerCount}</span>
        </div>
        <div className="flex flex-col gap-0.5 text-white/90">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-white/60">
            <IconSignal className="h-3 w-3" /> Transport
          </span>
          <span className="text-sm font-bold">{online ? "Internet" : "Local queue"}</span>
        </div>
        <div className="flex flex-col gap-0.5 text-white/90">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-white/60">
            <IconClock className="h-3 w-3" /> Last sync
          </span>
          <span className="text-sm font-bold tabular-nums">{lastSync ? timeAgo(lastSync) : "—"}</span>
        </div>
      </div>

      <p className="mt-2.5 border-t border-white/20 pt-2 text-[11px] font-mono text-white/70">
        This device: {localNodeId}
      </p>
    </div>
  );
}
