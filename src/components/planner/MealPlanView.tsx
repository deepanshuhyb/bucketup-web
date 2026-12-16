"use client";

import { useState } from "react";
import {
  BookOpen,
  Clock,
  Flame,
  Lock,
  RefreshCw,
  Unlock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <>
      <div className="space-y-4">
        {plan.days.map((day) => (
          <Card key={day.day}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Day {day.day} · Trip {day.trip_index}
              </CardTitle>
              {day.day === 1 && (
                <Badge variant="warning">Shortest Shelf-Life First</Badge>
              )}
            </CardHeader>

            <CardContent className="space-y-3">
              {day.meals.map((meal) => {
                const isLocked = lockedMealKeys.includes(meal.meal_key);
                return (
                  <div
                    key={meal.meal_key}
                    className={cn(
                      "rounded-xl border p-3.5 transition-colors",
                      isLocked
                        ? "border-primary/50 bg-accent/30"
                        : "border-border bg-secondary/25",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="uppercase text-[10px]">
                            {meal.meal_slot}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" /> {meal.prep_time_mins}m
                          </span>
                          {meal.is_batch_cooked && (
                            <Badge variant="accent">
                              <Flame className="h-3 w-3" /> Batch 2× (Serves Day {day.day + 1} Lunch)
                            </Badge>
                          )}
                          {meal.is_batch_leftover && (
                            <Badge variant="secondary">From Day {day.day - 1} Batch</Badge>
                          )}
                        </div>

                        <h4 className="mt-1.5 text-sm font-bold text-foreground">
                          {meal.recipe_name}
                        </h4>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {meal.kcal_per_serving} kcal · {meal.protein_g_per_serving}g protein ·{" "}
                          {meal.servings} serving{meal.servings > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant={isLocked ? "default" : "outline"}
                        size="sm"
                        onClick={() => onToggleLock(meal.meal_key)}
                        className="h-8 px-2.5 text-xs"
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
                        className="h-8 px-2.5 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        1-Tap Swap
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveMeal(meal)}
                        className="ml-auto h-8 px-2.5 text-xs text-primary"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Recipe
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Screen 5: V1 Scaled Recipe Detail Reader */}
      <Dialog open={Boolean(activeMeal)} onOpenChange={(open) => !open && setActiveMeal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeMeal?.recipe_detail.name}</DialogTitle>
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
    </>
  );
}
