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
  RotateCcw,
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
import {
  SPRING_SNAPPY,
  STAGGER_GRID_VARIANTS,
  STAGGER_ITEM_VARIANTS,
  WIZARD_STEP_VARIANTS,
} from "@/lib/motion";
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
  onResetAll?: () => void;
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
  onResetAll,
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
    clearPriceOverrides,
  } = usePlannerStore();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [quickMode, setQuickMode] = useState(hasCompletedSetup);
  const [blacklistQuery, setBlacklistQuery] = useState("");
  const [carryoverQuery, setCarryoverQuery] = useState("");
  const [pantryQueryText, setPantryQueryText] = useState("");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(1, Math.min(5, nextStep));
    setDirection(clamped >= step ? 1 : -1);
    setStep(clamped);
  };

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

  const filteredPantryStaples = useMemo(() => {
    const list = pantryQuery.data?.staples ?? [];
    const q = pantryQueryText.trim().toLowerCase();
    if (!q) return list;
    return list.filter((st) => st.canonical_name.toLowerCase().includes(q));
  }, [pantryQuery.data, pantryQueryText]);

  const hasCookingGear = COOKING_GEAR.some((g) => profile.appliances.includes(g.value));
  const hasFridge = profile.appliances.includes("fridge");
  const isBudgetValid = Number.isFinite(budgetMinorUnits) && budgetMinorUnits > 0;

  const selectRegionAndDefaults = (r: RegionDto) => {
    clearPriceOverrides();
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
  };

  const handleCountrySelect = (code: string) => {
    setCountryFilter(code);
    const matching =
      code === "ALL"
        ? regions
        : code === "EU"
          ? regions.filter((r) => ["DE", "FR", "IT"].includes(r.country_code))
          : regions.filter((r) => r.country_code === code);
    if (matching.length > 0 && !matching.some((r) => r.id === selectedRegion?.id)) {
      selectRegionAndDefaults(matching[0]);
    }
  };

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
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-10"
      >
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:border-emerald-500/25 dark:from-emerald-950/35">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="accent">
                <Sparkles className="h-3 w-3" /> My Kitchen Saved
              </Badge>
              <div className="flex items-center gap-1">
                {onResetAll && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQuickMode(false);
                      setStep(1);
                      onResetAll();
                    }}
                    className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuickMode(false);
                    setDirection(-1);
                    setStep(1);
                  }}
                >
                  Edit Kitchen &amp; Store
                </Button>
              </div>
            </div>
            <CardTitle className="pt-1 font-display text-xl">Quick Plan Generator</CardTitle>
            <CardDescription>
              {selectedRegion.sub_region} · {selectedStore.name} ·{" "}
              {DIET_OPTIONS.find((d) => d.value === profile.dietType)?.label} ·{" "}
              {profile.pantryIngredientIds.length} pantry{" "}
              {profile.pantryIngredientIds.length === 1 ? "staple" : "staples"} owned
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="quick-budget-input"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Total Grocery Budget ({currency})
              </label>
              <Input
                id="quick-budget-input"
                type="number"
                min={1}
                placeholder="Enter positive budget"
                value={minorToMajorUnits(budgetMinorUnits) || ""}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setScale({
                    budgetMinorUnits: Number.isFinite(val) ? majorToMinorUnits(val) : 0,
                  });
                }}
              />
              {!isBudgetValid && (
                <p className="text-xs font-medium text-destructive">
                  Enter a grocery budget greater than 0.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {budgetPresets.map((preset) => (
                  <motion.button
                    key={preset}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setScale({ budgetMinorUnits: preset })}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      budgetMinorUnits === preset
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-secondary/70 text-foreground hover:bg-secondary",
                    )}
                  >
                    {formatMinorUnits(preset, currency)}
                  </motion.button>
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
                    <motion.button
                      key={d}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setScale({ days: d })}
                      className={cn(
                        "h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        days === d
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {d} days
                    </motion.button>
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
                    aria-label="Decrease people"
                    disabled={people <= 1}
                    className="h-8 w-8 p-0"
                    onClick={() => setScale({ people: Math.max(1, people - 1) })}
                  >
                    -
                  </Button>
                  <motion.span
                    key={people}
                    initial={{ scale: 1.25, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_SNAPPY}
                    className="text-sm font-bold"
                  >
                    {people}
                  </motion.span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Increase people"
                    disabled={people >= 8}
                    className="h-8 w-8 p-0"
                    onClick={() => setScale({ people: Math.min(8, people + 1) })}
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                {errorMessage}
              </div>
            )}

            {/* Clear My Fridge Carryover (V2) */}
            <div className="space-y-2 rounded-2xl border border-border bg-secondary/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  Clear My Fridge (Use Leftovers First)
                </span>
                <Badge variant="outline" className="whitespace-nowrap">
                  {carryoverInventory.length}{" "}
                  {carryoverInventory.length === 1 ? "item" : "items"}
                </Badge>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  aria-label="Add leftover ingredient"
                  value={carryoverQuery}
                  onChange={(e) => setCarryoverQuery(e.target.value)}
                  placeholder="Add leftover (e.g. Paneer, Rice)"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              {carryoverQuery.trim().length > 0 && filteredCarryoverOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No matching ingredients in {selectedRegion.sub_region}.
                </p>
              ) : (
                filteredCarryoverOptions.length > 0 && (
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
                )
              )}
              {carryoverInventory.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <AnimatePresence mode="popLayout">
                    {carryoverInventory.map((c) => {
                      const name =
                        allIngredientsQuery.data?.ingredients.find(
                          (i) => i.ingredient_id === c.ingredient_id,
                        )?.canonical_name ?? "Leftover";
                      return (
                        <motion.div
                          key={c.ingredient_id}
                          layout
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.8, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                        >
                          <Badge variant="accent" className="pr-1">
                            {name}
                            <button
                              type="button"
                              aria-label={`Remove ${name}`}
                              onClick={() => toggleCarryoverItem(c.ingredient_id)}
                              className="ml-1 rounded-full p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-500/30 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {isGenerating && (
              <div className="space-y-2 rounded-2xl border border-border bg-secondary/40 p-3">
                <p className="text-xs font-semibold text-primary">
                  Matching store packs &amp; spoilage sequence...
                </p>
                <div className="shimmer-bar h-3 w-3/4 rounded-full bg-muted" />
                <div className="shimmer-bar h-3 w-1/2 rounded-full bg-muted" />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                className="w-full"
                disabled={isGenerating || !isBudgetValid}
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
      </motion.div>
    );
  }

  const currentMeta = STEP_META[step - 1];
  const StepIcon = currentMeta.icon;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-10">
      {/* Animated 5-Step Segmented Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <motion.span
            key={step}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-1.5 font-semibold text-primary"
          >
            <StepIcon className="h-3.5 w-3.5" />
            Step {step} of 5 · {currentMeta.title}
          </motion.span>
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

        <div className="grid grid-cols-5 gap-1.5">
          {STEP_META.map((meta, idx) => {
            const num = idx + 1;
            const isCurrent = step === num;
            const isDone = num < step;
            const canJump = hasCompletedSetup || num <= step;
            return (
              <button
                key={meta.title}
                type="button"
                aria-label={`Go to step ${num}: ${meta.title}`}
                disabled={!canJump}
                onClick={() => {
                  if (canJump && num !== step) goToStep(num);
                }}
                className={cn(
                  "relative flex h-8 items-center justify-center gap-1 rounded-xl border text-[11px] font-bold transition-colors",
                  isCurrent
                    ? "border-primary/40 text-primary-foreground"
                    : isDone
                      ? "border-emerald-300/60 bg-accent/70 text-accent-foreground hover:bg-accent cursor-pointer dark:border-emerald-500/30"
                      : canJump
                        ? "border-border bg-card text-foreground hover:bg-secondary cursor-pointer"
                        : "border-border bg-secondary/40 text-muted-foreground/70 cursor-default",
                )}
              >
                {isCurrent && (
                  <motion.span
                    layoutId="wizard-step-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[11px] bg-primary shadow-xs"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  {isDone ? <Check className="h-3 w-3" /> : num}
                </span>
              </button>
            );
          })}
        </div>
        <Progress value={(step / 5) * 100} />
      </div>

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={step}
          custom={direction}
          variants={WIZARD_STEP_VARIANTS}
          initial="enter"
          animate="center"
          exit="exit"
        >
          <Card className="overflow-hidden shadow-sm">
        <CardHeader>
          <CardTitle className="font-display text-xl">{currentMeta.title}</CardTitle>
          <CardDescription>{currentMeta.subtitle}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* STEP 1: BUDGET & SCALE */}
          {step === 1 && (
            <motion.div
              variants={STAGGER_GRID_VARIANTS}
              initial="hidden"
              animate="visible"
              className="space-y-5"
            >
              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label
                  htmlFor="step1-budget-input"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Total Grocery Budget ({currency})
                </label>
                <Input
                  id="step1-budget-input"
                  type="number"
                  min={1}
                  placeholder="Enter positive budget"
                  value={minorToMajorUnits(budgetMinorUnits) || ""}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value));
                    setScale({
                      budgetMinorUnits: Number.isFinite(val) ? majorToMinorUnits(val) : 0,
                    });
                  }}
                />
                {!isBudgetValid && (
                  <p className="text-xs font-medium text-destructive">
                    Enter a grocery budget greater than 0 to continue.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {budgetPresets.map((preset) => (
                    <motion.button
                      key={preset}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setScale({ budgetMinorUnits: preset })}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        budgetMinorUnits === preset
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-secondary/70 hover:bg-secondary",
                      )}
                    >
                      {formatMinorUnits(preset, currency)}
                    </motion.button>
                  ))}
                </div>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Duration
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[3, 7, 14, 30].map((d) => (
                    <motion.button
                      key={d}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setScale({ days: d })}
                      className={cn(
                        "h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                        days === d
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {d}d
                    </motion.button>
                  ))}
                </div>
                <AnimatePresence>
                  {days > 7 && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden text-xs text-muted-foreground"
                    >
                      Plans &gt;7 days automatically split into Bulk Day 1 + Fresh Restock trips so
                      nothing spoils.
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    People
                  </label>
                  <div className="flex h-11 items-center justify-between rounded-xl border border-border px-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Decrease people"
                      disabled={people <= 1}
                      className="h-8 w-8 p-0"
                      onClick={() => setScale({ people: Math.max(1, people - 1) })}
                    >
                      -
                    </Button>
                    <motion.span
                      key={people}
                      initial={{ scale: 1.25, opacity: 0.6 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING_SNAPPY}
                      className="text-sm font-bold"
                    >
                      {people}
                    </motion.span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Increase people"
                      disabled={people >= 8}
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
                      <motion.button
                        key={m}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setScale({ mealsPerDay: m })}
                        className={cn(
                          "h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                          mealsPerDay === m
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {m}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}

          {/* STEP 2: REGION & STORE */}
          {step === 2 && (
            <motion.div
              variants={STAGGER_GRID_VARIANTS}
              initial="hidden"
              animate="visible"
              className="space-y-5"
            >
              {isLoadingRegions ? (
                <div className="space-y-2.5">
                  <div className="shimmer-bar h-14 rounded-xl bg-muted" />
                  <div className="shimmer-bar h-14 rounded-xl bg-muted" />
                  <div className="shimmer-bar h-14 rounded-xl bg-muted" />
                </div>
              ) : (
                <>
                  <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Country
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[{ code: "ALL", label: "All Markets" }, ...countries].map((c) => {
                        const active = countryFilter === c.code;
                        return (
                          <motion.button
                            key={c.code}
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => handleCountrySelect(c.code)}
                            className={cn(
                              "relative rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                              active
                                ? "border-primary/40 text-primary-foreground"
                                : "border-border bg-secondary/70 text-foreground hover:bg-secondary",
                            )}
                          >
                            {active && (
                              <motion.span
                                layoutId="wizard-country-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-full bg-primary"
                              />
                            )}
                            <span className="relative z-10">{c.label}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>

                  <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Sub-Region / Cuisine ({filteredRegions.length})
                    </label>
                    <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {filteredRegions.map((r) => {
                        const active = selectedRegion?.id === r.id;
                        return (
                          <motion.button
                            key={r.id}
                            type="button"
                            layout
                            whileTap={{ scale: 0.985 }}
                            onClick={() => selectRegionAndDefaults(r)}
                            className={cn(
                              "flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer",
                              active
                                ? "border-primary bg-accent/60 shadow-xs"
                                : "border-border bg-card hover:bg-secondary/50",
                            )}
                          >
                            <div className="min-w-0 pr-2">
                              <p className="truncate text-sm font-semibold">{r.sub_region}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {r.country_code} · {r.currency_code} ·{" "}
                                {r.display_unit_system === "us_customary" ? "oz / lb / cups" : "g / kg / ml"}
                              </p>
                            </div>
                            <AnimatePresence>
                              {active && (
                                <motion.span
                                  initial={{ scale: 0.5, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.5, opacity: 0 }}
                                  transition={SPRING_SNAPPY}
                                >
                                  <Check className="h-4 w-4 text-primary" />
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>

                  {selectedRegion && (
                    <motion.div
                      key={selectedRegion.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-2"
                    >
                      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Local Mart
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedRegion.stores.map((st) => {
                          const active = selectedStore?.id === st.id;
                          return (
                            <motion.button
                              key={st.id}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => setProfile({ storeId: st.id })}
                              className={cn(
                                "flex items-center justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer",
                                active
                                  ? "border-primary bg-accent/60 shadow-xs"
                                  : "border-border bg-card hover:bg-secondary/50",
                              )}
                            >
                              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                                <Store className="h-4 w-4 text-primary" />
                                {st.name}
                              </span>
                              {active && <Check className="h-4 w-4 text-primary" />}
                            </motion.button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* STEP 3: DIET, GOALS & EXCLUSIONS */}
          {step === 3 && (
            <motion.div
              variants={STAGGER_GRID_VARIANTS}
              initial="hidden"
              animate="visible"
              className="space-y-5"
            >
              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Diet Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {DIET_OPTIONS.map((opt) => {
                    const active = profile.dietType === opt.value;
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setProfile({ dietType: opt.value })}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60 shadow-xs"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-muted-foreground">{opt.desc}</p>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Macro &amp; Diet Goal
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GOAL_OPTIONS.map((g) => {
                    const active = profile.goal === g.value;
                    return (
                      <motion.button
                        key={g.value}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setProfile({ goal: g.value })}
                        className={cn(
                          "rounded-xl border p-3 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60 shadow-xs"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <p className="text-sm font-semibold">{g.label}</p>
                        <p className="text-xs text-muted-foreground">{g.desc}</p>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Allergies
                </label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_ALLERGIES.map((al) => {
                    const active = profile.allergies.includes(al.value);
                    return (
                      <motion.button
                        key={al.value}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => toggleAllergy(al.value)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "border-destructive bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {active ? `✕ ${al.label}` : al.label}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label
                  htmlFor="blacklist-search-input"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Never Suggest (Blacklist Ingredients)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="blacklist-search-input"
                    value={blacklistQuery}
                    onChange={(e) => setBlacklistQuery(e.target.value)}
                    placeholder="Exclude ingredient (e.g. Okra)"
                    className="pl-9"
                  />
                </div>
                {blacklistQuery.trim().length > 0 && filteredBlacklistOptions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No matching ingredients found for &ldquo;{blacklistQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  filteredBlacklistOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-secondary/40 p-2">
                      {filteredBlacklistOptions.map((item) => (
                        <motion.button
                          key={item.ingredient_id}
                          type="button"
                          whileTap={{ scale: 0.94 }}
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
                        </motion.button>
                      ))}
                    </div>
                  )
                )}
                {selectedBlacklistItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <AnimatePresence mode="popLayout">
                      {selectedBlacklistItems.map((item) => (
                        <motion.div
                          key={item.ingredient_id}
                          layout
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.8, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                        >
                          <Badge variant="destructive" className="pr-1.5">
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
                              className="ml-1 rounded-full p-0.5 hover:bg-red-200/60 dark:hover:bg-red-500/30 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}

          {/* STEP 4: KITCHEN APPLIANCES & EFFORT */}
          {step === 4 && (
            <motion.div
              variants={STAGGER_GRID_VARIANTS}
              initial="hidden"
              animate="visible"
              className="space-y-5"
            >
              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cold Storage (Controls Trip Splitting &amp; Shelf Life)
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {COLD_STORAGE.map((item) => {
                    const active = profile.appliances.includes(item.value);
                    return (
                      <motion.button
                        key={item.value}
                        type="button"
                        whileTap={{ scale: 0.985 }}
                        onClick={() => toggleAppliance(item.value)}
                        className={cn(
                          "flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-accent/60 shadow-xs"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <div>
                          <p className="text-sm font-semibold">{item.label}</p>
                          <p className="text-xs text-muted-foreground">{item.hint}</p>
                        </div>
                        <motion.div
                          animate={{ scale: active ? 1 : 0.92 }}
                          transition={SPRING_SNAPPY}
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full border",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card",
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </motion.div>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cooking Appliances
                </label>
                <div className="flex flex-wrap gap-2">
                  {COOKING_GEAR.map((gear) => {
                    const active = profile.appliances.includes(gear.value);
                    return (
                      <motion.button
                        key={gear.value}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => toggleAppliance(gear.value)}
                        className={cn(
                          "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border bg-card hover:bg-secondary",
                        )}
                      >
                        {gear.label}
                      </motion.button>
                    );
                  })}
                </div>
                {!hasCookingGear && (
                  <p className="text-xs font-medium text-destructive">
                    Select at least one cooking appliance to continue.
                  </p>
                )}
              </motion.div>

              <Separator />

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Max Prep Time Per Meal
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 15, label: "15 min" },
                    { val: 30, label: "30 min" },
                    { val: 45, label: "45+ min" },
                  ].map((opt) => (
                    <motion.button
                      key={opt.val}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setProfile({ maxPrepTimeMins: opt.val })}
                      className={cn(
                        "h-11 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
                        profile.maxPrepTimeMins === opt.val
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-card hover:bg-secondary",
                      )}
                    >
                      {opt.label}
                    </motion.button>
                  ))}
                </div>
              </motion.div>

              <motion.div
                variants={STAGGER_ITEM_VARIANTS}
                className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 p-3.5"
              >
                <div className="pr-3">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Flame className="h-4 w-4 text-orange-500" />
                    Cook Once, Eat Twice
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {hasFridge
                      ? "Doubles dinner portions for next day's lunch to cut cooking time & waste."
                      : "Requires a Refrigerator so overnight cooked leftovers stay food-safe."}
                  </p>
                </div>
                <Switch
                  disabled={!hasFridge}
                  checked={hasFridge && profile.cookOnceEatTwice}
                  onCheckedChange={(checked) => setProfile({ cookOnceEatTwice: checked })}
                />
              </motion.div>
            </motion.div>
          )}

          {/* STEP 5: PANTRY CHECK */}
          {step === 5 && (
            <motion.div
              variants={STAGGER_GRID_VARIANTS}
              initial="hidden"
              animate="visible"
              className="space-y-4"
            >
              <motion.div
                variants={STAGGER_ITEM_VARIANTS}
                className="flex items-center justify-between gap-2"
              >
                <p className="text-xs text-muted-foreground">
                  Owned staples are excluded from your grocery spend.
                </p>
                <Badge variant="accent" className="shrink-0 whitespace-nowrap">
                  {profile.pantryIngredientIds.length} selected
                </Badge>
              </motion.div>

              <motion.div variants={STAGGER_ITEM_VARIANTS} className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  aria-label="Filter pantry staples"
                  value={pantryQueryText}
                  onChange={(e) => setPantryQueryText(e.target.value)}
                  placeholder="Filter pantry staples (e.g. Rice, Oil)"
                  className="h-10 pl-9 text-xs"
                />
              </motion.div>

              {pantryQuery.isLoading ? (
                <div className="grid grid-cols-2 gap-2">
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="shimmer-bar h-10 rounded-xl bg-muted" />
                  ))}
                </div>
              ) : filteredPantryStaples.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No pantry staples match &ldquo;{pantryQueryText.trim()}&rdquo;.
                </p>
              ) : (
                <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
                  {filteredPantryStaples.map((st) => {
                    const owned = profile.pantryIngredientIds.includes(st.ingredient_id);
                    return (
                      <motion.button
                        key={st.ingredient_id}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => togglePantry(st.ingredient_id)}
                        className={cn(
                          "flex min-h-10 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium leading-tight transition-colors cursor-pointer",
                          owned
                            ? "border-primary bg-accent text-accent-foreground shadow-xs"
                            : "border-border bg-card hover:bg-secondary/50",
                        )}
                      >
                        <span className="line-clamp-2 pr-1">{st.canonical_name}</span>
                        <AnimatePresence>
                          {owned && (
                            <motion.span
                              initial={{ scale: 0.4, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.4, opacity: 0 }}
                              transition={SPRING_SNAPPY}
                            >
                              <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {isGenerating && (
                <div className="space-y-2 rounded-2xl border border-border bg-secondary/40 p-3">
                  <p className="text-xs font-semibold text-primary">
                    Building zero-waste regional plan &amp; store packs...
                  </p>
                  <div className="shimmer-bar h-3 w-4/5 rounded-full bg-muted" />
                  <div className="shimmer-bar h-3 w-3/5 rounded-full bg-muted" />
                </div>
              )}

              {errorMessage && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                  {errorMessage}
                </div>
              )}
            </motion.div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center gap-3 pt-2">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep(step - 1)}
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
                  goToStep(step + 1);
                }}
                disabled={
                  (step === 1 && !isBudgetValid) ||
                  (step === 2 && (!selectedRegion || !selectedStore)) ||
                  (step === 4 && !hasCookingGear)
                }
                className="flex-1"
              >
                Next: {STEP_META[step].title}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinishWizard}
                disabled={
                  isGenerating || !isBudgetValid || !selectedRegion || !selectedStore || !hasCookingGear
                }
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
