import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api } from "../lib/api";
import type { User, UserRole } from "../types";

const ROLES: UserRole[] = ["viewer", "courier", "clinic", "admin"];

export function AdminPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await api.get<User[]>("/users")).data,
  });

  async function changeRole(userId: string, role: UserRole) {
    await api.patch(`/users/${userId}/role`, { role });
    queryClient.invalidateQueries({ queryKey: ["users"] });
  }

  return (
    <div className="mx-auto max-w-2xl p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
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
    </div>
  );
}
