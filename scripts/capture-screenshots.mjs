import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const APP_URL = process.env.APP_URL || 'http://localhost:8892/';
const OUT_DIR = path.resolve('site/assets/screens');

await fs.mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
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
        best = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
    }
    return best;
  }, needle);
}

async function tapText(needle, waitMs = 800) {
  for (let i = 0; i < 14; i++) {
    const hit = await findByText(needle);
    if (hit && hit.y > 5 && hit.y < 840) {
      await page.mouse.click(hit.x, hit.y);
      await page.waitForTimeout(waitMs);
      return true;
    }
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, hit && hit.y < 40 ? -280 : 300);
    await page.waitForTimeout(280);
  }
  console.warn(`Could not find "${needle}"`);
  return false;
}

async function tapAndType(needle, value, yOffset = 0) {
  for (let i = 0; i < 14; i++) {
    const hit = await findByText(needle);
    if (hit && hit.y > 40 && hit.y < 810) {
      await page.mouse.click(hit.x, hit.y + yOffset);
      await page.waitForTimeout(300);
      await page.keyboard.type(value, { delay: 20 });
      await page.waitForTimeout(250);
      return true;
    }
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, hit && hit.y < 40 ? -280 : 300);
    await page.waitForTimeout(280);
  }
  return false;
}

await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4200);
await enableSemantics();

// 1. Register Business -> capture setup screen with ZimBankDropdown
await tapText('Register Your Business', 900);
await tapAndType('Legal or trading name', 'Mafohla Electrical');
await tapText('Use clean initials badge', 350);
await tapAndType('+263 77 123 4567', '+263 77 123 4567');
await tapText('Bank transfer', 500);
await page.screenshot({ path: path.join(OUT_DIR, 'app-setup.png') });
await tapText('EcoCash', 400);
await tapText('Complete Registration & Continue', 1100);

// 2. Capture Home screen (registered)
await page.screenshot({ path: path.join(OUT_DIR, 'app-home.png') });

// 3. Create Quote & capture Quote Editor
await tapText('New Quote', 1000);
await tapText('Search, walk-in, or add customer', 700);
await tapText('Walk-in Client', 600);
await tapText('Add Item', 800);
await tapText('Custom', 500);
await tapAndType('Item or Service Description', 'DB board & breakers', 36);
await tapAndType('Unit Price', '45', 36);
await tapText('Add to Document', 900);
await page.screenshot({ path: path.join(OUT_DIR, 'app-quote.png') });

// 4. Preview & Share -> capture PDF + WhatsApp + Email actions
await tapText('Preview & Share', 1600);
await page.screenshot({ path: path.join(OUT_DIR, 'app-pdf.png') });

// 5. Go back to Home (top-left back button), open Portfolio & Settings
await page.mouse.click(28, 30);
await page.waitForTimeout(700);
await page.mouse.click(28, 30);
await page.waitForTimeout(800);
await tapText('Portfolio', 900);
await page.screenshot({ path: path.join(OUT_DIR, 'app-portfolio.png') });
await tapText('Settings', 900);
await page.screenshot({ path: path.join(OUT_DIR, 'app-settings.png') });

await browser.close();
console.log(`Saved 6 screenshots to ${OUT_DIR}`);
