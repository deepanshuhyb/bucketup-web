"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  Drumstick,
  ExternalLink,
  Flame,
  Leaf,
  Milk,
  PackageCheck,
  Pencil,
  Share2,
  ShoppingBasket,
  Snowflake,
  Wheat,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

const AISLE_META: Record<
  IngredientCategory,
  { label: string; pillBg: string; iconColor: string; Icon: typeof Leaf }
> = {
  produce: {
    label: "Fresh Produce",
    pillBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
    iconColor: "text-emerald-600",
    Icon: Leaf,
  },
  protein: {
    label: "Protein & Eggs",
    pillBg: "bg-rose-50 text-rose-800 border-rose-200",
    iconColor: "text-rose-600",
    Icon: Drumstick,
  },
  dairy: {
    label: "Dairy & Chilled",
    pillBg: "bg-sky-50 text-sky-800 border-sky-200",
    iconColor: "text-sky-600",
    Icon: Milk,
  },
  dry_staple: {
    label: "Dry Staples & Oils",
    pillBg: "bg-amber-50 text-amber-800 border-amber-200",
    iconColor: "text-amber-600",
    Icon: Wheat,
  },
  spice: {
    label: "Spices & Condiments",
    pillBg: "bg-orange-50 text-orange-800 border-orange-200",
    iconColor: "text-orange-600",
    Icon: Flame,
  },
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
      meta: AISLE_META[cat],
      items: map.get(cat) ?? [],
    }));
  }, [activeTrip]);

  if (!activeTrip) return null;

  const tripLiveSubtotal = activeTrip.items.reduce(
    (sum, item) => sum + computeLiveItemTotal(item, priceOverrides),
    0,
  );

  const checkedCount = activeTrip.items.filter(
    (item) => checkedItems[`${activeTrip.trip_index}:${item.ingredient_id}`],
  ).length;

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
      // Clipboard fallback ignored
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
                  "relative shrink-0 rounded-2xl border px-4 py-2.5 text-left transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-card text-foreground shadow-sm"
                    : "border-border bg-secondary/50 text-muted-foreground hover:bg-card",
                )}
              >
                {active && (
                  <motion.div
                    layoutId="activeTripHighlight"
                    className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary"
                  />
                )}
                <p className="text-xs font-bold">
                  Trip {trip.trip_index} · Days {trip.start_day}–{trip.end_day}
                </p>
                <p className="text-xs font-semibold text-primary">
                  {formatMinorUnits(subtotal, currency)}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Trip Hero Summary + WhatsApp Bar */}
      <div className="rounded-3xl border border-border bg-card p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-primary">
                <ShoppingBasket className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  {activeTrip.label}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {checkedCount}/{activeTrip.items.length} items packed in basket
                </p>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Trip Total</p>
            <p className="text-lg font-extrabold text-primary">
              {formatMinorUnits(tripLiveSubtotal, currency)}
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleCopyWhatsApp()}
            className="h-9 flex-1 rounded-xl text-xs"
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
            className="h-9 rounded-xl px-3.5 text-xs"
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
      </div>

      {/* Aisle-Grouped Cards */}
      <div className="space-y-5">
        {groupedByAisle.map((aisle) => {
          const AisleIcon = aisle.meta.Icon;
          return (
            <section key={aisle.category} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold",
                    aisle.meta.pillBg,
                  )}
                >
                  <AisleIcon className={cn("h-3.5 w-3.5", aisle.meta.iconColor)} />
                  {aisle.meta.label}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {aisle.items.length} item{aisle.items.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {aisle.items.map((item) => {
                    const checkKey = `${activeTrip.trip_index}:${item.ingredient_id}`;
                    const isChecked = Boolean(checkedItems[checkKey]);
                    const itemTotal = computeLiveItemTotal(item, priceOverrides);
                    const hasOverride = item.packs.some(
                      (pk) => priceOverrides[pk.store_pack_id] !== undefined,
                    );

                    return (
                      <motion.div
                        key={item.ingredient_id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: isChecked ? 0.62 : 1, y: 0 }}
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className={cn(
                          "rounded-2xl border p-3.5 transition-colors",
                          isChecked
                            ? "border-border/60 bg-secondary/50"
                            : "border-border bg-card shadow-xs",
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <Checkbox
                            id={`chk-${checkKey}`}
                            checked={isChecked}
                            onCheckedChange={() => {
                              trackEvent("item_checked", { checked: !isChecked });
                              onToggleChecked(activeTrip.trip_index, item.ingredient_id);
                            }}
                            className="mt-1"
                          />

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <label
                                htmlFor={`chk-${checkKey}`}
                                className={cn(
                                  "cursor-pointer text-sm font-bold leading-snug text-foreground",
                                  isChecked && "text-muted-foreground line-through",
                                )}
                              >
                                {item.canonical_name}
                              </label>

                              <div className="flex shrink-0 items-center gap-1.5">
                                {item.carried_over_from_trip_1 ? (
                                  <Badge variant="accent">Trip 1 Bulk</Badge>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openPriceEditor(item)}
                                    className={cn(
                                      "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors hover:bg-secondary",
                                      hasOverride
                                        ? "border-primary bg-accent text-accent-foreground"
                                        : "border-border bg-secondary/60 text-foreground",
                                    )}
                                  >
                                    {formatMinorUnits(itemTotal, currency)}
                                    <Pencil className="h-2.5 w-2.5 text-muted-foreground" />
                                  </button>
                                )}

                                <a
                                  href={item.store_search_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackEvent("store_link_clicked", {
                                      ingredient: item.canonical_name,
                                    })
                                  }
                                  aria-label={`Search ${item.canonical_name} in store`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>

                            {item.carried_over_from_trip_1 ? (
                              <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                <PackageCheck className="h-3.5 w-3.5" />
                                Use{" "}
                                {formatQuantity(
                                  item.required_quantity_base,
                                  item.base_unit,
                                  plan.display_unit_system,
                                )}{" "}
                                from Day 1 bulk pack
                              </p>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="rounded-lg bg-secondary px-2 py-0.5 font-semibold text-foreground">
                                  {item.packs
                                    .map((p) => `${p.count}× ${p.pack_label}`)
                                    .join(" + ")}
                                </span>
                                <span className="text-muted-foreground">
                                  Uses{" "}
                                  {formatQuantity(
                                    item.required_quantity_base,
                                    item.base_unit,
                                    plan.display_unit_system,
                                  )}
                                  {item.leftover_quantity_base > 0 &&
                                    ` · ${formatQuantity(
                                      item.leftover_quantity_base,
                                      item.base_unit,
                                      plan.display_unit_system,
                                    )} rolls over`}
                                </span>
                              </div>
                            )}

                            {item.is_in_season && (
                              <Badge variant="accent" className="rounded-lg font-medium">
                                <Leaf className="h-3 w-3" /> In Season
                              </Badge>
                            )}

                            {item.storage_tip && (
                              <Badge variant="warning" className="rounded-lg font-medium">
                                <Snowflake className="h-3 w-3" />
                                {item.storage_tip.message}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>

      {plan.pantry_used_items.length > 0 && (
        <div className="rounded-2xl border border-border bg-secondary/40 p-3.5">
          <p className="text-xs font-semibold text-foreground">
            Excluded from spend (Already in Pantry):
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {plan.pantry_used_items.map((p) => p.canonical_name).join(", ")}
          </p>
        </div>
      )}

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
