import { computeLiveItemTotal } from "@/components/planner/StickyBudgetBar";
import { formatMinorUnits } from "@/lib/currency";
import { formatQuantity } from "@/lib/units";
import type { IngredientCategory, PlanResponse, ShoppingTripDto } from "@/types/generated";

const AISLE_TITLES: Record<IngredientCategory, string> = {
  produce: "Produce",
  protein: "Protein & Eggs",
  dairy: "Dairy & Chilled",
  dry_staple: "Dry Staples & Oils",
  spice: "Spices & Condiments",
};

const AISLE_ORDER: IngredientCategory[] = [
  "produce",
  "protein",
  "dairy",
  "dry_staple",
  "spice",
];

export function formatTripForWhatsApp(
  plan: PlanResponse,
  trip: ShoppingTripDto,
  priceOverrides: Record<string, number>,
): string {
  const currency = plan.currency_code;
  const subtotal = trip.items.reduce(
    (sum, item) => sum + computeLiveItemTotal(item, priceOverrides),
    0,
  );

  const lines: string[] = [
    `*BucketUp Grocery List*`,
    `*${trip.label}*`,
    `Est. Subtotal: *${formatMinorUnits(subtotal, currency)}*`,
    "",
  ];

  for (const cat of AISLE_ORDER) {
    const items = trip.items.filter((i) => i.category === cat);
    if (items.length === 0) continue;

    lines.push(`*${AISLE_TITLES[cat]}*`);
    for (const item of items) {
      if (item.carried_over_from_trip_1) {
        const qty = formatQuantity(
          item.required_quantity_base,
          item.base_unit,
          plan.display_unit_system,
        );
        lines.push(`- [Bulk] ${item.canonical_name} (${qty} from Trip 1)`);
      } else {
        const packs = item.packs.map((p) => `${p.count}x ${p.pack_label}`).join(" + ");
        const price = formatMinorUnits(
          computeLiveItemTotal(item, priceOverrides),
          currency,
        );
        lines.push(`- [ ] ${item.canonical_name} (${packs}) — ${price}`);
        if (item.storage_tip) {
          lines.push(`  _${item.storage_tip.message}_`);
        }
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
