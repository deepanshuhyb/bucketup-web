import type {
  ApiErrorBody,
  GeneratePlanRequest,
  PantryStaplesResponse,
  PlanResponse,
  RefreshWeekRequest,
  RegionalIngredientsResponse,
  RegionsResponse,
  RunItBackRequest,
  SwapPlanRequest,
} from "@/types/generated";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:8080";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      // Fallback to HTTP status message
    }
    throw new ApiClientError(
      res.status,
      body?.code ?? "http_error",
      body?.message ?? `Request failed with status ${res.status}`,
    );
  }

  return (await res.json()) as T;
}

export const apiClient = {
  getRegions: () => requestJson<RegionsResponse>("/api/v1/regions"),
  getPantryStaples: (regionId: string) =>
    requestJson<PantryStaplesResponse>(
      `/api/v1/pantry-staples?region_id=${encodeURIComponent(regionId)}`,
    ),
  getRegionalIngredients: (regionId: string) =>
    requestJson<RegionalIngredientsResponse>(
      `/api/v1/ingredients?region_id=${encodeURIComponent(regionId)}`,
    ),
  generatePlan: (payload: GeneratePlanRequest) =>
    requestJson<PlanResponse>("/api/v1/plan/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  swapPlan: (payload: SwapPlanRequest) =>
    requestJson<PlanResponse>("/api/v1/plan/swap", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runItBack: (payload: RunItBackRequest) =>
    requestJson<PlanResponse>("/api/v1/plan/run-it-back", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  refreshWeek: (payload: RefreshWeekRequest) =>
    requestJson<PlanResponse>("/api/v1/plan/refresh-week", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
