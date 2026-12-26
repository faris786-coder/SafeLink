import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { EmergencyButton } from "./components/EmergencyButton";
import { NavBar } from "./components/NavBar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useAccessibility } from "./hooks/useAccessibility";
import { ensureDeviceRegistered } from "./lib/cryptoChain";
import { AdminPage } from "./pages/AdminPage";
import { CourierPage } from "./pages/CourierPage";
import { LoginPage } from "./pages/LoginPage";
import { MapPage } from "./pages/MapPage";
import { MeshStatusPage } from "./pages/MeshStatusPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ReportStockPage } from "./pages/ReportStockPage";
import { SettingsPage } from "./pages/SettingsPage";
import { useAuthStore } from "./store/auth";

export default function App() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  useAccessibility();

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
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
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
