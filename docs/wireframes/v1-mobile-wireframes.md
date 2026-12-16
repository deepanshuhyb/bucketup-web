# BucketUp Mobile Wireframes (M0 — 375px–390px Mobile-First)

All 5 core V1 screens are designed for one-handed mobile ergonomics (`>=44px` tap targets, zero horizontal overflow at `320px–390px`, high-contrast grocery checklist readability).

---

## Screen 1: Zero-Signup 5-Step Setup Wizard (`/`)

```text
+---------------------------------------+
| BucketUp            [Step 2 of 5]     |
| [=--------]                           |
+---------------------------------------+
| Where are you shopping?               |
|                                       |
| Country                               |
| [ India (IN) ] [ USA (US) ]           |
|                                       |
| Sub-Region / State                    |
| [ Uttar Pradesh (North India)    v ]  |
|                                       |
| Select Local Mart                     |
| +-----------------------------------+ |
| | (o) Blinkit                       | |
| |     Quick delivery · INR          | |
| +-----------------------------------+ |
| | ( ) Reliance Mart                 | |
| |     Supermarket packs · INR       | |
| +-----------------------------------+ |
|                                       |
| (i) Returning user? Saved "My Kitchen"|
|     auto-loads Appliances & Pantry.   |
+---------------------------------------+
| [ Back ]          [ Next: Diet -> ]   |
+---------------------------------------+
```

### Wizard Step Breakdown
1. **Step 1 — Budget & Scale:** Local currency budget input, headcount stepper (`1–8`), duration pills (`3, 7, 14, 30 days`), meals/day (`2, 3, 4`).
2. **Step 2 — Location & Store:** Country → Sub-Region → Local Mart (`GET /api/v1/regions`).
3. **Step 3 — Diet & Exclusions:** `Veg | Non-Veg | Vegan | Eggetarian`, Macro Goal (`High-Protein | High-Carb | Weight Loss | Balanced`), Allergy chips (`Lactose`, `Nuts`, `Gluten`) + ingredient exclusion search.
4. **Step 4 — Kitchen & Effort:** Cold storage (`Fridge`, `Freezer` with live trip-splitting impact note) + Cooking gear (`Gas Stove`, `Induction`, `Pressure Cooker`, `Microwave`, `Air Fryer`, `Oven`, `Electric Kettle`), Prep time cap (`15 / 30 / 45+ min`), `"Cook Once, Eat Twice"` toggle.
5. **Step 5 — Pantry Check:** Tap-to-exclude regional staples (`GET /api/v1/pantry-staples?region_id=...`) + `[ Generate My Plan ]` CTA.

---

## Screen 2: Interactive Grocery List (Default Post-Generate View)

```text
+---------------------------------------+
| STICKY LIVE BUDGET BAR                |
| Rs.1,820 / Rs.2,000  [=========--]    |
| Rs.64/meal · 1,950 kcal · 115g prot   |
+---------------------------------------+
| [ Grocery List ]   [ Meal Plan ]      |
+---------------------------------------+
| TRIP TABS (for >7 day plans)          |
| [ Trip 1: Day 1 Bulk+Fresh (Rs.1,280)]|
| [ Trip 2: Day 8 Restock (Rs.540)     ]|
+---------------------------------------+
| [Copy for WhatsApp]   [Share Link]    |
+---------------------------------------+
| PRODUCE (Spoilage-ordered)            |
| [ ] Fresh Spinach (Palak)    Rs.40 [>]|
|     Buy 500g Pack · Uses 450g (50g)   |
|     [!] Use 250g by Day 2 · Freeze    |
|         remaining 250g for Day 5      |
|                                       |
| PROTEIN                               |
| [x] Whole Eggs               Rs.90 [>]|
|     Buy Tray of 12 · Uses 8 (4 left)  |
|                                       |
| DRY STAPLES (Trip 1 Full Duration)    |
| [ ] Rolled Oats             Rs.115 [>]|
|     Buy 1kg Pack · Uses 600g (400g)   |
+---------------------------------------+
```
- Tapping any item price (`Rs.40`) opens an inline numeric override popover updating the sticky budget bar immediately.
- `[>]` opens the selected store's search URL for that ingredient.

---

## Screen 3: Regional Meal Plan & 1-Tap Swaps

```text
+---------------------------------------+
| STICKY LIVE BUDGET BAR                |
| Rs.1,820 / Rs.2,000  [=========--]    |
+---------------------------------------+
| [ Grocery List ]   [ Meal Plan ]      |
+---------------------------------------+
| TRIP 1 · DAY 1 (Shortest Shelf Life)  |
| +-----------------------------------+ |
| | BREAKFAST · 15m · Gas Stove       | |
| | Moong Dal Chilla                  | |
| | 420 kcal · 24g protein            | |
| | [ Lock ]  [ 1-Tap Swap ]  [Recipe]| |
| +-----------------------------------+ |
| | DINNER · 30m · Batch (Cook 2x)    | |
| | Palak Paneer & Whole Wheat Roti   | |
| | -> Leftovers serve Day 2 Lunch    | |
| | [ Lock ]  [ 1-Tap Swap ]  [Recipe]| |
| +-----------------------------------+ |
+---------------------------------------+
```

---

## Screen 4: Budget Reality Check Bottom Sheet

```text
+---------------------------------------+
| (!) Budget Reality Check              |
| Your constraints need at least        |
| Rs.2,340 (Rs.340 over Rs.2,000).      |
|                                       |
| Actionable Fixes:                     |
| +-----------------------------------+ |
| | Increase budget to Rs.2,340       | |
| | [ Apply Rs.2,340 & Keep Plan ]    | |
| +-----------------------------------+ |
| | Swap Chicken Breast -> Eggs/Soya  | |
| | Est. savings: Rs.360              | |
| | [ Apply Swap & Recalculate ]      | |
| +-----------------------------------+ |
+---------------------------------------+
```

---

## Screen 5: Recipe Detail Sheet (V1 Scaled Reader)

```text
+---------------------------------------+
| <- Back          Palak Paneer & Roti  |
| 30 mins · Gas Stove · Scaled: 4 srv   |
+---------------------------------------+
| INGREDIENTS (Auto-scaled)             |
| - Fresh Spinach (Palak)        500 g  |
| - Fresh Paneer                 400 g  |
| - Whole Wheat Atta             320 g  |
| - Tomatoes                     160 g  |
|                                       |
| STEPS                                 |
| 1. Blanch spinach and blend smooth.   |
| 2. Saute aromatics, add puree &       |
|    paneer cubes; simmer 8 mins.       |
|                                       |
| (V2 Preview: Hands-Free Cook Mode     |
|  timers & Wake Lock land in M4)       |
+---------------------------------------+
```
