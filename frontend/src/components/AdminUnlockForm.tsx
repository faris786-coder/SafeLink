import { useState } from "react";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth";
import type { User } from "../types";

/** Shown on the Admin tab to any logged-in user who isn't admin yet. Unlike
 *  courier/clinic self-promotion, this works from any current role - it's
 *  meant so the app's own owner can always regain admin on their account,
 *  not a general privilege-escalation path for arbitrary viewers. */
export function AdminUnlockForm() {
  const setUser = useAuthStore((s) => s.setUser);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const resp = await api.post<User>("/auth/verify-admin", { passphrase });
      setUser(resp.data);
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Incorrect passphrase"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-sm p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-md dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-2 text-center font-serif text-xl font-semibold text-brand-700 dark:text-brand-400">
          Admin Access
        </h2>
        <p className="mb-4 text-center text-sm text-gray-500">Enter the admin passphrase to unlock this screen.</p>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            type="password"
            autoFocus
            placeholder="Passphrase"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            className="min-h-[48px] rounded-lg border border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading || !passphrase}
            className="min-h-[48px] rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-60"
          >
            {loading ? "Checking..." : "Unlock Admin"}
          </button>
        </form>
      </div>
    </div>
  );
}
