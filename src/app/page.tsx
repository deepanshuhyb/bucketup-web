"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarSync, ListChecks, Sparkles, Utensils } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GroceryChecklist } from "@/components/planner/GroceryChecklist";
import { MealPlanView } from "@/components/planner/MealPlanView";
import { SetupWizard } from "@/components/planner/SetupWizard";
import { StickyBudgetBar } from "@/components/planner/StickyBudgetBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SPRING_SNAPPY } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  useGeneratePlan,
  useRefreshWeek,
  useRegions,
  useRunItBack,
  useSwapPlan,
} from "@/hooks/usePlannerApi";
import { trackEvent } from "@/lib/analytics";
import { formatMinorUnits } from "@/lib/currency";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { GeneratePlanRequest, MealSlot, PriceOverrideDto } from "@/types/generated";

export default function HomePage() {
  const regionsQuery = useRegions();
  const generateMutation = useGeneratePlan();
  const swapMutation = useSwapPlan();
  const runItBackMutation = useRunItBack();
  const refreshWeekMutation = useRefreshWeek();

  const {
    profile,
    budgetMinorUnits,
    people,
    days,
    mealsPerDay,
    activePlan,
    checkedItems,
    priceOverrides,
    lockedMealKeys,
    carryoverInventory,
    setProfile,
    setScale,
    setActivePlan,
    toggleCheckedItem,
    setPriceOverride,
    clearPriceOverrides,
    toggleLockedMeal,
    clearLockedMeals,
    resetCheckedItems,
    resetAll,
  } = usePlannerStore();

  const [showWizard, setShowWizard] = useState(false);
  const [activeTab, setActiveTab] = useState<"grocery" | "meals">("grocery");
  const [excludedBySlot, setExcludedBySlot] = useState<Record<string, string[]>>({});

  const regions = regionsQuery.data?.regions ?? [];
  const selectedRegion = regions.find((r) => r.id === profile.regionId) ?? regions[0];
  const stores = selectedRegion?.stores ?? [];
  const selectedStore = stores.find((s) => s.id === profile.storeId) ?? stores[0];

  useEffect(() => {
    if (!selectedRegion) return;
    if (!profile.regionId || !regions.some((r) => r.id === profile.regionId)) {
      setProfile({
        regionId: selectedRegion.id,
        storeId: selectedRegion.stores[0]?.id ?? "",
      });
      setScale({
        budgetMinorUnits: selectedRegion.currency_code === "INR" ? 200_000 : 12_000,
      });
    } else if (selectedStore && profile.storeId !== selectedStore.id) {
      setProfile({ storeId: selectedStore.id });
    }
  }, [regions, selectedRegion, selectedStore, profile.regionId, profile.storeId, setProfile, setScale]);

  const buildOverridesArray = (): PriceOverrideDto[] =>
    Object.entries(priceOverrides).map(([store_pack_id, price_minor_units]) => ({
      store_pack_id,
      price_minor_units,
    }));

  const buildRequest = (overrides?: Partial<GeneratePlanRequest>): GeneratePlanRequest | null => {
    if (!selectedRegion || !selectedStore) return null;
    return {
      budget_minor_units: budgetMinorUnits,
      people,
      days,
      meals_per_day: mealsPerDay,
      region_id: selectedRegion.id,
      store_id: selectedStore.id,
      diet_type: profile.dietType,
      goal: profile.goal,
      allergies: profile.allergies,
      excluded_ingredient_ids: profile.excludedIngredientIds,
      appliances: profile.appliances,
      pantry_ingredient_ids: profile.pantryIngredientIds,
      max_prep_time_mins: profile.maxPrepTimeMins,
      cook_once_eat_twice: profile.cookOnceEatTwice,
      price_overrides: buildOverridesArray(),
      locked_meals: [],
      carryover_inventory: carryoverInventory,
      plan_month: new Date().getMonth() + 1,
      ...overrides,
    };
  };

  const handleGenerate = async (overrideReq?: Partial<GeneratePlanRequest>) => {
    // Clear stale price edits if generating a brand-new plan via SetupWizard (not inline Budget Fix)
    const isFreshPlan = !overrideReq;
    if (isFreshPlan) {
      clearPriceOverrides();
    }
    const req = buildRequest(overrideReq);
    if (!req) return;
    if (isFreshPlan) {
      req.price_overrides = [];
    }
    const plan = await generateMutation.mutateAsync(req);
    trackEvent("plan_generated", {
      days: req.days,
      people: req.people,
      diet: req.diet_type,
      trips: plan.trips.length,
      feasible: plan.budget_reality_check.is_feasible,
    });
    if (!plan.budget_reality_check.is_feasible) {
      trackEvent("budget_reality_check_shown", {
        delta_minor_units: plan.budget_reality_check.delta_needed_minor_units,
      });
    }
    setExcludedBySlot({});
    clearLockedMeals();
    resetCheckedItems();
    setActivePlan(plan);
    setShowWizard(false);
  };

  const handleSwap = async (
    day: number,
    mealSlot: MealSlot,
    mealKey: string,
    curRecipeId: string,
  ) => {
    const req = buildRequest();
    if (!req || !activePlan) return;

    const nextExcluded = Array.from(new Set([...(excludedBySlot[mealKey] ?? []), curRecipeId]));
    setExcludedBySlot((prev) => ({ ...prev, [mealKey]: nextExcluded }));

    const currentMeals = activePlan.days.flatMap((d) =>
      d.meals.map((m) => ({
        day: m.day,
        meal_slot: m.meal_slot,
        recipe_id: m.recipe_id,
      })),
    );

    const updated = await swapMutation.mutateAsync({
      constraints: req,
      current_plan_meals: currentMeals,
      locked_meal_keys: lockedMealKeys,
      swap_target: {
        day,
        meal_slot: mealSlot,
        ingredient_id: null,
      },
      excluded_recipe_ids: nextExcluded,
      price_overrides: buildOverridesArray(),
    });
    trackEvent("meal_swapped", { day, meal_slot: mealSlot });
    setActivePlan(updated);
  };

  const handleRunItBack = async () => {
    const req = buildRequest();
    if (!req || !activePlan) return;

    const previousMeals = activePlan.days.flatMap((d) =>
      d.meals.map((m) => ({
        day: m.day,
        meal_slot: m.meal_slot,
        recipe_id: m.recipe_id,
      })),
    );

    const updated = await runItBackMutation.mutateAsync({
      constraints: req,
      previous_plan_meals: previousMeals,
      shuffle_ratio: 0.3,
      price_overrides: buildOverridesArray(),
    });
    resetCheckedItems();
    setActivePlan(updated);
    setShowWizard(false);
  };

  const handleRefreshNextWeek = async () => {
    const req = buildRequest();
    if (!req || !activePlan?.rolling_summary) return;
    const nextWeek = Math.min(
      activePlan.rolling_summary.total_weeks,
      activePlan.rolling_summary.active_week_number + 1,
    );
    const updated = await refreshWeekMutation.mutateAsync({
      constraints: req,
      week_number: nextWeek,
      remaining_budget_minor_units: Math.max(
        1,
        activePlan.rolling_summary.remaining_budget_minor_units,
      ),
      carryover_inventory: carryoverInventory,
      price_overrides: buildOverridesArray(),
    });
    resetCheckedItems();
    setActivePlan(updated);
  };

  const handleApplyRecoveryAction = async (action: "veg" | "prep35" | "batch") => {
    if (action === "veg") {
      setProfile({ dietType: "veg" });
      await handleGenerate({ diet_type: "veg" });
    } else if (action === "prep35") {
      setProfile({ maxPrepTimeMins: 35 });
      await handleGenerate({ max_prep_time_mins: 35 });
    } else if (action === "batch") {
      setProfile({ cookOnceEatTwice: true });
      await handleGenerate({ cook_once_eat_twice: true });
    }
  };

  const handleApplyMinBudget = async (minBudget: number) => {
    setScale({ budgetMinorUnits: minBudget });
    await handleGenerate({ budget_minor_units: minBudget });
  };

  const isWizardVisible = showWizard || !activePlan;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Top Brand Header when in Wizard */}
      {isWizardVisible && (
        <header className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 pb-2 pt-5">
          <div className="flex items-center gap-2.5">
            <motion.div
              whileHover={{ rotate: -6, scale: 1.04 }}
              transition={SPRING_SNAPPY}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs"
            >
              <Utensils className="h-4 w-4" />
            </motion.div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-foreground">
                BucketUp
              </span>
              <p className="text-xs text-muted-foreground">
                Budget-first regional meal &amp; grocery planner
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {activePlan && (
              <button
                type="button"
                onClick={() => setShowWizard(false)}
                className="whitespace-nowrap text-xs font-semibold text-primary underline-offset-4 hover:underline cursor-pointer"
              >
                Back to Plan
              </button>
            )}
            <ThemeToggle />
          </div>
        </header>
      )}

      {isWizardVisible ? (
        <main className="px-4 pt-3">
          <SetupWizard
            regions={regions}
            isLoadingRegions={regionsQuery.isLoading}
            isGenerating={generateMutation.isPending || runItBackMutation.isPending}
            errorMessage={
              generateMutation.error?.message ?? runItBackMutation.error?.message ?? null
            }
            hasPreviousPlan={Boolean(activePlan)}
            onGenerate={() => void handleGenerate()}
            onRunItBack={() => void handleRunItBack()}
            onResetAll={() => {
              resetAll();
              setExcludedBySlot({});
              setShowWizard(true);
            }}
          />
        </main>
      ) : (
        <>
          <StickyBudgetBar
            plan={activePlan}
            priceOverrides={priceOverrides}
            people={people}
            isShuffling={runItBackMutation.isPending}
            onEditSetup={() => setShowWizard(true)}
            onRunItBack={() => void handleRunItBack()}
            onClearOverrides={clearPriceOverrides}
            onApplyMinBudget={(b) => void handleApplyMinBudget(b)}
            onApplyRecoveryAction={(a) => void handleApplyRecoveryAction(a)}
          />

          <motion.main
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-2xl space-y-4 px-4 pb-16 pt-4"
          >
            {swapMutation.error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                {swapMutation.error.message}
              </div>
            )}

            {/* V2 Rolling Weekly Menu Banner for 15-30 day plans */}
            {activePlan.rolling_summary?.is_rolling_plan && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-emerald-200 bg-accent/50 p-3.5 shadow-xs dark:border-emerald-500/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Badge variant="accent">
                      <Sparkles className="h-3 w-3" /> Week{" "}
                      {activePlan.rolling_summary.active_week_number} of{" "}
                      {activePlan.rolling_summary.total_weeks}
                    </Badge>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Restock reserve remaining:{" "}
                      <strong className="text-foreground">
                        {formatMinorUnits(
                          activePlan.rolling_summary.remaining_budget_minor_units,
                          activePlan.currency_code,
                        )}
                      </strong>
                    </p>
                  </div>
                  {activePlan.rolling_summary.next_refresh_day && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={refreshWeekMutation.isPending}
                      onClick={() => void handleRefreshNextWeek()}
                      className="h-9 rounded-xl text-xs"
                    >
                      <CalendarSync className="h-3.5 w-3.5" />
                      {refreshWeekMutation.isPending
                        ? "Refreshing..."
                        : `Confirm & Refresh Week ${
                            activePlan.rolling_summary.active_week_number + 1
                          }`}
                    </Button>
                  )}
                </div>
              </motion.div>
            )}

            {/* Quick-Commerce Segmented Pill Bar */}
            <div role="tablist" aria-label="Plan sections" className="grid grid-cols-2 rounded-2xl border border-border bg-secondary/80 p-1">
              {[
                {
                  id: "grocery" as const,
                  label: `Grocery List (${activePlan.trips.length} Trip${activePlan.trips.length > 1 ? "s" : ""})`,
                  Icon: ListChecks,
                },
                {
                  id: "meals" as const,
                  label: `Meal Plan (${activePlan.days.length} Days)`,
                  Icon: Utensils,
                },
              ].map((tab) => {
                const selected = activeTab === tab.id;
                const TabIcon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "relative inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors cursor-pointer",
                      selected ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="main-workspace-tab-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-xl bg-card shadow-xs"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <TabIcon className="h-4 w-4" />
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {activeTab === "grocery" ? (
                <motion.div
                  key="tab-grocery"
                  role="tabpanel"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  <GroceryChecklist
                    plan={activePlan}
                    storeName={selectedStore?.name}
                    checkedItems={checkedItems}
                    priceOverrides={priceOverrides}
                    onToggleChecked={toggleCheckedItem}
                    onSetPriceOverride={setPriceOverride}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="tab-meals"
                  role="tabpanel"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  <MealPlanView
                    plan={activePlan}
                    lockedMealKeys={lockedMealKeys}
                    isSwapping={swapMutation.isPending}
                    onToggleLock={toggleLockedMeal}
                    onSwapMeal={(d, s, k, r) => void handleSwap(d, s, k, r)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.main>
        </>
      )}
    </div>
  );
}
