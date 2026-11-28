import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.DEMO_URL || 'http://127.0.0.1:8891/';
const OUT_DIR = path.resolve('site/assets/video');
const TMP_DIR = path.resolve('.tmp-video');

await fs.mkdir(TMP_DIR, { recursive: true });
await fs.mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: TMP_DIR, size: { width: 1280, height: 720 } },
});

const page = await context.newPage();
await page.goto(BASE_URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);

// Step 1: Hero phone walkthrough tabs
await page.click('[data-step="1"]');
await page.waitForTimeout(1000);
await page.click('[data-step="2"]');
await page.waitForTimeout(1100);

// Step 2: Before & After WhatsApp PDF send
await page.locator('#compare').scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
await page.click('[data-send]');
await page.waitForTimeout(1300);

// Step 3: Live USD / ZiG ledger lab
await page.locator('#lab').scrollIntoViewIfNeeded();
await page.waitForTimeout(700);
await page.click('[data-currency="ZiG"]');
await page.waitForTimeout(900);
await page.click('[data-delivery]');
await page.waitForTimeout(800);
await page.click('[data-bump="board:1"]');
await page.waitForTimeout(900);
await page.click('[data-currency="USD"]');
await page.waitForTimeout(1200);

const video = page.video();
await context.close();
await browser.close();

const rawWebm = await video.path();
const mp4Path = path.join(OUT_DIR, 'zimquote-demo.mp4');
const posterPath = path.join(OUT_DIR, 'zimquote-demo.png');

execFileSync(
  'ffmpeg',
  [
    '-y',
    '-i',
    rawWebm,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '24',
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
  ['-y', '-ss', '00:00:04', '-i', mp4Path, '-frames:v', '1', posterPath],
  { stdio: 'inherit' },
);

await fs.rm(TMP_DIR, { recursive: true, force: true });
console.log(`Recorded ${mp4Path} and ${posterPath}`);
