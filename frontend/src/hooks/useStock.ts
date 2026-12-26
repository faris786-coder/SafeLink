import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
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
    }) => {
      const resp = await api.put<StockItemRead>(`/nodes/${input.nodeId}/stock/${input.item}`, {
        status: input.status,
        note: input.note || null,
      });
      return resp.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["node-stock", variables.nodeId] });
      queryClient.invalidateQueries({ queryKey: ["stock-match"] });
    },
  });
}
