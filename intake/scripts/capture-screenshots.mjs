import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(__dirname, "..", "docs", "screenshots");
const query =
  "name=Guest&hotel=Placeholder%20Hotel&until=Monday&day1=Arrival&day2=Meetings&day3=Depart&driver=Alex&jhb_days=3&jhb_dates=Fri%2011%20%E2%80%93%20Sun%2013%20Dec&ct_days=1&ct_dates=Mon%2014%20Dec&airport=1&zar=1000&inv=2026-01-15&svc=Arrival%20assistance&lunch=Host%20follow-up&preview=1&demo=1&mock_rpc=1";
const base = "http://127.0.0.1:8765/intake/index.html?" + query;

const captures = [
  { name: "journey-top", scroll: "#section-global-markets", wait: 600 },
  {
    name: "section-client-journey",
    scroll: "#section-client-journey",
    wait: 600,
  },
  { name: "section-talk-studbot", scroll: "#section-talk-studbot", wait: 600 },
  { name: "section-payment-qr", scroll: "#section-payment", wait: 1200 },
  { name: "section-payment-tracker", scroll: "#section-payment", wait: 5500 },
  { name: "section-after-payment-receipt", scroll: "#section-after-payment", wait: 800 },
  { name: "section-weekend", scroll: "#section-weekend", wait: 600 },
  { name: "section-startmech", scroll: "#section-startmech", wait: 600 },
  { name: "section-ecosystem", scroll: "#section-ecosystem", wait: 600 },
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
    await page.goto(base, { waitUntil: "networkidle" });
    for (const cap of captures) {
      await page.locator(cap.scroll).scrollIntoViewIfNeeded();
      await page.waitForTimeout(cap.wait);
      const file = path.join(outDir, `${cap.name}-${vp.tag}.png`);
      await page.screenshot({ path: file, fullPage: false });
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