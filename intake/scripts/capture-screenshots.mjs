import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(__dirname, "..", "docs", "screenshots");
const base =
  "http://127.0.0.1:8765/intake/index.html?name=Guest&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&lunch=Host%20follow-up&preview=1&demo=1";

const steps = [
  { id: "step-1", name: "step1-global-markets" },
  { id: "step-2", name: "step2-studbot" },
  { id: "step-3", name: "step3-talk-studbot-guide" },
  { id: "step-4", name: "step4-payment" },
  { id: "step-5", name: "step5-after-payment" },
  { id: "step-6", name: "step6-weekend-package" },
];

const viewports = [
  { tag: "mobile", width: 390, height: 844 },
  { tag: "desktop", width: 1280, height: 800 },
];

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    for (const step of steps) {
      await page.goto(base + "#" + step.id, { waitUntil: "networkidle" });
      await page.locator("#" + step.id).scrollIntoViewIfNeeded();
      if (step.id === "step-5") {
        await page.waitForTimeout(6000);
      } else {
        await page.waitForTimeout(800);
      }
      const file = path.join(outDir, `${step.name}-${vp.tag}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log("wrote", file);
    }
    await page.close();
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});