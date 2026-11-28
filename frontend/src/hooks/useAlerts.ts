import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { getDeviceId } from "../lib/device";
import { getQueuedAlerts, queueAlert } from "../lib/offlineQueue";
import type { Alert, AlertStatus } from "../types";

export function useAlerts(search: string, status: AlertStatus | "" ) {
  return useQuery({
    queryKey: ["alerts", search, status],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (status) params.status = status;
      const resp = await api.get<Alert[]>("/alerts", { params });
      return resp.data;
    },
  });
}

interface NewAlertInput {
  location: string;
  resource: string;
  status: AlertStatus;
  description?: string;
}

function buildClientAlert(input: NewAlertInput): Alert {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    location: input.location,
    resource: input.resource,
    status: input.status,
    description: input.description || null,
    lat: null,
    lng: null,
    created_by: null,
    origin_device_id: getDeviceId(),
    is_deleted: false,
    created_at: now,
    updated_at: now,
  };
}

export function useCreateAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: NewAlertInput): Promise<{ queued: boolean; alert: Alert }> => {
      if (!navigator.onLine) {
        const alert = buildClientAlert(input);
        await queueAlert(alert);
        return { queued: true, alert };
      }
      try {
        const resp = await api.post<Alert>("/alerts", {
          ...input,
          origin_device_id: getDeviceId(),
        });
        return { queued: false, alert: resp.data };
      } catch {
        // Request failed even though the browser thinks it's online (flaky connection) —
        // fall back to the same offline queue so the alert still isn't lost.
        const alert = buildClientAlert(input);
        await queueAlert(alert);
        return { queued: true, alert };
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function useDeleteAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (alertId: string) => {
      await api.delete(`/alerts/${alertId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });
}

export function usePendingQueueCount() {
  return useQuery({
    queryKey: ["offline-queue-count"],
    queryFn: async () => (await getQueuedAlerts()).length,
    refetchInterval: 5000,
  });
}
