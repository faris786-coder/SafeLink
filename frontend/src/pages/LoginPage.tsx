import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth";
import type { UserRole } from "../types";

const LOCAL_ROLES: { value: UserRole; label: string }[] = [
  { value: "clinic", label: "Clinic" },
  { value: "courier", label: "Courier" },
  { value: "viewer", label: "Viewer" },
];

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const setLocalOperator = useAuthStore((s) => s.setLocalOperator);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showLocalSetup, setShowLocalSetup] = useState(false);
  const [localName, setLocalName] = useState("");
  const [localOrg, setLocalOrg] = useState("");
  const [localBadge, setLocalBadge] = useState("");
  const [localRole, setLocalRole] = useState<UserRole>("clinic");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const form = new URLSearchParams();
      form.set("username", email);
      form.set("password", password);
      const tokenResp = await api.post("/auth/login", form, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
      const meResp = await api.get("/auth/me", {
        headers: { Authorization: `Bearer ${tokenResp.data.access_token}` },
      });
      setSession(tokenResp.data, meResp.data);
      navigate("/");
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        t("common.error");
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  function startLocalOperator(e: React.FormEvent) {
    e.preventDefault();
    setLocalOperator({ full_name: localName, organization: localOrg, badge_id: localBadge, role: localRole });
    navigate("/");
  }

  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col gap-4 p-4">
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
        <h2 className="mb-4 text-center font-serif text-xl font-semibold text-brand-700 dark:text-brand-400">
          {t("auth.loginTitle")}
        </h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            placeholder={t("auth.email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[48px] rounded-lg border border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            type="password"
            required
            placeholder={t("auth.password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-[48px] rounded-lg border border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-60"
          >
            {t("auth.submit")}
          </button>
        </form>
        <Link to="/register" className="mt-3 block text-center text-sm text-brand-700 dark:text-brand-400">
          {t("auth.noAccount")}
        </Link>

        <div className="mt-4 flex flex-col gap-2">
          {["Google", "Apple", "Phone (OTP)"].map((label) => (
            <button
              key={label}
              type="button"
              disabled
              title="Requires a Google Cloud / Apple / SMS-gateway account to be configured for this app - not set up yet"
              className="min-h-[48px] w-full cursor-not-allowed rounded-lg border border-gray-200 p-3 text-sm font-semibold text-gray-400 dark:border-gray-800 dark:text-gray-600"
            >
              Continue with {label} · Coming soon
            </button>
          ))}
        </div>

        <div className="mb-3 mt-5 flex items-center gap-2 text-xs text-gray-400">
          <div className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
          or
          <div className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
        </div>

        {!showLocalSetup ? (
          <button
            onClick={() => setShowLocalSetup(true)}
            className="min-h-[48px] w-full rounded-lg border border-gray-200 p-3 text-sm font-bold text-gray-700 dark:border-gray-800 dark:text-gray-200"
          >
            📴 Continue Offline as Local Node Operator
          </button>
        ) : (
          <form onSubmit={startLocalOperator} className="flex flex-col gap-2">
            <p className="text-xs text-gray-500">
              No internet needed - this profile stays on this device. You can still queue and carry data; it
              syncs once this phone reaches a real account or a node.
            </p>
            <input
              placeholder="Full name"
              value={localName}
              onChange={(e) => setLocalName(e.target.value)}
              required
              className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
            />
            <input
              placeholder="Hospital / Clinic / Org"
              value={localOrg}
              onChange={(e) => setLocalOrg(e.target.value)}
              className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
            />
            <input
              placeholder="Badge / License ID (optional)"
              value={localBadge}
              onChange={(e) => setLocalBadge(e.target.value)}
              className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
            />
            <div className="flex gap-2">
              {LOCAL_ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setLocalRole(r.value)}
                  className={
                    "min-h-[48px] flex-1 rounded-lg border text-sm font-semibold " +
                    (localRole === r.value
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
                      : "border-gray-200 text-gray-500 dark:border-gray-800")
                  }
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button type="submit" className="min-h-[48px] rounded-lg bg-gray-800 p-3 font-bold text-white dark:bg-gray-700">
              Start Local Session
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
