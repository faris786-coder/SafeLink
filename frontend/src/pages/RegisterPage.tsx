import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuthStore } from "../store/auth";

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post("/auth/register", { email, password });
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

  return (
    <div className="mx-auto mt-10 max-w-sm rounded-xl border border-gray-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900">
      <h2 className="mb-4 text-center font-serif text-xl font-semibold text-brand-700 dark:text-brand-400">
        {t("auth.registerTitle")}
      </h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input
          type="email"
          required
          placeholder={t("auth.email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder={t("auth.password")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-gray-300 p-3 dark:border-gray-700 dark:bg-gray-800"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-brand-700 p-3 font-bold text-white disabled:opacity-60"
        >
          {t("auth.submit")}
        </button>
      </form>
      <Link to="/login" className="mt-3 block text-center text-sm text-brand-700 dark:text-brand-400">
        {t("auth.haveAccount")}
      </Link>
    </div>
  );
}
