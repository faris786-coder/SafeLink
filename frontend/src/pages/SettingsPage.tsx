import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { TextScale } from "../hooks/useAccessibility";
import { useAccessibility } from "../hooks/useAccessibility";
import { isAutoSmsEnabled, setAutoSmsEnabled } from "../hooks/useAutoSmsFallback";
import { useMyLocation } from "../hooks/useMyLocation";
import { useTheme, type ThemeMode } from "../hooks/useTheme";
import { api } from "../lib/api";
import { getDeviceId } from "../lib/device";
import { getPublicKeyForExport } from "../lib/cryptoChain";
import { getEmergencyNumbers } from "../lib/emergencyNumbers";
import { getMedicalId, setMedicalId } from "../lib/medicalId";
import { clearMapCache, formatBytes, getStorageUsage, refreshOfflineMapData } from "../lib/offlineMapCache";
import {
  getEffectiveTier,
  getPerformanceModeOverride,
  setPerformanceModeOverride,
  type PerformanceMode,
} from "../lib/deviceTier";
import { getVoiceSettings, setVoiceSettings, type VoiceLanguage } from "../lib/voiceAssist";
import { useAuthStore } from "../store/auth";
import type { User } from "../types";

const APP_VERSION = "2.1.0";

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-md dark:border-gray-800 dark:bg-gray-900">
      <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">{title}</h3>
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={
            "min-h-[48px] flex-1 rounded-lg border px-2 text-sm font-semibold transition-colors " +
            (value === opt.value
              ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-400"
              : "border-gray-200 text-gray-500 dark:border-gray-800")
          }
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, logout, setUser, isLocalOperator } = useAuthStore();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const { textScale, setTextScale, highContrast, setHighContrast } = useAccessibility();
  const myLocation = useMyLocation(false);

  const [profile, setProfile] = useState({
    full_name: user?.full_name ?? "",
    phone: user?.phone ?? "",
    organization: user?.organization ?? "",
    badge_id: user?.badge_id ?? "",
    emergency_contact: user?.emergency_contact ?? "",
  });
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const [exportedKey, setExportedKey] = useState<string | null>(null);

  const [perfMode, setPerfMode] = useState<PerformanceMode>(getPerformanceModeOverride());
  const effectiveTier = getEffectiveTier();

  const [storageUsage, setStorageUsage] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);
  const [mapRefreshStatus, setMapRefreshStatus] = useState<string | null>(null);
  const [mapRefreshing, setMapRefreshing] = useState(false);

  const [voice, setVoice] = useState(getVoiceSettings(i18n.language));
  const [medicalId, setMedicalIdState] = useState(getMedicalId());
  const [medicalIdSaved, setMedicalIdSaved] = useState(false);
  const [autoSms, setAutoSms] = useState(isAutoSmsEnabled());

  const emergencyNumbers = getEmergencyNumbers();

  function saveMedicalId(e: React.FormEvent) {
    e.preventDefault();
    setMedicalId(medicalId);
    setMedicalIdSaved(true);
    setTimeout(() => setMedicalIdSaved(false), 3000);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    try {
      if (isLocalOperator && user) {
        // No backend account to PATCH - this profile only ever lived locally.
        setUser({ ...user, ...profile });
      } else {
        const resp = await api.patch<User>("/auth/me", profile);
        setUser(resp.data);
      }
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err: unknown) {
      setProfileError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to save");
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation don't match");
      return;
    }
    try {
      await api.post("/auth/change-password", { current_password: currentPassword, new_password: newPassword });
      setPasswordSaved(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err: unknown) {
      setPasswordError((err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to change password");
    }
  }

  async function exportKey() {
    setExportedKey((await getPublicKeyForExport()) ?? "No key generated yet on this device");
  }

  function changePerfMode(mode: PerformanceMode) {
    setPerformanceModeOverride(mode);
    setPerfMode(mode);
  }

  async function loadStorageUsage() {
    setStorageUsage(await getStorageUsage());
  }

  async function doRefreshMapData() {
    setMapRefreshing(true);
    setMapRefreshStatus(null);
    try {
      await myLocation.request();
      const pos = myLocation.position;
      if (!pos) {
        setMapRefreshStatus("Couldn't get your location - try again with location enabled.");
        return;
      }
      const result = await refreshOfflineMapData(pos[0], pos[1]);
      setMapRefreshStatus(`Cached ${result.tilesCached} map tile(s) for this area.`);
      await loadStorageUsage();
    } finally {
      setMapRefreshing(false);
    }
  }

  async function doClearMapCache() {
    await clearMapCache();
    setMapRefreshStatus("Map cache cleared.");
    await loadStorageUsage();
  }

  function updateVoice(partial: Partial<typeof voice>) {
    const next = setVoiceSettings(partial, i18n.language);
    setVoice(next);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 pb-24">
      <h2 className="font-serif text-xl font-semibold">Settings</h2>

      {/* Account & Security */}
      <SectionCard title="Account & Security">
        <form onSubmit={saveProfile} className="flex flex-col gap-2">
          <input
            placeholder="Full name"
            value={profile.full_name}
            onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            placeholder="Phone number"
            value={profile.phone}
            onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            placeholder="Hospital / Clinic affiliation"
            value={profile.organization}
            onChange={(e) => setProfile((p) => ({ ...p, organization: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            placeholder="Badge / License ID"
            value={profile.badge_id}
            onChange={(e) => setProfile((p) => ({ ...p, badge_id: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            placeholder="Emergency contact"
            value={profile.emergency_contact}
            onChange={(e) => setProfile((p) => ({ ...p, emergency_contact: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          {profileError && <p className="text-sm text-red-600">{profileError}</p>}
          {profileSaved && <p className="text-sm font-bold text-green-700 dark:text-green-400">Profile saved.</p>}
          <button type="submit" className="min-h-[48px] rounded-lg bg-brand-700 p-2 text-sm font-bold text-white">
            Save Profile
          </button>
        </form>

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        {isLocalOperator ? (
          <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500 dark:bg-gray-800">
            This is a local-only profile with no password - it never leaves this device.
          </p>
        ) : (
        <form onSubmit={savePassword} className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase text-gray-500">Change Password</p>
          <input
            type="password"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            type="password"
            placeholder="New password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          {newPassword.length > 0 && (
            <div className="flex gap-1">
              {[8, 12, 16].map((threshold) => (
                <span
                  key={threshold}
                  className={
                    "h-1 flex-1 rounded-full " +
                    (newPassword.length >= threshold ? "bg-green-500" : "bg-gray-200 dark:bg-gray-700")
                  }
                />
              ))}
            </div>
          )}
          {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
          {passwordSaved && <p className="text-sm font-bold text-green-700 dark:text-green-400">Password changed.</p>}
          <button type="submit" className="min-h-[48px] rounded-lg bg-gray-800 p-2 text-sm font-bold text-white dark:bg-gray-700">
            Change Password
          </button>
        </form>
        )}

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase text-gray-500">Node Identity</p>
          <p className="font-mono text-xs text-gray-500">Device: {getDeviceId().slice(0, 12)}</p>
          <button
            onClick={exportKey}
            className="min-h-[48px] rounded-lg border border-gray-200 p-2 text-sm font-semibold dark:border-gray-800"
          >
            Export Node Key (backup)
          </button>
          {exportedKey && <p className="break-all font-mono text-[10px] text-gray-500">{exportedKey}</p>}
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="min-h-[48px] rounded-lg border border-red-200 p-2 text-sm font-bold text-red-600 dark:border-red-900"
          >
            {t("nav.logout")}
          </button>
        </div>
      </SectionCard>

      {/* Appearance & Accessibility */}
      <SectionCard title="Appearance & Accessibility">
        <p className="mb-2 text-xs font-semibold text-gray-500">Theme</p>
        <SegmentedControl<ThemeMode>
          value={themeMode}
          onChange={setThemeMode}
          options={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
            { value: "system", label: "System" },
          ]}
        />

        <p className="mb-2 mt-4 text-xs font-semibold text-gray-500">Text Scale</p>
        <SegmentedControl<TextScale>
          value={textScale}
          onChange={setTextScale}
          options={[
            { value: "normal", label: "Normal" },
            { value: "large", label: "Large" },
            { value: "xlarge", label: "Extra Large" },
          ]}
        />

        <label className="mt-4 flex min-h-[48px] items-center justify-between rounded-lg border border-gray-200 px-3 dark:border-gray-800">
          <span className="text-sm font-semibold">High Contrast</span>
          <input
            type="checkbox"
            checked={highContrast}
            onChange={(e) => setHighContrast(e.target.checked)}
            className="h-5 w-5"
          />
        </label>
      </SectionCard>

      {/* Map, Offline & Mesh Preferences */}
      <SectionCard title="Map, Offline & Mesh Preferences">
        <p className="mb-2 text-xs font-semibold text-gray-500">
          Performance / Graphics Mode <span className="text-gray-400">(detected: {effectiveTier})</span>
        </p>
        <SegmentedControl<PerformanceMode>
          value={perfMode}
          onChange={changePerfMode}
          options={[
            { value: "auto", label: "Auto" },
            { value: "high", label: "High" },
            { value: "battery-saver", label: "Battery Saver" },
          ]}
        />

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <p className="mb-2 text-xs font-bold uppercase text-gray-500">Offline Storage</p>
        <button
          onClick={loadStorageUsage}
          className="min-h-[48px] w-full rounded-lg border border-gray-200 p-2 text-sm font-semibold dark:border-gray-800"
        >
          {storageUsage
            ? `Using ${formatBytes(storageUsage.usageBytes)} of ${formatBytes(storageUsage.quotaBytes)}`
            : "Check storage usage"}
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={doRefreshMapData}
            disabled={mapRefreshing}
            className="min-h-[48px] rounded-lg bg-brand-700 p-2 text-sm font-bold text-white disabled:opacity-60"
          >
            {mapRefreshing ? "Downloading..." : "Refresh Map Data"}
          </button>
          <button
            onClick={doClearMapCache}
            className="min-h-[48px] rounded-lg bg-gray-800 p-2 text-sm font-bold text-white dark:bg-gray-700"
          >
            Clear Map Cache
          </button>
        </div>
        {mapRefreshStatus && <p className="mt-2 text-xs text-gray-500">{mapRefreshStatus}</p>}

        <hr className="my-4 border-gray-200 dark:border-gray-800" />

        <label className="flex min-h-[48px] items-center justify-between rounded-lg border border-gray-200 px-3 dark:border-gray-800">
          <span className="text-sm font-semibold">Auto-open SMS when offline</span>
          <input
            type="checkbox"
            checked={autoSms}
            onChange={(e) => {
              setAutoSmsEnabled(e.target.checked);
              setAutoSms(e.target.checked);
            }}
            className="h-5 w-5"
          />
        </label>
        <p className="mt-1.5 text-xs text-gray-500">
          The instant this device loses connectivity, automatically open your Messages app pre-filled with any
          queued stock report - you just tap Send once.
        </p>
      </SectionCard>

      {/* Voice & Alerts */}
      <SectionCard title="Voice & Alerts">
        <p className="mb-2 text-xs font-semibold text-gray-500">Voice Assist Language</p>
        <SegmentedControl<VoiceLanguage>
          value={voice.language}
          onChange={(language) => updateVoice({ language })}
          options={[
            { value: "en", label: "English" },
            { value: "ur", label: "اردو" },
          ]}
        />

        <p className="mb-2 mt-4 text-xs font-semibold text-gray-500">Speech Rate: {voice.rate.toFixed(2)}x</p>
        <input
          type="range"
          min={0.5}
          max={1.5}
          step={0.05}
          value={voice.rate}
          onChange={(e) => updateVoice({ rate: parseFloat(e.target.value) })}
          className="h-12 w-full"
        />

        <label className="mt-2 flex min-h-[48px] items-center justify-between rounded-lg border border-gray-200 px-3 dark:border-gray-800">
          <span className="text-sm font-semibold">Vibration Alerts</span>
          <input
            type="checkbox"
            checked={voice.vibrationEnabled}
            onChange={(e) => updateVoice({ vibrationEnabled: e.target.checked })}
            className="h-5 w-5"
          />
        </label>
      </SectionCard>

      {/* Digital Medical ID - local-only, never sent to the backend */}
      <SectionCard title="Digital Medical ID">
        <p className="mb-3 text-xs text-gray-500">
          Shown offline in the SOS Safety screen. Stays on this device only - never uploaded.
        </p>
        <form onSubmit={saveMedicalId} className="flex flex-col gap-2">
          <input
            placeholder="Blood type (e.g. O-)"
            value={medicalId.bloodType}
            onChange={(e) => setMedicalIdState((m) => ({ ...m, bloodType: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <textarea
            placeholder="Allergies"
            value={medicalId.allergies}
            onChange={(e) => setMedicalIdState((m) => ({ ...m, allergies: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <textarea
            placeholder="Current medications"
            value={medicalId.medications}
            onChange={(e) => setMedicalIdState((m) => ({ ...m, medications: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          <textarea
            placeholder="Medical conditions"
            value={medicalId.conditions}
            onChange={(e) => setMedicalIdState((m) => ({ ...m, conditions: e.target.value }))}
            className="min-h-[48px] rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-800"
          />
          {medicalIdSaved && <p className="text-sm font-bold text-green-700 dark:text-green-400">Saved.</p>}
          <button type="submit" className="min-h-[48px] rounded-lg bg-brand-700 p-2 text-sm font-bold text-white">
            Save Medical ID
          </button>
        </form>
      </SectionCard>

      {/* App Info & Support */}
      <SectionCard title="App Info & Support">
        <p className="text-sm text-gray-500">SafeLink v{APP_VERSION}</p>
        <hr className="my-3 border-gray-200 dark:border-gray-800" />
        <p className="mb-2 text-xs font-bold uppercase text-gray-500">
          Local Emergency Numbers {emergencyNumbers.countryCode && `(${emergencyNumbers.countryCode})`}
        </p>
        <div className="flex flex-col gap-1">
          {emergencyNumbers.entries.map((e) => (
            <div key={e.number} className="flex items-center justify-between text-sm">
              <span>{e.label}</span>
              <a href={`tel:${e.number}`} className="font-bold tabular-nums text-brand-700 dark:text-brand-400">
                {e.number}
              </a>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
