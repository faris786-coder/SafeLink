import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminUnlockForm } from "../components/AdminUnlockForm";
import { api } from "../lib/api";
import { useMyLocation } from "../hooks/useMyLocation";
import { useNodes } from "../hooks/useStock";
import { useAuthStore } from "../store/auth";
import type { AuditEntry, Node, User, UserRole, VerifyChainResponse } from "../types";

const ROLES: UserRole[] = ["viewer", "courier", "clinic", "admin"];

export function AdminPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin = currentUser?.role === "admin";
  const { data: users, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await api.get<User[]>("/users")).data,
    enabled: isAdmin,
  });
  const nodesQuery = useNodes();
  const { data: auditLog } = useQuery({
    queryKey: ["audit-log"],
    queryFn: async () => (await api.get<AuditEntry[]>("/audit")).data,
    enabled: isAdmin,
  });
  const [verifyResult, setVerifyResult] = useState<VerifyChainResponse | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [name, setName] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function verifyChain() {
    setVerifying(true);
    try {
      setVerifyResult((await api.get<VerifyChainResponse>("/audit/verify")).data);
    } finally {
      setVerifying(false);
    }
  }

  async function changeRole(userId: string, role: UserRole) {
    await api.patch(`/users/${userId}/role`, { role });
    queryClient.invalidateQueries({ queryKey: ["users"] });
  }

  async function createNode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post<Node>("/nodes", {
        name,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        contact_phone: phone || null,
      });
      setName("");
      setLat("");
      setLng("");
      setPhone("");
      queryClient.invalidateQueries({ queryKey: ["nodes"] });
    } catch (err: unknown) {
      setError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed");
    }
  }

  const myLocation = useMyLocation(false);
  useEffect(() => {
    if (myLocation.position) {
      setLat(myLocation.position[0].toFixed(6));
      setLng(myLocation.position[1].toFixed(6));
    }
  }, [myLocation.position]);

  if (!isAdmin) {
    return <AdminUnlockForm />;
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-4 font-serif text-lg font-semibold">{t("admin.title")}</h2>
        <h3 className="mb-2 text-sm font-bold uppercase text-gray-500">{t("admin.users")}</h3>
        {isLoading && <p>{t("common.loading")}</p>}
        <table className="w-full text-sm">
          <tbody>
            {users?.map((u) => (
              <tr key={u.id} className="border-b border-gray-100 dark:border-gray-800">
                <td className="py-2">{u.email}</td>
                <td className="py-2 text-right">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value as UserRole)}
                    className="rounded border border-gray-300 p-1 dark:border-gray-700 dark:bg-gray-800"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h3 className="mb-3 text-sm font-bold uppercase text-gray-500">Mesh Nodes</h3>
        <ul className="mb-3 text-sm">
          {nodesQuery.data?.map((n) => (
            <li key={n.id} className="border-b border-gray-100 py-1.5 dark:border-gray-800">
              {n.name} <span className="tabular-nums text-gray-500">({n.lat.toFixed(3)}, {n.lng.toFixed(3)})</span>
            </li>
          ))}
        </ul>
        <form onSubmit={createNode} className="flex flex-col gap-2">
          <input
            placeholder="Hospital / clinic name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <div className="flex gap-2">
            <input
              placeholder="Latitude"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              required
              className="w-1/2 rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
            />
            <input
              placeholder="Longitude"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              required
              className="w-1/2 rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
            />
          </div>
          <button
            type="button"
            onClick={myLocation.request}
            disabled={myLocation.loading}
            className="self-start text-xs font-bold text-brand-700 dark:text-brand-400 disabled:opacity-50"
          >
            {myLocation.loading ? "Locating..." : "Use my current location"}
          </button>
          {myLocation.error && <p className="text-xs text-red-600">{myLocation.error}</p>}
          <input
            placeholder="Contact phone (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="rounded-lg bg-brand-700 p-2 text-sm font-bold text-white">
            Register Node
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h3 className="mb-3 text-sm font-bold uppercase text-gray-500">Audit Log</h3>

        <button
          onClick={verifyChain}
          disabled={verifying}
          className="mb-3 w-full rounded-lg bg-gray-800 p-2 text-sm font-bold text-white disabled:opacity-60 dark:bg-gray-700"
        >
          {verifying ? "Verifying..." : "VERIFY CHAIN"}
        </button>

        {verifyResult && (
          <p
            className={
              "mb-3 rounded-lg p-3 text-sm font-bold " +
              (verifyResult.intact
                ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
                : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300")
            }
          >
            {verifyResult.intact
              ? <>✅ Chain intact. <span className="tabular-nums">{verifyResult.record_count}</span> records.</>
              : <>❌ Chain broken at record #<span className="tabular-nums">{verifyResult.broken_at_seq}</span>.</>}
          </p>
        )}

        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="text-gray-500">
              <tr>
                <th className="pb-1.5">Time</th>
                <th className="pb-1.5">Node</th>
                <th className="pb-1.5">Item</th>
                <th className="pb-1.5">Status</th>
                <th className="pb-1.5">Device</th>
                <th className="pb-1.5">Hash</th>
              </tr>
            </thead>
            <tbody>
              {auditLog?.map((e) => (
                <tr key={e.seq} className="border-t border-gray-100 dark:border-gray-800">
                  <td className="py-1.5">{new Date(e.timestamp).toLocaleString()}</td>
                  <td className="py-1.5">{e.node_id.slice(0, 8)}</td>
                  <td className="py-1.5 font-sans">{e.item}</td>
                  <td className="py-1.5 font-sans">{e.status}</td>
                  <td className="py-1.5 text-gray-400">{e.device_id ? e.device_id.slice(0, 8) : "—"}</td>
                  <td className="py-1.5 font-mono text-gray-400">{e.hash.slice(0, 10)}...</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
