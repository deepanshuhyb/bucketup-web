"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Flame,
  MapPin,
  Refrigerator,
  Repeat,
  Search,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { usePantryStaples, useRegionalIngredients } from "@/hooks/usePlannerApi";
import { trackEvent } from "@/lib/analytics";
import { formatMinorUnits, majorToMinorUnits, minorToMajorUnits } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { Appliance, DietType, MacroGoal, RegionDto } from "@/types/generated";

interface SetupWizardProps {
  regions: RegionDto[];
  isLoadingRegions: boolean;
  isGenerating: boolean;
  errorMessage?: string | null;
  hasPreviousPlan?: boolean;
  onGenerate: () => void;
  onRunItBack?: () => void;
}

const STEP_META = [
  { title: "Budget & Scale", subtitle: "Set your spend limit, headcount & duration", icon: Wallet },
  { title: "Region & Store", subtitle: "Pick your city/state and local mart", icon: MapPin },
  { title: "Diet & Exclusions", subtitle: "Dietary filter, macro goal & allergies", icon: UtensilsCrossed },
  { title: "Kitchen & Effort", subtitle: "Appliances, cold storage & batch cooking", icon: Refrigerator },
  { title: "Pantry Check", subtitle: "Tap staples you already have at home", icon: ChefHat },
] as const;

const DIET_OPTIONS: { value: DietType; label: string; desc: string }[] = [
  { value: "veg", label: "Vegetarian", desc: "Dairy + plant-based" },
  { value: "non_veg", label: "Non-Veg", desc: "All meats, fish, eggs & veg" },
  { value: "eggetarian", label: "Eggetarian", desc: "Veg + whole eggs" },
  { value: "vegan", label: "Vegan", desc: "100% plant-based" },
];

const GOAL_OPTIONS: { value: MacroGoal; label: string; desc: string }[] = [
  { value: "high_protein", label: "High-Protein", desc: "Maximizes protein per rupee/dollar" },
  { value: "balanced", label: "Balanced", desc: "Everyday sustainable macros" },
  { value: "weight_loss", label: "Weight Loss", desc: "Higher satiety, lower kcal" },
  { value: "high_carb", label: "Bulking / High-Carb", desc: "Energy-dense whole grains" },
];

const COMMON_ALLERGIES = [
  { value: "lactose", label: "Lactose / Dairy" },
  { value: "nuts", label: "Peanuts & Tree Nuts" },
  { value: "gluten", label: "Gluten / Wheat" },
  { value: "soy", label: "Soy" },
  { value: "eggs", label: "Eggs" },
  { value: "fish", label: "Fish" },
];

const COLD_STORAGE: { value: Appliance; label: string; hint: string }[] = [
  { value: "fridge", label: "Refrigerator", hint: "Enables 7-day shopping trips & chilled dairy/meat" },
  { value: "freezer", label: "Freezer", hint: "Unlocks freeze tips for multi-day meats & greens" },
];

const COOKING_GEAR: { value: Appliance; label: string }[] = [
  { value: "gas_stove", label: "Gas Stove" },
  { value: "induction", label: "Induction" },
  { value: "pressure_cooker", label: "Pressure Cooker" },
  { value: "microwave", label: "Microwave" },
  { value: "air_fryer", label: "Air Fryer" },
  { value: "oven", label: "Oven" },
  { value: "electric_kettle", label: "Electric Kettle" },
];

export function SetupWizard({
  regions,
  isLoadingRegions,
  isGenerating,
  errorMessage,
  hasPreviousPlan,
  onGenerate,
  onRunItBack,
}: SetupWizardProps) {
  const {
    profile,
    budgetMinorUnits,
    people,
    days,
    mealsPerDay,
    hasCompletedSetup,
    carryoverInventory,
    setProfile,
    setScale,
    setHasCompletedSetup,
    setCarryoverInventory,
  } = usePlannerStore();

  const [step, setStep] = useState(1);
  const [quickMode, setQuickMode] = useState(hasCompletedSetup);
  const [blacklistQuery, setBlacklistQuery] = useState("");
  const [carryoverQuery, setCarryoverQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");

  const selectedRegion = regions.find((r) => r.id === profile.regionId) ?? regions[0];
  const selectedStore =
    selectedRegion?.stores.find((s) => s.id === profile.storeId) ?? selectedRegion?.stores[0];
  const currency = selectedRegion?.currency_code ?? "INR";

  const pantryQuery = usePantryStaples(selectedRegion?.id ?? "");
  const allIngredientsQuery = useRegionalIngredients(selectedRegion?.id ?? "");

  const countries = useMemo(() => {
    const raw = new Set(regions.map((r) => r.country_code));
    const groups: { code: string; label: string }[] = [];
    if (raw.has("IN")) groups.push({ code: "IN", label: "India" });
    if (raw.has("US")) groups.push({ code: "US", label: "United States" });
    if (["DE", "FR", "IT"].some((c) => raw.has(c))) {
      groups.push({ code: "EU", label: "European Union" });
    }
    return groups;
  }, [regions]);

  const filteredRegions = useMemo(() => {
    if (countryFilter === "ALL") return regions;
    if (countryFilter === "EU") {
      return regions.filter((r) => ["DE", "FR", "IT"].includes(r.country_code));
    }
    return regions.filter((r) => r.country_code === countryFilter);
  }, [regions, countryFilter]);

  const filteredBlacklistOptions = useMemo(() => {
    const q = blacklistQuery.trim().toLowerCase();
    const list = allIngredientsQuery.data?.ingredients ?? [];
    if (!q) return [];
    return list
      .filter(
        (i) =>
          i.canonical_name.toLowerCase().includes(q) &&
          !profile.excludedIngredientIds.includes(i.ingredient_id),
      )
      .slice(0, 8);
  }, [allIngredientsQuery.data, blacklistQuery, profile.excludedIngredientIds]);

  const selectedBlacklistItems = useMemo(() => {
    const list = allIngredientsQuery.data?.ingredients ?? [];
    return list.filter((i) => profile.excludedIngredientIds.includes(i.ingredient_id));
  }, [allIngredientsQuery.data, profile.excludedIngredientIds]);

  const filteredCarryoverOptions = useMemo(() => {
    const q = carryoverQuery.trim().toLowerCase();
    const list = allIngredientsQuery.data?.ingredients ?? [];
    if (!q) return [];
    return list
      .filter(
        (i) =>
          i.canonical_name.toLowerCase().includes(q) &&
          !carryoverInventory.some((c) => c.ingredient_id === i.ingredient_id),
      )
      .slice(0, 6);
  }, [allIngredientsQuery.data, carryoverQuery, carryoverInventory]);

  const toggleCarryoverItem = (ingredientId: string) => {
    const exists = carryoverInventory.some((c) => c.ingredient_id === ingredientId);
    if (exists) {
      setCarryoverInventory(
        carryoverInventory.filter((c) => c.ingredient_id !== ingredientId),
      );
    } else {
      setCarryoverInventory([
        ...carryoverInventory,
        { ingredient_id: ingredientId, quantity_base: 500 },
      ]);
      setCarryoverQuery("");
    }
  };

  const budgetPresets =
    currency === "INR"
      ? [150_000, 200_000, 350_000, 600_000]
      : currency === "EUR"
        ? [4_500, 7_500, 11_000, 18_000]
        : [5_000, 8_000, 12_000, 20_000];

  const toggleAllergy = (val: string) => {
    const exists = profile.allergies.includes(val);
    setProfile({
      allergies: exists
        ? profile.allergies.filter((a) => a !== val)
        : [...profile.allergies, val],
    });
  };

  const toggleAppliance = (app: Appliance) => {
    const exists = profile.appliances.includes(app);
    setProfile({
      appliances: exists
        ? profile.appliances.filter((a) => a !== app)
        : [...profile.appliances, app],
    });
  };

  const togglePantry = (id: string) => {
    const exists = profile.pantryIngredientIds.includes(id);
    setProfile({
      pantryIngredientIds: exists
        ? profile.pantryIngredientIds.filter((p) => p !== id)
        : [...profile.pantryIngredientIds, id],
    });
  };

  const handleFinishWizard = () => {
    setHasCompletedSetup(true);
    onGenerate();
  };

  // Returning user "My Kitchen" Quick-Generate view
  if (quickMode && hasCompletedSetup && selectedRegion && selectedStore) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-10">
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-card to-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <Badge variant="accent">
                <Sparkles className="h-3 w-3" /> My Kitchen Saved
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQuickMode(false);
                  setStep(1);
                }}
              >
                Edit Kitchen &amp; Store
              </Button>
            </div>
            <CardTitle className="pt-1 text-xl">Quick Plan Generator</CardTitle>
            <CardDescription>
              {selectedRegion.sub_region} · {selectedStore.name} ·{" "}
              {DIET_OPTIONS.find((d) => d.value === profile.dietType)?.label} ·{" "}
              {profile.pantryIngredientIds.length} pantry staples owned
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Total Grocery Budget ({currency})
              </label>
              <Input
                type="number"
                min={1}
                value={minorToMajorUnits(budgetMinorUnits) || ""}
                onChange={(e) =>
                  setScale({ budgetMinorUnits: majorToMinorUnits(Number(e.target.value)) })
                }
              />
              <div className="flex flex-wrap gap-2">
                {budgetPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setScale({ budgetMinorUnits: preset })}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      budgetMinorUnits === preset
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary/70 text-foreground hover:bg-secondary",
                    )}
                  >
                    {formatMinorUnits(preset, currency)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Duration
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[3, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setScale({ days: d })}
                      className={cn(
                        "h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        days === d
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {d} days
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  People
                </label>
                <div className="flex h-10 items-center justify-between rounded-xl border border-border bg-card px-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => setScale({ people: Math.max(1, people - 1) })}
                  >
                    -
                  </Button>
                  <span className="text-sm font-semibold">{people}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => setScale({ people: Math.min(8, people + 1) })}
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {errorMessage}
              </div>
            )}

            {/* Clear My Fridge Carryover (V2) */}
            <div className="space-y-2 rounded-2xl border border-border bg-secondary/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  Clear My Fridge (Use Leftovers First)
                </span>
                <Badge variant="outline">{carryoverInventory.length} items</Badge>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={carryoverQuery}
                  onChange={(e) => setCarryoverQuery(e.target.value)}
                  placeholder="Add leftover item (e.g. Chicken, Paneer, Spinach)"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              {filteredCarryoverOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {filteredCarryoverOptions.map((item) => (
                    <button
                      key={item.ingredient_id}
                      type="button"
                      onClick={() => toggleCarryoverItem(item.ingredient_id)}
                      className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium hover:border-primary cursor-pointer"
                    >
                      + {item.canonical_name}
                    </button>
                  ))}
                </div>
              )}
              {carryoverInventory.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {carryoverInventory.map((c) => {
                    const name =
                      allIngredientsQuery.data?.ingredients.find(
                        (i) => i.ingredient_id === c.ingredient_id,
                      )?.canonical_name ?? "Leftover";
                    return (
                      <Badge key={c.ingredient_id} variant="accent" className="pr-1">
                        {name}
                        <button
                          type="button"
                          onClick={() => toggleCarryoverItem(c.ingredient_id)}
                          className="ml-1 rounded-full p-0.5 hover:bg-emerald-200/60 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                className="w-full"
                disabled={isGenerating}
                onClick={onGenerate}
              >
                {isGenerating ? "Solving Regional Plan..." : "Generate Grocery & Meal Plan"}
              </Button>
              {hasPreviousPlan && onRunItBack && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isGenerating}
                  onClick={onRunItBack}
                >
                  <Repeat className="h-4 w-4" />
                  Run It Back (Shuffle 30% Dishes)
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentMeta = STEP_META[step - 1];
  const StepIcon = currentMeta.icon;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-10">
      {/* Progress Header */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
            <StepIcon className="h-3.5 w-3.5" />
            Step {step} of 5 · {currentMeta.title}
          </span>
          {hasCompletedSetup && (
            <button
              type="button"
              onClick={() => setQuickMode(true)}
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline cursor-pointer"
            >
              Quick Mode
            </button>
          )}
        </div>
        <Progress value={(step / 5) * 100} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="font-display text-xl">{currentMeta.title}</CardTitle>
          <CardDescription>{currentMeta.subtitle}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* STEP 1: BUDGET & SCALE */}
          {step === 1 && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Total Grocery Budget ({currency})
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Enter budget"
                  value={minorToMajorUnits(budgetMinorUnits) || ""}
                  onChange={(e) =>
                    setScale({ budgetMinorUnits: majorToMinorUnits(Number(e.target.value)) })
                  }
                />
                <div className="flex flex-wrap gap-2">
                  {budgetPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setScale({ budgetMinorUnits: preset })}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        budgetMinorUnits === preset
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary/70 hover:bg-secondary",
                      )}
                    >
                      {formatMinorUnits(preset, currency)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Duration
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[3, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setScale({ days: d })}
                      className={cn(
                        "h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                        days === d
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                {days > 7 && (
                  <p className="text-xs text-muted-foreground">
                    Plans &gt;7 days automatically split into Bulk Day 1 + Fresh Restock trips so
                    nothing spoils.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    People
                  </label>
                  <div className="flex h-11 items-center justify-between rounded-xl border border-border px-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() => setScale({ people: Math.max(1, people - 1) })}
                    >
                      -
                    </Button>
                    <span className="text-sm font-semibold">{people}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() => setScale({ people: Math.min(8, people + 1) })}
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Meals / Day
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[2, 3, 4].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setScale({ mealsPerDay: m })}
                        className={cn(
                          "h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                          mealsPerDay === m
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* STEP 2: REGION & STORE */}
          {step === 2 && (
            <>
              {isLoadingRegions ? (
                <p className="text-sm text-muted-foreground">Loading regional catalogs...</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Country
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCountryFilter("ALL")}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
                          countryFilter === "ALL"
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/70",
                        )}
                      >
                        All Markets
                      </button>
                      {countries.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => setCountryFilter(c.code)}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
                            countryFilter === c.code
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-secondary/70",
                          )}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Sub-Region / Cuisine
                    </label>
                    <div className="space-y-2">
                      {filteredRegions.map((r) => {
                        const active = selectedRegion?.id === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setProfile({
                                regionId: r.id,
                                storeId: r.stores[0]?.id ?? "",
                                pantryIngredientIds: [],
                                excludedIngredientIds: [],
                              });
                              setScale({
                                budgetMinorUnits:
                                  r.currency_code === "INR"
                                    ? 200_000
                                    : r.currency_code === "EUR"
                                      ? 11_000
                                      : 12_000,
                              });
                            }}
                            className={cn(
                              "flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                              active
                                ? "border-primary bg-accent/60"
                                : "border-border bg-card hover:bg-secondary/50",
                            )}
                          >
                            <div>
                              <p className="text-sm font-semibold">{r.sub_region}</p>
                              <p className="text-xs text-muted-foreground">
                                {r.country_code} · Currency {r.currency_code} ·{" "}
                                {r.display_unit_system === "us_customary" ? "oz / lb / cups" : "g / kg / ml"}
                              </p>
                            </div>
                            {active && <Check className="h-4 w-4 text-primary" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedRegion && (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Local Mart
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedRegion.stores.map((st) => {
                          const active = selectedStore?.id === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setProfile({ storeId: st.id })}
                              className={cn(
                                "flex items-center justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer",
                                active
                                  ? "border-primary bg-accent/60"
                                  : "border-border bg-card hover:bg-secondary/50",
                              )}
                            >
                              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                                <Store className="h-4 w-4 text-primary" />
                                {st.name}
                              </span>
                              {active && <Check className="h-4 w-4 text-primary" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* STEP 3: DIET, GOALS & EXCLUSIONS */}
          {step === 3 && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Diet Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {DIET_OPTIONS.map((opt) => {
                    const active = profile.dietType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setProfile({ dietType: opt.value })}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-muted-foreground">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Macro &amp; Diet Goal
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GOAL_OPTIONS.map((g) => {
                    const active = profile.goal === g.value;
                    return (
                      <button
                        key={g.value}
                        type="button"
                        onClick={() => setProfile({ goal: g.value })}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <p className="text-sm font-semibold">{g.label}</p>
                        <p className="text-xs text-muted-foreground">{g.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Allergies
                </label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_ALLERGIES.map((al) => {
                    const active = profile.allergies.includes(al.value);
                    return (
                      <button
                        key={al.value}
                        type="button"
                        onClick={() => toggleAllergy(al.value)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "border-destructive bg-red-50 text-red-800"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {active ? `✕ ${al.label}` : al.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Never Suggest (Blacklist Ingredients)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={blacklistQuery}
                    onChange={(e) => setBlacklistQuery(e.target.value)}
                    placeholder="Search ingredient to exclude (e.g. Okra, Mushrooms)"
                    className="pl-9"
                  />
                </div>
                {filteredBlacklistOptions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-secondary/40 p-2">
                    {filteredBlacklistOptions.map((item) => (
                      <button
                        key={item.ingredient_id}
                        type="button"
                        onClick={() => {
                          setProfile({
                            excludedIngredientIds: [
                              ...profile.excludedIngredientIds,
                              item.ingredient_id,
                            ],
                          });
                          setBlacklistQuery("");
                        }}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium hover:border-primary cursor-pointer"
                      >
                        + {item.canonical_name}
                      </button>
                    ))}
                  </div>
                )}
                {selectedBlacklistItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedBlacklistItems.map((item) => (
                      <Badge key={item.ingredient_id} variant="destructive" className="pr-1.5">
                        {item.canonical_name}
                        <button
                          type="button"
                          aria-label={`Remove ${item.canonical_name}`}
                          onClick={() =>
                            setProfile({
                              excludedIngredientIds: profile.excludedIngredientIds.filter(
                                (id) => id !== item.ingredient_id,
                              ),
                            })
                          }
                          className="ml-1 rounded-full p-0.5 hover:bg-red-200/60 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* STEP 4: KITCHEN APPLIANCES & EFFORT */}
          {step === 4 && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cold Storage (Controls Trip Splitting &amp; Shelf Life)
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {COLD_STORAGE.map((item) => {
                    const active = profile.appliances.includes(item.value);
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => toggleAppliance(item.value)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <div>
                          <p className="text-sm font-semibold">{item.label}</p>
                          <p className="text-xs text-muted-foreground">{item.hint}</p>
                        </div>
                        <div
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full border",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card",
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cooking Appliances
                </label>
                <div className="flex flex-wrap gap-2">
                  {COOKING_GEAR.map((gear) => {
                    const active = profile.appliances.includes(gear.value);
                    return (
                      <button
                        key={gear.value}
                        type="button"
                        onClick={() => toggleAppliance(gear.value)}
                        className={cn(
                          "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {gear.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Max Prep Time Per Meal
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 15, label: "15 min" },
                    { val: 30, label: "30 min" },
                    { val: 45, label: "45+ min" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setProfile({ maxPrepTimeMins: opt.val })}
                      className={cn(
                        "h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        profile.maxPrepTimeMins === opt.val
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 p-3.5">
                <div className="pr-3">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Flame className="h-4 w-4 text-primary" />
                    Cook Once, Eat Twice
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Doubles dinner portions for next day&apos;s lunch to cut cooking time &amp; waste.
                  </p>
                </div>
                <Switch
                  checked={profile.cookOnceEatTwice}
                  onCheckedChange={(checked) => setProfile({ cookOnceEatTwice: checked })}
                />
              </div>
            </>
          )}

          {/* STEP 5: PANTRY CHECK */}
          {step === 5 && (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Owned staples are excluded from your grocery spend.
                </p>
                <Badge variant="accent">{profile.pantryIngredientIds.length} selected</Badge>
              </div>

              {pantryQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading regional pantry staples...</p>
              ) : (
                <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
                  {(pantryQuery.data?.staples ?? []).map((st) => {
                    const owned = profile.pantryIngredientIds.includes(st.ingredient_id);
                    return (
                      <button
                        key={st.ingredient_id}
                        type="button"
                        onClick={() => togglePantry(st.ingredient_id)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer",
                          owned
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <span className="truncate pr-1">{st.canonical_name}</span>
                        {owned && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {errorMessage}
                </div>
              )}
            </>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center gap-3 pt-2">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => s - 1)}
                className="flex-1"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            )}
            {step < 5 ? (
              <Button
                type="button"
                onClick={() => {
                  trackEvent("wizard_step_completed", { step });
                  setStep((s) => s + 1);
                }}
                disabled={step === 2 && (!selectedRegion || !selectedStore)}
                className="flex-1"
              >
                Next: {STEP_META[step].title}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinishWizard}
                disabled={isGenerating || !selectedRegion || !selectedStore}
                className="flex-1"
              >
                {isGenerating ? "Solving Plan..." : "Generate My Plan"}
              </Button>
            )}
          </div>
        </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
