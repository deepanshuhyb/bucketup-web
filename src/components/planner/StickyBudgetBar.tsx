"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  isShuffling?: boolean;
  onEditSetup: () => void;
  onRunItBack?: () => void;
  onClearOverrides?: () => void;
  onApplyMinBudget: (minBudget: number) => void;
  onApplyRecoveryAction: (action: "veg" | "prep35" | "batch") => void;
}

export function StickyBudgetBar({
  plan,
  priceOverrides,
  people,
  isShuffling,
  onEditSetup,
  onRunItBack,
  onClearOverrides,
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
  const pct = budget > 0 ? Math.min(100, Math.round((liveTotal / budget) * 100)) : 100;
  const isWithinBudget = liveTotal <= budget;
  const scheduledMealsCount = plan.days.reduce((sum, d) => sum + d.meals.length, 0);
  const totalServings = Math.max(1, scheduledMealsCount * Math.max(1, people));
  const liveCostPerMeal = Math.round(liveTotal / totalServings);
  const hasOverrides = Object.keys(priceOverrides).length > 0;
  const isRollingSubsequentWeek = Boolean(
    plan.rolling_summary && plan.rolling_summary.active_week_number > 1,
  );

  return (
    <>
      <div className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-4 py-3">
          {/* Top Brand + Budget Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs sm:h-9 sm:w-9">
                <Utensils className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1 whitespace-nowrap">
                  <motion.span
                    key={liveTotal}
                    initial={{ scale: 1.08, color: "var(--primary)" }}
                    animate={{ scale: 1, color: "var(--foreground)" }}
                    transition={{ duration: 0.25 }}
                    className="text-base font-extrabold tracking-tight sm:text-lg"
                  >
                    {formatMinorUnits(liveTotal, currency)}
                  </motion.span>
                  <span className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                    / {formatMinorUnits(budget, currency)}
                    {isRollingSubsequentWeek ? " wk" : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isWithinBudget ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                      <CheckCircle2 className="h-3 w-3" /> On Budget
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRealityOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-destructive underline underline-offset-2"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      +{formatMinorUnits(liveTotal - budget, currency)} Over
                    </button>
                  )}
                  {hasOverrides && (
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-border bg-card px-1.5 py-0 text-[10px] font-semibold text-foreground">
                      Edited
                      {onClearOverrides && (
                        <button
                          type="button"
                          aria-label="Reset edited prices"
                          onClick={onClearOverrides}
                          className="ml-0.5 rounded-full p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <ThemeToggle />
              {onRunItBack && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isShuffling}
                  onClick={onRunItBack}
                  title="Repeat week with 30% dish shuffle"
                  className="h-8 gap-1 rounded-xl px-2 text-xs sm:px-2.5"
                >
                  <Repeat className={cn("h-3.5 w-3.5", isShuffling && "animate-spin")} />
                  <span className="hidden sm:inline">Shuffle</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onEditSetup}
                className="h-8 gap-1 rounded-xl px-2 text-xs sm:px-2.5"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>

          {/* Animated Progress Bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: "spring", stiffness: 220, damping: 28 }}
              className={cn(
                "h-full rounded-full",
                isWithinBudget
                  ? "bg-gradient-to-r from-emerald-600 to-green-500"
                  : "bg-gradient-to-r from-amber-500 to-red-600",
              )}
            />
          </div>

          {/* Bento Macro Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-full bg-secondary px-2.5 py-0.5 font-semibold text-foreground">
              {formatMinorUnits(liveCostPerMeal, currency)}/meal
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
              <Flame className="h-3 w-3 text-orange-500" /> {plan.scoreboard.daily_kcal_per_person} kcal
            </span>
            <span className="rounded-full bg-accent px-2.5 py-0.5 font-semibold text-accent-foreground">
              {plan.scoreboard.daily_protein_g_per_person}g protein/day
            </span>
            {!plan.budget_reality_check.is_feasible && (
              <button
                type="button"
                onClick={() => setRealityOpen(true)}
                className="ml-auto inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 cursor-pointer hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
              >
                <AlertTriangle className="h-3 w-3" />
                Budget Reality Check
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Screen 4: Budget Reality Check Bottom Sheet */}
      <Dialog open={realityOpen} onOpenChange={setRealityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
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
            <div className="rounded-2xl border border-emerald-200 bg-accent/50 p-3.5 dark:border-emerald-500/30">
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
                  className="rounded-2xl border border-border bg-card p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold">{sug.title}</p>
                    <Badge variant="accent" className="shrink-0 whitespace-nowrap">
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
