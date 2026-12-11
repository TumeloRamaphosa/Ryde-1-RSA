import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(__dirname, "..", "docs", "screenshots");
const base = "http://127.0.0.1:8765/driver/index.html?name=George&preview=1";

const fakeMediaInit = () => {
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    const draw = () => {
      const g = ctx.createLinearGradient(0, 0, 640, 480);
      g.addColorStop(0, "#1a1a2e");
      g.addColorStop(1, "#16213e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = "#e3b23c";
      ctx.font = "bold 22px Montserrat, sans-serif";
      ctx.fillText("Preview camera (fake stream)", 140, 220);
      ctx.fillStyle = "#9a9a9f";
      ctx.font = "16px Montserrat, sans-serif";
      ctx.fillText("Driver onboarding demo", 200, 260);
    };
    draw();
    const videoStream = canvas.captureStream(15);
    if (constraints && constraints.audio) {
      try {
        const audioCtx = new AudioContext();
        const osc = audioCtx.createOscillator();
        const dest = audioCtx.createMediaStreamDestination();
        osc.connect(dest);
        osc.frequency.value = 0;
        osc.start();
        dest.stream.getAudioTracks().forEach((t) => videoStream.addTrack(t));
      } catch {
        /* silent */
      }
    }
    return videoStream;
  };
  window.__fakeMediaInstalled = true;
  return orig;
};

const captures = [
  {
    name: "step1-date",
    setup: async (page) => {
      await page.goto(base, { waitUntil: "networkidle" });
    },
  },
  {
    name: "step2-video-preview",
    setup: async (page) => {
      await page.addInitScript(fakeMediaInit);
      await page.goto(base, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Next" }).click();
      await page.waitForTimeout(400);
      await page.getByRole("button", { name: "Start camera" }).click();
      await page.waitForTimeout(600);
    },
  },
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
    for (const cap of captures) {
      await cap.setup(page);
      await page.waitForTimeout(500);
      const file = path.join(outDir, `${cap.name}-${vp.tag}.png`);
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