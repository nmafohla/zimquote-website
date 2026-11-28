import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const APP_URL = process.env.APP_URL || 'http://localhost:8892/';
const OUT_DIR = path.resolve('site/assets/video');
const TMP_DIR = path.resolve('.tmp-app-video');

await fs.mkdir(TMP_DIR, { recursive: true });
await fs.mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  recordVideo: { dir: TMP_DIR, size: { width: 390, height: 844 } },
});

const page = await context.newPage();

async function enableSemantics() {
  const sem = await page.$('flt-semantics-placeholder');
  if (sem) {
    await sem.click({ force: true });
    await page.waitForTimeout(500);
  }
}

async function findByText(needle) {
  return page.evaluate((text) => {
    const els = [...document.querySelectorAll('[role=button], [role=textbox], flt-semantics, input, textarea')];
    let best = null;
    let bestArea = Infinity;
    for (const el of els) {
      const label = (el.getAttribute('aria-label') || el.placeholder || el.textContent || '').trim();
      if (!label.includes(text)) continue;
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      if (r.width > 0 && r.height > 0 && area < bestArea) {
        bestArea = area;
        best = { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, label };
      }
    }
    return best;
  }, needle);
}

async function tapText(needle, waitMs = 800) {
  for (let i = 0; i < 14; i++) {
    const hit = await findByText(needle);
    if (hit && hit.y > 40 && hit.y < 840) {
      await page.mouse.click(hit.x, hit.y);
      await page.waitForTimeout(waitMs);
      return true;
    }
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, hit && hit.y < 40 ? -280 : 300);
    await page.waitForTimeout(300);
  }
  console.warn(`Could not find visible "${needle}"`);
  return false;
}

async function tapAndType(needle, value, yOffset = 0) {
  for (let i = 0; i < 14; i++) {
    const hit = await findByText(needle);
    if (hit && hit.y > 40 && hit.y < 810) {
      await page.mouse.click(hit.x, hit.y + yOffset);
      await page.waitForTimeout(350);
      await page.keyboard.type(value, { delay: 25 });
      await page.waitForTimeout(300);
      return true;
    }
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, hit && hit.y < 40 ? -280 : 300);
    await page.waitForTimeout(300);
  }
  console.warn(`Could not tapAndType "${needle}"`);
  return false;
}

await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4200);
await enableSemantics();

// 1. Home Screen
await page.waitForTimeout(800);

// 2. Register Business (Mafohla Electrical)
await tapText('Register Your Business', 900);
await tapAndType('Legal or trading name', 'Mafohla Electrical');
await tapText('Use clean initials badge', 400);
await tapAndType('+263 77 123 4567', '+263 77 123 4567');
await tapText('Complete Registration & Continue', 1200);

// 3. Create New Quote
await tapText('New Quote', 1000);
await tapText('Search, walk-in, or add customer', 800);
await tapText('Walk-in Client', 700);
await tapText('Add Item', 900);
await tapText('Custom', 600);
await tapAndType('Item or Service Description', 'DB board & breakers', 36);
await tapAndType('Unit Price', '45', 36);
await tapText('Add to Document', 1000);

// 4. Preview & Share PDF
await tapText('Preview & Share', 1800);
await page.waitForTimeout(1800);

const video = page.video();
await context.close();
await browser.close();

const rawWebm = await video.path();
const mp4Path = path.join(OUT_DIR, 'zimquote-demo.mp4');
const posterPath = path.join(OUT_DIR, 'zimquote-demo.png');

// Center the crisp 390x844 app recording onto a 1280x720 #0B1C30 studio canvas
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-i',
    rawWebm,
    '-vf',
    'trim=start=4.0,setpts=PTS-STARTPTS,scale=-2:672:flags=lanczos,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#0B1C30',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '22',
    '-preset',
    'medium',
    '-movflags',
    '+faststart',
    '-an',
    mp4Path,
  ],
  { stdio: 'inherit' },
);

execFileSync(
  'ffmpeg',
  ['-y', '-ss', '00:00:16', '-i', mp4Path, '-frames:v', '1', '-update', '1', posterPath],
  { stdio: 'inherit' },
);

await fs.rm(TMP_DIR, { recursive: true, force: true });
console.log(`Recorded ${mp4Path} and ${posterPath}`);
