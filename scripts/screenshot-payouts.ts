import { createPageHelper } from "./auth";

async function main() {
  const helper = await createPageHelper();
  const { page } = helper;

  // Navigate to payouts page
  await helper.goto("/payouts");
  await page.waitForTimeout(2000);

  // Mobile viewport screenshot
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "tmp/payouts-mobile.png", fullPage: true });
  console.log("✅ Mobile screenshot saved to tmp/payouts-mobile.png");

  // Desktop viewport screenshot
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "tmp/payouts-desktop.png", fullPage: true });
  console.log("✅ Desktop screenshot saved to tmp/payouts-desktop.png");

  await helper.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
