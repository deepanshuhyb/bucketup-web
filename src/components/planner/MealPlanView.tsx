"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Unlock,
} from "lucide-react";
import { CookModeModal } from "@/components/planner/CookModeModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { formatQuantity } from "@/lib/units";
import { cn } from "@/lib/utils";
import type { MealSlot, PlannedMealDto, PlanResponse } from "@/types/generated";

const SLOT_STYLE: Record<
  MealSlot,
  { label: string; badgeClass: string; accentBar: string; tintBg: string; Icon: typeof Sun }
> = {
  breakfast: {
    label: "Breakfast",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30",
    accentBar: "border-l-amber-400",
    tintBg: "bg-gradient-to-br from-amber-50/40 via-card to-card dark:from-amber-950/20",
    Icon: Sunrise,
  },
  lunch: {
    label: "Lunch",
    badgeClass:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30",
    accentBar: "border-l-emerald-500",
    tintBg: "bg-gradient-to-br from-emerald-50/40 via-card to-card dark:from-emerald-950/20",
    Icon: Sun,
  },
  snack: {
    label: "Snack",
    badgeClass:
      "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-500/30",
    accentBar: "border-l-rose-400",
    tintBg: "bg-gradient-to-br from-rose-50/40 via-card to-card dark:from-rose-950/20",
    Icon: Coffee,
  },
  dinner: {
    label: "Dinner",
    badgeClass:
      "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-500/30",
    accentBar: "border-l-indigo-400",
    tintBg: "bg-gradient-to-br from-indigo-50/40 via-card to-card dark:from-indigo-950/20",
    Icon: Moon,
  },
};

interface MealPlanViewProps {
  plan: PlanResponse;
  lockedMealKeys: string[];
  isSwapping: boolean;
  onToggleLock: (mealKey: string) => void;
  onSwapMeal: (day: number, mealSlot: MealSlot, mealKey: string, recipeId: string) => void;
}

export function MealPlanView({
  plan,
  lockedMealKeys,
  isSwapping,
  onToggleLock,
  onSwapMeal,
}: MealPlanViewProps) {
  const [activeMeal, setActiveMeal] = useState<PlannedMealDto | null>(null);
  const [cookMeal, setCookMeal] = useState<PlannedMealDto | null>(null);

  return (
    <>
      <div className="space-y-5">
        {plan.days.map((day) => (
          <section key={day.day} className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-base font-bold text-foreground">
                Day {day.day}{" "}
                <span className="text-xs font-sans font-medium text-muted-foreground">
                  · Trip {day.trip_index}
                </span>
              </h3>
              {day.day === 1 && (
                <Badge variant="warning">Shortest Shelf-Life First</Badge>
              )}
            </div>

            <div className="space-y-2.5">
              <AnimatePresence mode="popLayout">
                {day.meals.map((meal) => {
                  const isLocked = lockedMealKeys.includes(meal.meal_key);
                  const slotMeta = SLOT_STYLE[meal.meal_slot];
                  const SlotIcon = slotMeta.Icon;

                  return (
                    <motion.div
                      key={`${meal.meal_key}-${meal.recipe_id}`}
                      layout
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 380, damping: 28 }}
                      className={cn(
                        "rounded-2xl border border-l-4 p-4 shadow-xs transition-colors",
                        slotMeta.accentBar,
                        isLocked ? "border-primary/50 bg-accent/25" : cn("border-border", slotMeta.tintBg),
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                            slotMeta.badgeClass,
                          )}
                        >
                          <SlotIcon className="h-3 w-3" />
                          {slotMeta.label}
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          <Clock className="h-3 w-3" /> {meal.prep_time_mins}m
                        </span>

                        {meal.is_seasonal_highlight && (
                          <Badge variant="accent">In Season</Badge>
                        )}
                        {meal.is_batch_cooked && (
                          <Badge variant="accent">
                            <Flame className="h-3 w-3" /> Batch 2× → Day {day.day + 1} Lunch
                          </Badge>
                        )}
                        {meal.is_batch_leftover && (
                          <Badge variant="secondary">From Day {day.day - 1} Batch</Badge>
                        )}
                      </div>

                      <h4 className="mt-2 text-base font-bold leading-snug text-foreground">
                        {meal.recipe_name}
                      </h4>

                      <p className="mt-1 text-xs font-medium text-muted-foreground">
                        {meal.kcal_per_serving} kcal ·{" "}
                        <strong className="text-foreground">
                          {meal.protein_g_per_serving}g protein
                        </strong>{" "}
                        · {meal.servings} serving{meal.servings > 1 ? "s" : ""}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant={isLocked ? "default" : "outline"}
                          size="sm"
                          onClick={() => onToggleLock(meal.meal_key)}
                          className="h-8 rounded-xl px-2.5 text-xs"
                        >
                          {isLocked ? (
                            <>
                              <Lock className="h-3.5 w-3.5" /> Locked
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5" /> Lock
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isSwapping || isLocked}
                          onClick={() =>
                            onSwapMeal(meal.day, meal.meal_slot, meal.meal_key, meal.recipe_id)
                          }
                          className="h-8 rounded-xl px-2.5 text-xs"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", isSwapping && "animate-spin")} />
                          1-Tap Swap
                        </Button>

                        <div className="ml-auto flex gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setCookMeal(meal)}
                            className="h-8 rounded-xl px-2.5 text-xs font-semibold text-primary"
                          >
                            <ChefHat className="h-3.5 w-3.5" />
                            Cook Mode
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setActiveMeal(meal)}
                            className="h-8 rounded-xl px-2.5 text-xs text-primary"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Recipe
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </section>
        ))}
      </div>

      {/* Screen 5: V1 Scaled Recipe Reader */}
      <Dialog open={Boolean(activeMeal)} onOpenChange={(open) => !open && setActiveMeal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {activeMeal?.recipe_detail.name}
            </DialogTitle>
            <DialogDescription>
              {activeMeal?.recipe_detail.prep_time_mins} mins · Scaled for{" "}
              <strong className="text-foreground">
                {activeMeal?.recipe_detail.scaled_servings} servings
              </strong>{" "}
              ·{" "}
              {activeMeal?.recipe_detail.required_appliances
                .map((a) => a.replace(/_/g, " "))
                .join(", ") || "No special appliance"}
            </DialogDescription>
          </DialogHeader>

          {activeMeal && (
            <div className="mt-4 space-y-4">
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  const target = activeMeal;
                  setActiveMeal(null);
                  setCookMeal(target);
                }}
              >
                <ChefHat className="h-4 w-4" /> Launch Hands-Free Cook Mode
              </Button>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Scaled Ingredients
                </h4>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {activeMeal.recipe_detail.ingredients.map((ing) => (
                    <li
                      key={ing.ingredient_id}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <span>{ing.canonical_name}</span>
                      <span className="font-semibold text-foreground">
                        {formatQuantity(
                          ing.scaled_quantity_base,
                          ing.base_unit,
                          plan.display_unit_system,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Separator />

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Preparation Steps
                </h4>
                <ol className="mt-2 space-y-2.5">
                  {activeMeal.recipe_detail.steps.map((st) => (
                    <li
                      key={st.step}
                      className="flex gap-3 rounded-xl bg-secondary/40 p-3 text-sm"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {st.step}
                      </span>
                      <p className="leading-relaxed text-foreground">{st.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* V2 Hands-Free Cook Mode (Wake Lock + Inline Timers) */}
      <CookModeModal
        meal={cookMeal}
        unitSystem={plan.display_unit_system}
        onClose={() => setCookMeal(null)}
      />
    </>
  );
}
