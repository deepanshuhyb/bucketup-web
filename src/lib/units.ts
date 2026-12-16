import type { BaseUnit, DisplayUnitSystem } from "@/types/generated";

export function formatQuantity(
  quantityBase: number,
  baseUnit: BaseUnit,
  unitSystem: DisplayUnitSystem,
): string {
  if (baseUnit === "count") {
    return `${quantityBase} ${quantityBase === 1 ? "pc" : "pcs"}`;
  }

  if (unitSystem === "us_customary") {
    if (baseUnit === "g") {
      const oz = quantityBase / 28.3495;
      if (oz >= 16) {
        const lbs = oz / 16;
        return `${lbs.toFixed(1)} lb`;
      }
      return `${oz.toFixed(1)} oz`;
    }
    if (baseUnit === "ml") {
      const cups = quantityBase / 236.588;
      if (cups >= 0.25) {
        return `${cups.toFixed(1)} cup${cups >= 1.5 ? "s" : ""}`;
      }
      const tbsp = quantityBase / 14.7868;
      return `${Math.max(1, Math.round(tbsp))} tbsp`;
    }
  }

  if (baseUnit === "g" && quantityBase >= 1000) {
    const kg = quantityBase / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
  }
  if (baseUnit === "ml" && quantityBase >= 1000) {
    const liters = quantityBase / 1000;
    return `${Number.isInteger(liters) ? liters : liters.toFixed(2)} L`;
  }

  return `${quantityBase} ${baseUnit}`;
}

export function formatPackLabel(
  packLabel: string,
  packQuantityBase: number,
  baseUnit: BaseUnit,
  unitSystem: DisplayUnitSystem,
): string {
  if (unitSystem !== "us_customary" || baseUnit === "count" || packQuantityBase <= 0) {
    return packLabel;
  }

  let usSize = "";
  if (baseUnit === "g") {
    const oz = packQuantityBase / 28.3495;
    usSize = oz >= 16 ? `${(oz / 16).toFixed(1)} lb` : `${oz.toFixed(1)} oz`;
  } else if (baseUnit === "ml") {
    const flOz = packQuantityBase / 29.5735;
    usSize = flOz >= 32 ? `${(flOz / 32).toFixed(1)} qt` : `${Math.round(flOz)} fl oz`;
  }

  if (!usSize) return packLabel;
  const replaced = packLabel.replace(/^\d+(?:\.\d+)?\s*(?:kg|g|ml|l)\b/i, usSize);
  return replaced === packLabel ? `${packLabel} (${usSize})` : replaced;
}
