import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { signStockReport } from "../lib/cryptoChain";
import type { MatchResult, Node, StockItemRead, StockItemType, StockStatus } from "../types";

export function useNodes() {
  return useQuery({
    queryKey: ["nodes"],
    queryFn: async () => (await api.get<Node[]>("/nodes")).data,
  });
}

export function useNodeStock(nodeId: string | undefined) {
  return useQuery({
    queryKey: ["node-stock", nodeId],
    enabled: !!nodeId,
    queryFn: async () => (await api.get<StockItemRead[]>(`/nodes/${nodeId}/stock`)).data,
  });
}

export function useMatchStock(item: StockItemType | "", coords: { lat: number; lng: number } | null) {
  return useQuery({
    queryKey: ["stock-match", item, coords],
    enabled: !!item,
    queryFn: async () => {
      const params: Record<string, string | number> = { item };
      if (coords) {
        params.lat = coords.lat;
        params.lng = coords.lng;
      }
      return (await api.get<MatchResult[]>("/stock/match", { params })).data;
    },
  });
}

export function useReportStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nodeId: string;
      item: StockItemType;
      status: StockStatus;
      note?: string;
      customLabel?: string;
    }) => {
      const signed = await signStockReport(input.nodeId, input.item, input.status, input.note, input.customLabel);
      const resp = await api.put<StockItemRead>(`/nodes/${input.nodeId}/stock/${input.item}`, {
        status: input.status,
        note: input.note || null,
        custom_label: input.customLabel || null,
        ...signed,
      });
      return resp.data;
    },
    // Optimistic update: the status pill flips the instant you tap it, before
    // the server confirms - rolled back automatically on failure.
    onMutate: async (variables) => {
      const key = ["node-stock", variables.nodeId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<StockItemRead[]>(key);

      queryClient.setQueryData<StockItemRead[]>(key, (old = []) => {
        const now = new Date().toISOString();
        const sameItem = (i: StockItemRead) =>
          i.item === variables.item && (i.custom_label ?? null) === (variables.customLabel ?? null);
        const existing = old.find(sameItem);
        const optimistic: StockItemRead = {
          id: existing?.id ?? `optimistic-${variables.item}-${variables.customLabel ?? ""}`,
          node_id: variables.nodeId,
          item: variables.item,
          custom_label: variables.customLabel ?? existing?.custom_label ?? null,
          status: variables.status,
          note: variables.note ?? existing?.note ?? null,
          reported_by: existing?.reported_by ?? null,
          updated_at: now,
        };
        return existing ? old.map((i) => (sameItem(i) ? optimistic : i)) : [...old, optimistic];
      });

      return { previous, key };
    },
    onError: (_err, _variables, context) => {
      if (context) queryClient.setQueryData(context.key, context.previous);
    },
    onSettled: (_data, _err, variables) => {
      queryClient.invalidateQueries({ queryKey: ["node-stock", variables.nodeId] });
      queryClient.invalidateQueries({ queryKey: ["stock-match"] });
    },
  });
}
