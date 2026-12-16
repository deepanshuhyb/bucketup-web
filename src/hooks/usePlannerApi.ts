"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  GeneratePlanRequest,
  RefreshWeekRequest,
  RunItBackRequest,
  SwapPlanRequest,
} from "@/types/generated";

export function useRegions() {
  return useQuery({
    queryKey: ["regions"],
    queryFn: apiClient.getRegions,
  });
}

export function usePantryStaples(regionId: string) {
  return useQuery({
    queryKey: ["pantry-staples", regionId],
    queryFn: () => apiClient.getPantryStaples(regionId),
    enabled: Boolean(regionId),
  });
}

export function useRegionalIngredients(regionId: string) {
  return useQuery({
    queryKey: ["regional-ingredients", regionId],
    queryFn: () => apiClient.getRegionalIngredients(regionId),
    enabled: Boolean(regionId),
  });
}

export function useGeneratePlan() {
  return useMutation({
    mutationFn: (payload: GeneratePlanRequest) => apiClient.generatePlan(payload),
  });
}

export function useSwapPlan() {
  return useMutation({
    mutationFn: (payload: SwapPlanRequest) => apiClient.swapPlan(payload),
  });
}

export function useRunItBack() {
  return useMutation({
    mutationFn: (payload: RunItBackRequest) => apiClient.runItBack(payload),
  });
}

export function useRefreshWeek() {
  return useMutation({
    mutationFn: (payload: RefreshWeekRequest) => apiClient.refreshWeek(payload),
  });
}
