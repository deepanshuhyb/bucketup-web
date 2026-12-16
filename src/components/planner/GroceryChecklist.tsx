"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  PackageCheck,
  Pencil,
  Share2,
  Snowflake,
  ShoppingBasket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { computeLiveItemTotal } from "@/components/planner/StickyBudgetBar";
import { trackEvent } from "@/lib/analytics";
import { formatMinorUnits, majorToMinorUnits, minorToMajorUnits } from "@/lib/currency";
import { formatTripForWhatsApp } from "@/lib/exportWhatsapp";
import { formatQuantity } from "@/lib/units";
import { cn } from "@/lib/utils";
import type {
  IngredientCategory,
  PlanResponse,
  TripGroceryItemDto,
} from "@/types/generated";

const AISLE_LABELS: Record<IngredientCategory, string> = {
  produce: "Produce",
  protein: "Protein & Eggs",
  dairy: "Dairy & Chilled",
  dry_staple: "Dry Staples & Oils",
  spice: "Spices & Condiments",
};

const AISLE_ORDER: IngredientCategory[] = [
  "produce",
  "protein",
  "dairy",
  "dry_staple",
  "spice",
];

interface GroceryChecklistProps {
  plan: PlanResponse;
  checkedItems: Record<string, boolean>;
  priceOverrides: Record<string, number>;
  onToggleChecked: (tripIndex: number, ingredientId: string) => void;
  onSetPriceOverride: (storePackId: string, priceMinorUnits: number) => void;
}

export function GroceryChecklist({
  plan,
  checkedItems,
  priceOverrides,
  onToggleChecked,
  onSetPriceOverride,
}: GroceryChecklistProps) {
  const [selectedTripIdx, setSelectedTripIdx] = useState<number>(
    plan.trips[0]?.trip_index ?? 1,
  );
  const [editingItem, setEditingItem] = useState<TripGroceryItemDto | null>(null);
  const [editPackPrices, setEditPackPrices] = useState<Record<string, string>>({});
  const [copiedTrip, setCopiedTrip] = useState(false);

  const activeTrip =
    plan.trips.find((t) => t.trip_index === selectedTripIdx) ?? plan.trips[0];

  const currency = plan.currency_code;

  const groupedByAisle = useMemo(() => {
    if (!activeTrip) return [];
    const map = new Map<IngredientCategory, TripGroceryItemDto[]>();
    for (const item of activeTrip.items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return AISLE_ORDER.filter((cat) => (map.get(cat)?.length ?? 0) > 0).map((cat) => ({
      category: cat,
      label: AISLE_LABELS[cat],
      items: map.get(cat) ?? [],
    }));
  }, [activeTrip]);

  if (!activeTrip) return null;

  const tripLiveSubtotal = activeTrip.items.reduce(
    (sum, item) => sum + computeLiveItemTotal(item, priceOverrides),
    0,
  );

  const openPriceEditor = (item: TripGroceryItemDto) => {
    const initial: Record<string, string> = {};
    for (const pk of item.packs) {
      const effective = priceOverrides[pk.store_pack_id] ?? pk.unit_price_minor_units;
      initial[pk.store_pack_id] = String(minorToMajorUnits(effective));
    }
    setEditPackPrices(initial);
    setEditingItem(item);
  };

  const savePriceEditor = () => {
    if (!editingItem) return;
    for (const pk of editingItem.packs) {
      const raw = Number(editPackPrices[pk.store_pack_id]);
      if (Number.isFinite(raw) && raw > 0) {
        onSetPriceOverride(pk.store_pack_id, majorToMinorUnits(raw));
      }
    }
    trackEvent("price_overridden", { ingredient: editingItem.canonical_name });
    setEditingItem(null);
  };

  const handleCopyWhatsApp = async () => {
    const text = formatTripForWhatsApp(plan, activeTrip, priceOverrides);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTrip(true);
      trackEvent("whatsapp_exported", { method: "copy", trip_index: activeTrip.trip_index });
      setTimeout(() => setCopiedTrip(false), 2000);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    formatTripForWhatsApp(plan, activeTrip, priceOverrides),
  )}`;

  return (
    <div className="space-y-4">
      {/* Multi-Trip Selector */}
      {plan.trips.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {plan.trips.map((trip) => {
            const subtotal = trip.items.reduce(
              (s, i) => s + computeLiveItemTotal(i, priceOverrides),
              0,
            );
            const active = trip.trip_index === activeTrip.trip_index;
            return (
              <button
                key={trip.trip_index}
                type="button"
                onClick={() => setSelectedTripIdx(trip.trip_index)}
                className={cn(
                  "shrink-0 rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary/60",
                )}
              >
                <p className="text-xs font-bold">
                  Trip {trip.trip_index} · Days {trip.start_day}–{trip.end_day}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatMinorUnits(subtotal, currency)}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Trip Header */}
      <Card>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingBasket className="h-4 w-4 text-primary" />
                {activeTrip.label}
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tap items to check off · Tap price to override with local mart rate
              </p>
            </div>
            <span className="shrink-0 text-base font-bold text-primary">
              {formatMinorUnits(tripLiveSubtotal, currency)}
            </span>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyWhatsApp()}
              className="h-9 flex-1 text-xs"
            >
              {copiedTrip ? (
                <>
                  <Check className="h-3.5 w-3.5 text-primary" /> Copied for WhatsApp
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy for WhatsApp
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              className="h-9 px-3 text-xs"
            >
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent("whatsapp_exported", {
                    method: "share_link",
                    trip_index: activeTrip.trip_index,
                  })
                }
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </a>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {groupedByAisle.map((aisle) => (
            <div key={aisle.category} className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {aisle.label}
                </h4>
                <span className="text-xs text-muted-foreground">
                  {aisle.items.length} item{aisle.items.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {aisle.items.map((item) => {
                  const checkKey = `${activeTrip.trip_index}:${item.ingredient_id}`;
                  const isChecked = Boolean(checkedItems[checkKey]);
                  const itemTotal = computeLiveItemTotal(item, priceOverrides);
                  const hasOverride = item.packs.some(
                    (pk) => priceOverrides[pk.store_pack_id] !== undefined,
                  );

                  return (
                    <div
                      key={item.ingredient_id}
                      className={cn(
                        "flex items-start justify-between gap-3 p-3 transition-colors",
                        isChecked && "bg-secondary/40",
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <Checkbox
                          id={`chk-${checkKey}`}
                          checked={isChecked}
                          onCheckedChange={() => {
                            trackEvent("item_checked", { checked: !isChecked });
                            onToggleChecked(activeTrip.trip_index, item.ingredient_id);
                          }}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <label
                            htmlFor={`chk-${checkKey}`}
                            className={cn(
                              "block cursor-pointer text-sm font-semibold",
                              isChecked && "text-muted-foreground line-through",
                            )}
                          >
                            {item.canonical_name}
                          </label>

                          {item.carried_over_from_trip_1 ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <PackageCheck className="h-3.5 w-3.5" />
                              Use{" "}
                              {formatQuantity(
                                item.required_quantity_base,
                                item.base_unit,
                                plan.display_unit_system,
                              )}{" "}
                              from Trip 1 bulk
                            </p>
                          ) : (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Buy{" "}
                              <span className="font-medium text-foreground">
                                {item.packs
                                  .map((p) => `${p.count}× ${p.pack_label}`)
                                  .join(" + ")}
                              </span>{" "}
                              · Plan uses{" "}
                              {formatQuantity(
                                item.required_quantity_base,
                                item.base_unit,
                                plan.display_unit_system,
                              )}
                              {item.leftover_quantity_base > 0 && (
                                <span>
                                  {" "}
                                  (
                                  {formatQuantity(
                                    item.leftover_quantity_base,
                                    item.base_unit,
                                    plan.display_unit_system,
                                  )}{" "}
                                  rolls over)
                                </span>
                              )}
                            </p>
                          )}

                          {item.storage_tip && (
                            <Badge variant="warning" className="mt-1.5 rounded-lg">
                              <Snowflake className="h-3 w-3" />
                              {item.storage_tip.message}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.carried_over_from_trip_1 ? (
                          <Badge variant="accent">Bulk</Badge>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openPriceEditor(item)}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors hover:bg-secondary",
                              hasOverride
                                ? "border-primary bg-accent text-accent-foreground"
                                : "border-border bg-card text-foreground",
                            )}
                          >
                            {formatMinorUnits(itemTotal, currency)}
                            <Pencil className="h-3 w-3 text-muted-foreground" />
                          </button>
                        )}
                        <a
                          href={item.store_search_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackEvent("store_link_clicked", { ingredient: item.canonical_name })
                          }
                          aria-label={`Search ${item.canonical_name} in store`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {plan.pantry_used_items.length > 0 && (
            <div className="rounded-xl border border-border bg-secondary/40 p-3">
              <p className="text-xs font-semibold text-foreground">
                Excluded from spend (Already in Pantry):
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {plan.pantry_used_items.map((p) => p.canonical_name).join(", ")}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Inline Price Override Dialog */}
      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => !open && setEditingItem(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Local Store Price</DialogTitle>
            <DialogDescription>
              Adjust pack price for{" "}
              <strong className="text-foreground">{editingItem?.canonical_name}</strong>. Your
              live budget bar updates immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            {editingItem?.packs.map((pk) => (
              <div key={pk.store_pack_id} className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  {pk.pack_label} (Qty in cart: {pk.count}×) · Currency {currency}
                </label>
                <Input
                  type="number"
                  min={0.01}
                  step="0.5"
                  value={editPackPrices[pk.store_pack_id] ?? ""}
                  onChange={(e) =>
                    setEditPackPrices((prev) => ({
                      ...prev,
                      [pk.store_pack_id]: e.target.value,
                    }))
                  }
                />
              </div>
            ))}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </Button>
              <Button type="button" className="flex-1" onClick={savePriceEditor}>
                Update Price
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
