"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, SlidersHorizontal, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { formatMinorUnits } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { PlanResponse, TripGroceryItemDto } from "@/types/generated";

export function computeLiveItemTotal(
  item: TripGroceryItemDto,
  priceOverrides: Record<string, number>,
): number {
  if (item.carried_over_from_trip_1) return 0;
  if (item.packs.length === 0) return item.line_total_minor_units;
  return item.packs.reduce((sum, pk) => {
    const unitPrice = priceOverrides[pk.store_pack_id] ?? pk.unit_price_minor_units;
    return sum + unitPrice * pk.count;
  }, 0);
}

interface StickyBudgetBarProps {
  plan: PlanResponse;
  priceOverrides: Record<string, number>;
  people: number;
  days: number;
  mealsPerDay: number;
  onEditSetup: () => void;
  onApplyMinBudget: (minBudget: number) => void;
  onApplyRecoveryAction: (action: "veg" | "prep35" | "batch") => void;
}

export function StickyBudgetBar({
  plan,
  priceOverrides,
  people,
  days,
  mealsPerDay,
  onEditSetup,
  onApplyMinBudget,
  onApplyRecoveryAction,
}: StickyBudgetBarProps) {
  const [realityOpen, setRealityOpen] = useState(false);

  const currency = plan.currency_code;
  const liveTotal = plan.trips.reduce(
    (tripSum, trip) =>
      tripSum +
      trip.items.reduce(
        (itemSum, item) => itemSum + computeLiveItemTotal(item, priceOverrides),
        0,
      ),
    0,
  );

  const budget = plan.scoreboard.budget_minor_units;
  const pct = budget > 0 ? Math.round((liveTotal / budget) * 100) : 100;
  const isWithinBudget = liveTotal <= budget;
  const totalServings = Math.max(1, people * days * mealsPerDay);
  const liveCostPerMeal = Math.round(liveTotal / totalServings);

  const hasOverrides = Object.keys(priceOverrides).length > 0;

  return (
    <>
      <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight">
                {formatMinorUnits(liveTotal, currency)}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                / {formatMinorUnits(budget, currency)}
              </span>
              {hasOverrides && (
                <Badge variant="outline" className="text-[11px]">
                  Live edited
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isWithinBudget ? (
                <Badge variant="accent">
                  <CheckCircle2 className="h-3 w-3" /> On Budget
                </Badge>
              ) : (
                <button
                  type="button"
                  onClick={() => setRealityOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <AlertTriangle className="h-3 w-3" />
                  +{formatMinorUnits(liveTotal - budget, currency)} Over
                </button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onEditSetup}
                className="h-8 gap-1 px-2.5 text-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>

          <Progress
            value={pct}
            indicatorClassName={cn(
              isWithinBudget ? "bg-primary" : "bg-destructive",
            )}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              <strong className="text-foreground">
                {formatMinorUnits(liveCostPerMeal, currency)}
              </strong>
              /meal ·{" "}
              <strong className="text-foreground">
                {plan.scoreboard.daily_kcal_per_person}
              </strong>{" "}
              kcal ·{" "}
              <strong className="text-foreground">
                {plan.scoreboard.daily_protein_g_per_person}g
              </strong>{" "}
              protein/day
            </span>

            {!plan.budget_reality_check.is_feasible && (
              <button
                type="button"
                onClick={() => setRealityOpen(true)}
                className="font-semibold text-amber-700 underline underline-offset-2 cursor-pointer"
              >
                View Budget Reality Check
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Screen 4: Budget Reality Check Bottom Sheet / Dialog */}
      <Dialog open={realityOpen} onOpenChange={setRealityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
              Budget Reality Check
            </DialogTitle>
            <DialogDescription>
              Your current selection needs{" "}
              <strong className="text-foreground">
                {formatMinorUnits(
                  Math.max(
                    liveTotal,
                    plan.budget_reality_check.minimum_feasible_budget_minor_units,
                  ),
                  currency,
                )}
              </strong>{" "}
              (
              {formatMinorUnits(
                Math.max(
                  liveTotal - budget,
                  plan.budget_reality_check.delta_needed_minor_units,
                ),
                currency,
              )}{" "}
              above your current budget).
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-accent/50 p-3.5">
              <p className="text-sm font-semibold">Keep this exact plan</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Raise your budget to match the lowest-cost store packs for these meals.
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-3 w-full"
                onClick={() => {
                  onApplyMinBudget(
                    Math.max(
                      liveTotal,
                      plan.budget_reality_check.minimum_feasible_budget_minor_units,
                    ),
                  );
                  setRealityOpen(false);
                }}
              >
                Apply{" "}
                {formatMinorUnits(
                  Math.max(
                    liveTotal,
                    plan.budget_reality_check.minimum_feasible_budget_minor_units,
                  ),
                  currency,
                )}{" "}
                &amp; Keep Plan
              </Button>
            </div>

            {plan.budget_reality_check.suggested_swaps.map((sug, idx) => {
              const lower = sug.title.toLowerCase();
              const actionKind: "veg" | "prep35" | "batch" | null = lower.includes("meat")
                ? "veg"
                : lower.includes("prep time")
                  ? "prep35"
                  : lower.includes("cook once")
                    ? "batch"
                    : null;

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-card p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold">{sug.title}</p>
                    <Badge variant="accent">
                      Save ~{formatMinorUnits(sug.estimated_savings_minor_units, currency)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{sug.description}</p>
                  {actionKind && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => {
                        onApplyRecoveryAction(actionKind);
                        setRealityOpen(false);
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Apply Fix &amp; Recalculate
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
