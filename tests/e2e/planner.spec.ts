import { expect, test } from "@playwright/test";

test.describe("BucketUp Mobile-First Planner E2E", () => {
  test("completes 5-step wizard, generates plan, exports WhatsApp, swaps meal, and persists on reload", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");

    // Dark theme toggle check in Wizard header
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Step 1: Budget & Scale + Back/Forward step choreography check
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    await page.getByRole("button", { name: "7d" }).click();
    await page.getByRole("button", { name: /Next: Region & Store/i }).click();

    // Step 2: Region & Store -> verify Back returns to Step 1 cleanly
    await expect(page.getByText("Step 2 of 5")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    await page.getByRole("button", { name: /Next: Region & Store/i }).click();
    await expect(page.getByText("Step 2 of 5")).toBeVisible();
    await page.getByRole("button", { name: /Uttar Pradesh/i }).click();
    await page.getByRole("button", { name: /Next: Diet/i }).click();

    // Step 3: Diet & Exclusions
    await expect(page.getByText("Step 3 of 5")).toBeVisible();
    await page.getByRole("button", { name: /High-Protein/i }).click();
    await page.getByRole("button", { name: /Next: Kitchen/i }).click();

    // Step 4: Kitchen & Effort
    await expect(page.getByText("Step 4 of 5")).toBeVisible();
    await page.getByRole("button", { name: /Next: Pantry Check/i }).click();

    // Step 5: Pantry Check -> Generate
    await expect(page.getByText("Step 5 of 5")).toBeVisible();
    await page.getByRole("button", { name: "Generate My Plan" }).click();

    // Grocery List View
    await expect(page.getByRole("tab", { name: /Grocery List/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Copy for WhatsApp/i })).toBeVisible();
    await page.getByRole("button", { name: /Copy for WhatsApp/i }).click();
    await expect(page.getByText(/Copied for WhatsApp/i)).toBeVisible();

    // Switch to Meal Plan tab -> Lock & 1-Tap Swap -> Recipe Dialog
    await page.getByRole("tab", { name: /Meal Plan/i }).click();
    const lockButtons = page.getByRole("button", { name: "Lock" });
    await lockButtons.first().click();
    await expect(page.getByRole("button", { name: "Locked" }).first()).toBeVisible();

    const swapButtons = page.getByRole("button", { name: "1-Tap Swap" });
    await expect(swapButtons.nth(1)).toBeEnabled();
    await swapButtons.nth(1).click();

    await page.getByRole("button", { name: "Recipe" }).first().click();
    await expect(page.getByText("Scaled Ingredients")).toBeVisible();
    await page.getByRole("button", { name: /Launch Hands-Free Cook Mode/i }).click();
    await expect(page.getByText("Hands-Free Cook Mode")).toBeVisible();
    await page.getByRole("button", { name: "Start" }).first().click();
    await page.getByRole("button", { name: "Exit Cook Mode" }).click();

    // Test Run It Back Shuffle button in sticky header
    await page.getByRole("button", { name: /Shuffle/i }).click();
    await expect(page.getByRole("tab", { name: /Grocery List/i })).toBeVisible();

    // Reload persistence (My Kitchen + activePlan + dark theme persisted)
    await page.reload();
    await expect(page.getByRole("tab", { name: /Grocery List/i })).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Toggle back to light mode from StickyBudgetBar header
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });
});
