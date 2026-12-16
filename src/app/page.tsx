"use client";

import { useEffect, useState } from "react";
import { useGeneratePlan, useRegions, useSwapPlan } from "@/hooks/usePlannerApi";
import { formatMinorUnits, majorToMinorUnits, minorToMajorUnits } from "@/lib/currency";
import { formatQuantity } from "@/lib/units";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { DietType, GeneratePlanRequest, MacroGoal, MealSlot } from "@/types/generated";

export default function HomePage() {
  const regionsQuery = useRegions();
  const generateMutation = useGeneratePlan();
  const swapMutation = useSwapPlan();

  const {
    profile,
    budgetMinorUnits,
    people,
    days,
    mealsPerDay,
    activePlan,
    checkedItems,
    lockedMealKeys,
    setProfile,
    setScale,
    setActivePlan,
    toggleCheckedItem,
    toggleLockedMeal,
  } = usePlannerStore();

  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"grocery" | "meals">("grocery");
  const [excludedBySlot, setExcludedBySlot] = useState<Record<string, string[]>>({});

  const regions = regionsQuery.data?.regions ?? [];
  const selectedRegion = regions.find((r) => r.id === profile.regionId) ?? regions[0];
  const stores = selectedRegion?.stores ?? [];
  const selectedStore = stores.find((s) => s.id === profile.storeId) ?? stores[0];

  useEffect(() => {
    if (!selectedRegion) return;
    if (profile.regionId !== selectedRegion.id) {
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
  }, [selectedRegion, selectedStore, profile.regionId, profile.storeId, setProfile, setScale]);

  const buildRequest = (): GeneratePlanRequest | null => {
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
      price_overrides: [],
      locked_meals: [],
    };
  };

  const handleGenerate = async () => {
    const req = buildRequest();
    if (!req) return;
    const t0 = performance.now();
    const res = await generateMutation.mutateAsync(req);
    setLastLatencyMs(Math.round(performance.now() - t0));
    setExcludedBySlot({});
    setActivePlan(res);
  };

  const handleSwap = async (day: number, mealSlot: MealSlot, mealKey: string, curRecipeId: string) => {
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

    const t0 = performance.now();
    const res = await swapMutation.mutateAsync({
      constraints: req,
      current_plan_meals: currentMeals,
      locked_meal_keys: lockedMealKeys,
      swap_target: {
        day,
        meal_slot: mealSlot,
        ingredient_id: null,
      },
      excluded_recipe_ids: nextExcluded,
      price_overrides: [],
    });
    setLastLatencyMs(Math.round(performance.now() - t0));
    setActivePlan(res);
  };

  const currency = activePlan?.currency_code ?? selectedRegion?.currency_code ?? "INR";

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            BucketUp · M1 Live Solver Preview
          </span>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-neutral-900">
            Budget &amp; Region-Aware Meal + Grocery Planner
          </h1>
        </div>
        {lastLatencyMs !== null && (
          <span className="rounded-lg bg-neutral-900 px-2.5 py-1 text-xs font-mono text-white">
            Solver: {lastLatencyMs} ms
          </span>
        )}
      </header>

      {/* Quick Control Bar */}
      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Region
          <select
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-900"
            value={selectedRegion?.id ?? ""}
            onChange={(e) => {
              const reg = regions.find((r) => r.id === e.target.value);
              if (!reg) return;
              setProfile({ regionId: reg.id, storeId: reg.stores[0]?.id ?? "" });
              setScale({
                budgetMinorUnits: reg.currency_code === "INR" ? 200_000 : 12_000,
              });
            }}
          >
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.country_code} · {r.sub_region}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Store
          <select
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-900"
            value={selectedStore?.id ?? ""}
            onChange={(e) => setProfile({ storeId: e.target.value })}
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Budget ({currency})
          <input
            type="number"
            min={1}
            className="rounded-lg border border-neutral-300 px-2.5 py-2 text-sm text-neutral-900"
            value={minorToMajorUnits(budgetMinorUnits)}
            onChange={(e) =>
              setScale({ budgetMinorUnits: majorToMinorUnits(Number(e.target.value)) })
            }
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Days
          <select
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-900"
            value={days}
            onChange={(e) => setScale({ days: Number(e.target.value) })}
          >
            {[3, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Diet
          <select
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-900"
            value={profile.dietType}
            onChange={(e) => setProfile({ dietType: e.target.value as DietType })}
          >
            <option value="non_veg">Non-Veg</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="veg">Veg</option>
            <option value="vegan">Vegan</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
          Goal
          <select
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-900"
            value={profile.goal}
            onChange={(e) => setProfile({ goal: e.target.value as MacroGoal })}
          >
            <option value="high_protein">High Protein</option>
            <option value="balanced">Balanced</option>
            <option value="weight_loss">Weight Loss</option>
            <option value="high_carb">High Carb / Bulking</option>
          </select>
        </label>

        <div className="col-span-2 flex items-center justify-between gap-3 pt-1 sm:col-span-3">
          <div className="flex items-center gap-3 text-xs text-neutral-700">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={profile.cookOnceEatTwice}
                onChange={(e) => setProfile({ cookOnceEatTwice: e.target.checked })}
              />
              Cook Once, Eat Twice
            </label>
            <span>· {people} people · {mealsPerDay} meals/day</span>
          </div>
          <button
            type="button"
            disabled={!selectedRegion || !selectedStore || generateMutation.isPending}
            onClick={handleGenerate}
            className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
          >
            {generateMutation.isPending ? "Solving..." : "Generate Plan"}
          </button>
        </div>
      </section>

      {(generateMutation.error || swapMutation.error) && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {(generateMutation.error ?? swapMutation.error)?.message}
        </div>
      )}

      {activePlan && (
        <>
          {/* Sticky Scoreboard */}
          <section className="sticky top-2 z-10 rounded-2xl border border-neutral-200 bg-white/95 p-4 shadow-md backdrop-blur">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>
                Total: {formatMinorUnits(activePlan.scoreboard.total_cost_minor_units, currency)} /{" "}
                {formatMinorUnits(activePlan.scoreboard.budget_minor_units, currency)}
              </span>
              <span
                className={
                  activePlan.budget_reality_check.is_feasible
                    ? "text-emerald-700"
                    : "text-red-700"
                }
              >
                {activePlan.budget_reality_check.is_feasible ? "Within Budget" : "Over Budget"}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              {formatMinorUnits(activePlan.scoreboard.cost_per_meal_minor_units, currency)}/meal ·{" "}
              {activePlan.scoreboard.daily_kcal_per_person} kcal/day ·{" "}
              {activePlan.scoreboard.daily_protein_g_per_person}g protein/day
            </p>

            {!activePlan.budget_reality_check.is_feasible && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">
                  Budget Reality Check: needs{" "}
                  {formatMinorUnits(
                    activePlan.budget_reality_check.minimum_feasible_budget_minor_units,
                    currency,
                  )}{" "}
                  (+
                  {formatMinorUnits(
                    activePlan.budget_reality_check.delta_needed_minor_units,
                    currency,
                  )}
                  )
                </p>
                {activePlan.budget_reality_check.suggested_swaps.map((s, idx) => (
                  <p key={idx} className="mt-1">
                    • {s.title} (save ~
                    {formatMinorUnits(s.estimated_savings_minor_units, currency)})
                  </p>
                ))}
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("grocery")}
                className={`flex-1 rounded-xl py-2 text-xs font-semibold ${
                  activeTab === "grocery"
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-700"
                }`}
              >
                Grocery List ({activePlan.trips.length} Trip{activePlan.trips.length > 1 ? "s" : ""})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("meals")}
                className={`flex-1 rounded-xl py-2 text-xs font-semibold ${
                  activeTab === "meals"
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-700"
                }`}
              >
                Meal Plan ({activePlan.days.length} Days)
              </button>
            </div>
          </section>

          {activeTab === "grocery" ? (
            <section className="space-y-4">
              {activePlan.trips.map((trip) => (
                <div
                  key={trip.trip_index}
                  className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
                    <h2 className="text-sm font-bold text-neutral-900">{trip.label}</h2>
                    <span className="text-sm font-semibold text-emerald-700">
                      {formatMinorUnits(trip.subtotal_minor_units, currency)}
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-neutral-100">
                    {trip.items.map((item) => {
                      const checked = Boolean(checkedItems[`${trip.trip_index}:${item.ingredient_id}`]);
                      return (
                        <li key={item.ingredient_id} className="py-2.5 text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex cursor-pointer items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  toggleCheckedItem(trip.trip_index, item.ingredient_id)
                                }
                                className="mt-1"
                              />
                              <div>
                                <div className={checked ? "line-through text-neutral-400" : "font-medium text-neutral-900"}>
                                  {item.canonical_name}{" "}
                                  <span className="text-xs font-normal text-neutral-500">
                                    ({item.category.replace("_", " ")})
                                  </span>
                                </div>
                                {item.carried_over_from_trip_1 ? (
                                  <p className="text-xs text-emerald-700">
                                    Using{" "}
                                    {formatQuantity(
                                      item.required_quantity_base,
                                      item.base_unit,
                                      activePlan.display_unit_system,
                                    )}{" "}
                                    from Trip 1 bulk
                                  </p>
                                ) : (
                                  <p className="text-xs text-neutral-500">
                                    {item.packs.map((p) => `${p.count}× ${p.pack_label}`).join(" + ")} ·
                                    Uses{" "}
                                    {formatQuantity(
                                      item.required_quantity_base,
                                      item.base_unit,
                                      activePlan.display_unit_system,
                                    )}
                                    {item.leftover_quantity_base > 0 &&
                                      ` (${formatQuantity(
                                        item.leftover_quantity_base,
                                        item.base_unit,
                                        activePlan.display_unit_system,
                                      )} left)`}
                                  </p>
                                )}
                                {item.storage_tip && (
                                  <p className="mt-1 inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                                    {item.storage_tip.message}
                                  </p>
                                )}
                              </div>
                            </label>
                            <span className="shrink-0 font-medium text-neutral-800">
                              {item.carried_over_from_trip_1
                                ? "₹0"
                                : formatMinorUnits(item.line_total_minor_units, currency)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          ) : (
            <section className="space-y-3">
              {activePlan.days.map((day) => (
                <div
                  key={day.day}
                  className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
                >
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                    Day {day.day} · Trip {day.trip_index}
                  </h2>
                  <div className="mt-2 space-y-2">
                    {day.meals.map((meal) => {
                      const locked = lockedMealKeys.includes(meal.meal_key);
                      return (
                        <div
                          key={meal.meal_key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-neutral-100 bg-neutral-50 p-3"
                        >
                          <div>
                            <p className="text-xs font-semibold uppercase text-emerald-700">
                              {meal.meal_slot} · {meal.prep_time_mins}m
                              {meal.is_batch_cooked && " · Batch 2x"}
                              {meal.is_batch_leftover && " · Batch Leftover"}
                            </p>
                            <p className="text-sm font-semibold text-neutral-900">
                              {meal.recipe_name}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {meal.kcal_per_serving} kcal · {meal.protein_g_per_serving}g protein
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleLockedMeal(meal.meal_key)}
                              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                                locked
                                  ? "bg-neutral-900 text-white"
                                  : "border border-neutral-300 bg-white text-neutral-700"
                              }`}
                            >
                              {locked ? "Locked" : "Lock"}
                            </button>
                            <button
                              type="button"
                              disabled={swapMutation.isPending}
                              onClick={() =>
                                handleSwap(
                                  meal.day,
                                  meal.meal_slot,
                                  meal.meal_key,
                                  meal.recipe_id,
                                )
                              }
                              className="rounded-lg border border-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                            >
                              Swap
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
