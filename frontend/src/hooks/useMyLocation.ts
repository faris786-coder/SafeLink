import { Geolocation } from "@capacitor/geolocation";
import { useCallback, useEffect, useState } from "react";

/**
 * Plain `navigator.geolocation` doesn't reliably prompt for permission inside
 * Capacitor's Android WebView - the Geolocation plugin properly triggers the
 * native runtime permission dialog instead.
 */
export function useMyLocation(auto = true) {
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const request = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const perm = await Geolocation.requestPermissions();
      if (perm.location !== "granted" && perm.coarseLocation !== "granted") {
        setError("Location permission denied");
        return;
      }
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
      setPosition([pos.coords.latitude, pos.coords.longitude]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not get location");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auto) request();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { position, error, loading, request };
}
