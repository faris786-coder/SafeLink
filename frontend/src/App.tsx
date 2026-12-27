import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { EmergencyButton } from "./components/EmergencyButton";
import { NavBar } from "./components/NavBar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useAccessibility } from "./hooks/useAccessibility";
import { useAutoSmsFallback } from "./hooks/useAutoSmsFallback";
import { ensureDeviceRegistered } from "./lib/cryptoChain";
import { CourierPage } from "./pages/CourierPage";
import { LoginPage } from "./pages/LoginPage";
import { MapPage } from "./pages/MapPage";
import { MeshStatusPage } from "./pages/MeshStatusPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ReportStockPage } from "./pages/ReportStockPage";
import { useAuthStore } from "./store/auth";

// Admin (virtualized audit log, user management) and Settings (large form
// surface) are lazy-loaded - most sessions on a low-RAM device never visit
// either, so there's no reason to parse/compile them on initial load.
const AdminPage = lazy(() => import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

export default function App() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  useAccessibility();
  useAutoSmsFallback();

  // Generates (once) and registers this device's signing identity as soon
  // as there's a logged-in session to register it against - so by the time
  // anyone taps SIGN & BROADCAST, registration has already had a chance to
  // land instead of racing the first report.
  useEffect(() => {
    if (user) ensureDeviceRegistered();
  }, [user]);
  return (
    <div className="min-h-screen bg-gray-50 pb-16 dark:bg-gray-950">
      <NavBar />
      {user && location.pathname !== "/map" && <EmergencyButton />}
      <main key={location.pathname} className="page-enter">
        <Routes>
          <Route path="/" element={<MeshStatusPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/new"
            element={
              <ProtectedRoute roles={["admin", "clinic"]}>
                <ReportStockPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sync"
            element={
              <ProtectedRoute roles={["admin", "clinic", "courier"]}>
                <CourierPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <Suspense fallback={null}>
                  <AdminPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Suspense fallback={null}>
                  <SettingsPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
  );
}
