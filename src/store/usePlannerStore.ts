"use client";

import { get, set, del } from "idb-keyval";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type {
  Appliance,
  CarryoverItemDto,
  DietType,
  MacroGoal,
  PlanResponse,
} from "@/types/generated";

export type ThemeMode = "light" | "dark" | "system";

export interface MyKitchenProfile {
  regionId: string;
  storeId: string;
  dietType: DietType;
  goal: MacroGoal;
  allergies: string[];
  excludedIngredientIds: string[];
  appliances: Appliance[];
  pantryIngredientIds: string[];
  maxPrepTimeMins: number;
  cookOnceEatTwice: boolean;
}

interface PlannerStoreState {
  schemaVersion: number;
  theme: ThemeMode;
  profile: MyKitchenProfile;
  budgetMinorUnits: number;
  people: number;
  days: number;
  mealsPerDay: number;
  activePlan: PlanResponse | null;
  checkedItems: Record<string, boolean>;
  priceOverrides: Record<string, number>;
  lockedMealKeys: string[];
  hasCompletedSetup: boolean;
  carryoverInventory: CarryoverItemDto[];
  setTheme: (theme: ThemeMode) => void;
  setProfile: (partial: Partial<MyKitchenProfile>) => void;
  setScale: (partial: {
    budgetMinorUnits?: number;
    people?: number;
    days?: number;
    mealsPerDay?: number;
  }) => void;
  setActivePlan: (plan: PlanResponse | null) => void;
  toggleCheckedItem: (tripIndex: number, ingredientId: string) => void;
  setPriceOverride: (storePackId: string, priceMinorUnits: number) => void;
  clearPriceOverrides: () => void;
  toggleLockedMeal: (mealKey: string) => void;
  clearLockedMeals: () => void;
  setHasCompletedSetup: (done: boolean) => void;
  setCarryoverInventory: (items: CarryoverItemDto[]) => void;
  resetCheckedItems: () => void;
  resetAll: () => void;
}

const idbStorage: StateStorage = {
  getItem: async (name) => {
    if (typeof window === "undefined") return null;
    const val = await get<string>(name);
    return val ?? null;
  },
  setItem: async (name, value) => {
    if (typeof window === "undefined") return;
    await set(name, value);
  },
  removeItem: async (name) => {
    if (typeof window === "undefined") return;
    await del(name);
  },
};

export const usePlannerStore = create<PlannerStoreState>()(
  persist(
    (setState) => ({
      schemaVersion: 1,
      theme: "system",
      profile: {
        regionId: "",
        storeId: "",
        dietType: "non_veg",
        goal: "high_protein",
        allergies: [],
        excludedIngredientIds: [],
        appliances: ["fridge", "freezer", "gas_stove", "pressure_cooker"],
        pantryIngredientIds: [],
        maxPrepTimeMins: 30,
        cookOnceEatTwice: true,
      },
      budgetMinorUnits: 200_000,
      people: 2,
      days: 7,
      mealsPerDay: 3,
      activePlan: null,
      checkedItems: {},
      priceOverrides: {},
      lockedMealKeys: [],
      hasCompletedSetup: false,
      carryoverInventory: [],
      setTheme: (theme) => setState({ theme }),
      setProfile: (partial) =>
        setState((s) => ({
          profile: { ...s.profile, ...partial },
        })),
      setScale: (partial) => setState((s) => ({ ...s, ...partial })),
      setActivePlan: (plan) => setState({ activePlan: plan }),
      toggleCheckedItem: (tripIndex, ingredientId) =>
        setState((s) => {
          const key = `${tripIndex}:${ingredientId}`;
          return {
            checkedItems: {
              ...s.checkedItems,
              [key]: !s.checkedItems[key],
            },
          };
        }),
      setPriceOverride: (storePackId, priceMinorUnits) =>
        setState((s) => ({
          priceOverrides: {
            ...s.priceOverrides,
            [storePackId]: priceMinorUnits,
          },
        })),
      clearPriceOverrides: () => setState({ priceOverrides: {} }),
      clearLockedMeals: () => setState({ lockedMealKeys: [] }),
      toggleLockedMeal: (mealKey) =>
        setState((s) => {
          const exists = s.lockedMealKeys.includes(mealKey);
          return {
            lockedMealKeys: exists
              ? s.lockedMealKeys.filter((k) => k !== mealKey)
              : [...s.lockedMealKeys, mealKey],
          };
        }),
      setHasCompletedSetup: (done) => setState({ hasCompletedSetup: done }),
      setCarryoverInventory: (items) => setState({ carryoverInventory: items }),
      resetCheckedItems: () => setState({ checkedItems: {} }),
      resetAll: () =>
        setState({
          activePlan: null,
          checkedItems: {},
          priceOverrides: {},
          lockedMealKeys: [],
          hasCompletedSetup: false,
          carryoverInventory: [],
        }),
    }),
    {
      name: "bucketup-planner-v1",
      storage: createJSONStorage(() => idbStorage),
      version: 1,
    },
  ),
);
