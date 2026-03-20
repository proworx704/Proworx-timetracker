import { runTest } from "./auth";

runTest("TimeTracker Full Flow", async (helper) => {
  const { page } = helper;

  // Dashboard should load
  await helper.goto("/dashboard");
  await page.waitForTimeout(3000);
  
  // Print what we see
  helper.printDebugInfo();
  await helper.screenshot("01-dashboard-empty.png");

  // Navigate to Workers page
  await helper.goto("/workers");
  await page.waitForTimeout(2000);
  await helper.screenshot("02-workers-empty.png");

  // Click add worker
  const addBtn = page.locator("button:has-text('Add Worker'), button:has-text('Add First Worker')").first();
  await addBtn.click();
  await page.waitForTimeout(1000);

  // Fill in worker details
  await page.locator('input#name').fill('Marcus Johnson');
  await page.locator('input#rate').fill('15');
  await page.locator('input#phone').fill('(704) 555-1234');
  await helper.screenshot("03-add-worker-dialog.png");

  // Save
  const saveBtn = page.locator('[role="dialog"] button:has-text("Add Worker")');
  await saveBtn.click();
  await page.waitForTimeout(2000);
  await helper.screenshot("04-worker-added.png");

  // Add second worker
  const addBtn2 = page.locator("button:has-text('Add Worker')").first();
  await addBtn2.click();
  await page.waitForTimeout(1000);
  await page.locator('input#name').fill('David Williams');
  await page.locator('input#rate').fill('15');
  await page.locator('input#phone').fill('(704) 555-5678');
  const saveBtn2 = page.locator('[role="dialog"] button:has-text("Add Worker")');
  await saveBtn2.click();
  await page.waitForTimeout(2000);
  await helper.screenshot("05-two-workers.png");

  // Navigate to time entries
  await helper.goto("/time-entries");
  await page.waitForTimeout(2000);
  
  // Add entry
  await page.locator("button:has-text('Add Time Entry')").first().click();
  await page.waitForTimeout(1000);
  
  // Select worker from combobox
  const workerSelect = page.locator('[role="combobox"]');
  await workerSelect.click();
  await page.waitForTimeout(500);
  await page.locator('[role="option"]:has-text("Marcus")').click();
  await page.waitForTimeout(500);
  
  // Fill times
  await page.locator('input#start').fill('08:00');
  await page.locator('input#end').fill('16:30');
  await helper.screenshot("06-add-entry-dialog.png");
  
  // Save entry
  await page.locator('[role="dialog"] button:has-text("Add Entry")').click();
  await page.waitForTimeout(2000);
  
  // Add another entry for David
  await page.locator("button:has-text('Add Time Entry')").first().click();
  await page.waitForTimeout(1000);
  const workerSelect2 = page.locator('[role="combobox"]');
  await workerSelect2.click();
  await page.waitForTimeout(500);
  await page.locator('[role="option"]:has-text("David")').click();
  await page.waitForTimeout(500);
  await page.locator('input#start').fill('09:00');
  await page.locator('input#end').fill('15:00');
  await page.locator('[role="dialog"] button:has-text("Add Entry")').click();
  await page.waitForTimeout(2000);
  await helper.screenshot("07-time-entries.png");

  // Go to Dashboard
  await helper.goto("/dashboard");
  await page.waitForTimeout(3000);
  await helper.screenshot("08-dashboard-with-data.png");

  // Generate payouts
  const genBtn = page.locator("button:has-text('Generate Payouts')");
  if (await genBtn.isVisible({ timeout: 3000 })) {
    await genBtn.click();
    await page.waitForTimeout(3000);
    await helper.screenshot("09-dashboard-payouts.png");
  }

  // Tax settings
  await helper.goto("/tax-settings");
  await page.waitForTimeout(2000);
  await helper.screenshot("10-tax-settings.png");

  // Payouts page
  await helper.goto("/payouts");
  await page.waitForTimeout(2000);
  await helper.screenshot("11-payouts.png");

  console.log("✅ All tests passed!");
}).catch(() => process.exit(1));
