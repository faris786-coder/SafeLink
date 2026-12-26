import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../lib/api";
import { useNodes } from "../hooks/useStock";
import type { Node, User, UserRole } from "../types";

const ROLES: UserRole[] = ["viewer", "courier", "clinic", "admin"];

export function AdminPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await api.get<User[]>("/users")).data,
  });
  const nodesQuery = useNodes();

  const [name, setName] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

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

  function useMyLocation() {
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude.toFixed(6));
      setLng(pos.coords.longitude.toFixed(6));
    });
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-4 text-lg font-bold">{t("admin.title")}</h2>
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
            <li key={n.id} className="border-b border-gray-100 py-1 dark:border-gray-800">
              {n.name} ({n.lat.toFixed(3)}, {n.lng.toFixed(3)})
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
            onClick={useMyLocation}
            className="self-start text-xs font-bold text-brand-700 dark:text-brand-400"
          >
            Use my current location
          </button>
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
    </div>
  );
}
