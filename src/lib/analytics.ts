"use client";

export type FunnelEvent =
  | "wizard_step_completed"
  | "plan_generated"
  | "budget_reality_check_shown"
  | "meal_swapped"
  | "price_overridden"
  | "item_checked"
  | "whatsapp_exported"
  | "store_link_clicked";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.replace(/\/$/, "") ?? "https://us.i.posthog.com";

function getAnonymousDistinctId(): string {
  if (typeof window === "undefined") return "ssr";
  const key = "bucketup_anon_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `anon_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}

export function trackEvent(
  event: FunnelEvent,
  properties?: Record<string, string | number | boolean>,
): void {
  if (typeof window === "undefined") return;
  if (!POSTHOG_KEY) return;

  const payload = {
    api_key: POSTHOG_KEY,
    event,
    distinct_id: getAnonymousDistinctId(),
    properties: {
      $current_url: window.location.href,
      ...properties,
    },
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon(`${POSTHOG_HOST}/capture/`, body);
    } else {
      void fetch(`${POSTHOG_HOST}/capture/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
  } catch {
    // Analytics must never block or throw in user flows
  }
}
