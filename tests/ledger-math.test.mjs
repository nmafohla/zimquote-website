import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SPECIMEN_SCENARIOS,
  calculateLedgerTotals,
  divRoundHalfUp,
  formatMoney,
} from '../site/js/ledger-math.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..', 'site');

test('divRoundHalfUp rounds exact 0.5 boundaries upward in integer cents', () => {
  assert.equal(divRoundHalfUp(15, 10), 2);
  assert.equal(divRoundHalfUp(14, 10), 1);
  assert.equal(divRoundHalfUp(0, 100), 0);
});

test('exclusive 15% VAT taxes (subtotal - discount) and never taxes deliveryFee', () => {
  const result = calculateLedgerTotals({
    items: SPECIMEN_SCENARIOS.USD.items,
    discountCents: 2500,  // 25.00 USD
    deliveryCents: 3000,  // 30.00 USD untaxed
    vatMode: 'exclusive',
  });

  // Subtotal: 620.00 + 190.00 + 165.00 = 975.00 USD (97500 cents)
  assert.equal(result.subtotalCents, 97500);
  // Net taxable: 975.00 - 25.00 = 950.00 USD (95000 cents)
  assert.equal(result.taxableBaseCents, 95000);
  // 15% of 950.00 = 142.50 USD (14250 cents)
  assert.equal(result.vatCents, 14250);
  // Grand total: 950.00 + 142.50 + 30.00 = 1,122.50 USD (112250 cents)
  assert.equal(result.totalCents, 112250);
  assert.equal(formatMoney(result.totalCents, 'USD'), '1,122.50 USD');
});

test('inclusive 15% VAT extracts embedded tax without increasing gross total', () => {
  const result = calculateLedgerTotals({
    items: [{ qty: 1, unitCents: 11500 }], // 115.00 ZiG gross
    discountCents: 0,
    deliveryCents: 2000,                   // 20.00 ZiG untaxed delivery
    vatMode: 'inclusive',
  });

  assert.equal(result.vatCents, 1500);     // 15.00 ZiG embedded VAT
  assert.equal(result.totalCents, 13500);  // 115.00 + 20.00 = 135.00 ZiG
  assert.equal(formatMoney(result.totalCents, 'ZiG'), '135.00 ZiG');
});

test('none VAT mode yields zero VAT and preserves untaxed delivery', () => {
  const result = calculateLedgerTotals({
    items: SPECIMEN_SCENARIOS.ZiG.items,
    discountCents: SPECIMEN_SCENARIOS.ZiG.discountCents,
    deliveryCents: SPECIMEN_SCENARIOS.ZiG.deliveryCents,
    vatMode: 'none',
  });

  assert.equal(result.vatCents, 0);
  assert.equal(
    result.totalCents,
    result.subtotalCents - result.discountCents + result.deliveryCents,
  );
});

test('validation errors and negative formatMoney values are handled cleanly', () => {
  assert.throws(() => divRoundHalfUp(-1, 10), RangeError);
  assert.throws(() => divRoundHalfUp(10, 0), RangeError);
  assert.throws(() => calculateLedgerTotals({ items: 'bad' }), TypeError);
  assert.throws(() => calculateLedgerTotals({ items: [{ qty: -1, unitCents: 100 }] }), RangeError);
  assert.throws(() => calculateLedgerTotals({ items: [], vatMode: 'unknown' }), RangeError);
  assert.throws(() => formatMoney(12.5, 'USD'), RangeError);
  assert.equal(formatMoney(-2500, 'USD'), '-25.00 USD');
});

test('CSS component rules use tokens rather than hard-coded hex values', async () => {
  for (const cssFile of ['layout.css', 'controls.css', 'specimen.css', 'video-showcase.css', 'launch.css']) {
    const raw = await fs.readFile(path.join(SITE_DIR, 'css', cssFile), 'utf8');
    const css = cssFile === 'launch.css' ? raw.replace(/:root\s*\{[^}]*\}/s, '') : raw;
    assert.equal(/#[0-9a-fA-F]{3,8}/.test(css), false, `${cssFile} should use CSS custom properties`);
  }
});

test('all required static pages and hakili.co.zw footer attribution exist', async () => {
  for (const rel of ['index.html', '404.html', 'privacy/index.html', 'terms/index.html']) {
    const html = await fs.readFile(path.join(SITE_DIR, rel), 'utf8');
    assert.match(html, /Built by <a href="https:\/\/hakili\.co\.zw"/);
    assert.match(html, /lang="en-GB"/);
  }
});
