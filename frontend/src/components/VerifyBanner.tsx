import { useState } from "react";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth";
import type { User } from "../types";

/** Shown to logged-in viewers so they can self-promote to courier/clinic with a shared passphrase. */
export function VerifyBanner() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [mode, setMode] = useState<"courier" | "clinic" | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!user || user.role !== "viewer") return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mode) return;
    setError(null);
    setLoading(true);
    try {
      const resp = await api.post<User>(`/auth/verify-${mode}`, { passphrase });
      setUser(resp.data);
      setMode(null);
      setPassphrase("");
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
          "Incorrect passphrase"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-900 dark:bg-brand-950">
      <p className="mb-2 text-sm font-bold text-brand-900 dark:text-brand-200">
        Only verified people can report or carry stock data.
      </p>
      {!mode ? (
        <div className="flex gap-2 text-sm">
          <button onClick={() => setMode("courier")} className="rounded-lg bg-brand-700 px-3 py-1.5 text-white">
            I'm a courier
          </button>
          <button onClick={() => setMode("clinic")} className="rounded-lg bg-brand-700 px-3 py-1.5 text-white">
            I'm clinic staff
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <input
            type="password"
            autoFocus
            placeholder="Enter passphrase"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-60"
          >
            Verify
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
