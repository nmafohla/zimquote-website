/**
 * Pure integer-cent money & VAT calculations matching zimquote/CLAUDE.md:
 * - Integer minor units (cents) only — zero floating-point money storage.
 * - Currencies: USD and ZiG only, one currency per document in v1.0.
 * - VAT modes: 'none' | 'exclusive' | 'inclusive' at 15% (1500 basis points).
 * - VAT applies strictly to (subtotal - discount), NEVER to deliveryFee.
 * - Half-up rounding applied once per total.
 */

export const ZIM_VAT_BPS = 1500; // 15.00%

export const SPECIMEN_SCENARIOS = {
  USD: {
    code: 'USD',
    paymentRail: 'EcoCash Merchant 0771 234 567 · CBZ Nostro USD',
    qrLabel: 'Scan to pay USD via EcoCash / InnBucks',
    discountCents: 2500,   // 25.00 USD trade discount
    deliveryCents: 3000,   // 30.00 USD Harare metro delivery (untaxed)
    items: [
      { name: '5kVA Hybrid Solar Inverter (48V)', qty: 1, unitCents: 62000 },
      { name: 'LiFePO4 Wall Battery Mount & Cabling Kit', qty: 2, unitCents: 9500 },
      { name: 'Installation, Earthing & Changeover Labour', qty: 1, unitCents: 16500 },
    ],
  },
  ZiG: {
    code: 'ZiG',
    paymentRail: 'EcoCash ZiG Biller 44821 · ZB Bank ZiG Current',
    qrLabel: 'Scan to pay ZiG via EcoCash / ZIPIT',
    discountCents: 67500,  // 675.00 ZiG trade discount
    deliveryCents: 81000,  // 810.00 ZiG Harare metro delivery (untaxed)
    items: [
      { name: '5kVA Hybrid Solar Inverter (48V)', qty: 1, unitCents: 1674000 },
      { name: 'LiFePO4 Wall Battery Mount & Cabling Kit', qty: 2, unitCents: 256500 },
      { name: 'Installation, Earthing & Changeover Labour', qty: 1, unitCents: 445500 },
    ],
  },
};

/**
 * Half-up integer division for non-negative minor-unit integers:
 * Math.floor((numerator + denominator / 2) / denominator)
 */
export function divRoundHalfUp(numerator, denominator) {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator <= 0) {
    throw new RangeError('divRoundHalfUp expects non-negative integer numerator and positive integer denominator');
  }
  if (numerator < 0) {
    throw new RangeError('Negative monetary values are not permitted');
  }
  return Math.floor((numerator * 2 + denominator) / (denominator * 2));
}

/**
 * Calculates line totals, taxable base, VAT, and grand total in integer cents.
 * @param {object} input
 * @param {Array<{qty: number, unitCents: number}>} input.items
 * @param {number} [input.discountCents=0]
 * @param {number} [input.deliveryCents=0]
 * @param {'none'|'exclusive'|'inclusive'} [input.vatMode='exclusive']
 * @param {number} [input.vatBps=1500]
 */
export function calculateLedgerTotals({
  items,
  discountCents = 0,
  deliveryCents = 0,
  vatMode = 'exclusive',
  vatBps = ZIM_VAT_BPS,
}) {
  if (!Array.isArray(items)) {
    throw new TypeError('items must be an array');
  }
  let subtotalCents = 0;
  const lineTotalsCents = items.map((item) => {
    if (!Number.isInteger(item.qty) || item.qty < 0 || !Number.isInteger(item.unitCents) || item.unitCents < 0) {
      throw new RangeError('Line item qty and unitCents must be non-negative integers');
    }
    const lineTotal = item.qty * item.unitCents;
    subtotalCents += lineTotal;
    return lineTotal;
  });

  const clampedDiscountCents = Math.min(Math.max(0, discountCents), subtotalCents);
  const netAfterDiscountCents = subtotalCents - clampedDiscountCents;

  let vatCents = 0;
  let totalCents = 0;

  if (vatMode === 'exclusive') {
    vatCents = divRoundHalfUp(netAfterDiscountCents * vatBps, 10000);
    totalCents = netAfterDiscountCents + vatCents + deliveryCents;
  } else if (vatMode === 'inclusive') {
    // Extract embedded VAT from gross (subtotal - discount): gross * rate / (10000 + rate)
    vatCents = divRoundHalfUp(netAfterDiscountCents * vatBps, 10000 + vatBps);
    totalCents = netAfterDiscountCents + deliveryCents;
  } else if (vatMode === 'none') {
    vatCents = 0;
    totalCents = netAfterDiscountCents + deliveryCents;
  } else {
    throw new RangeError(`Unsupported vatMode: ${vatMode}`);
  }

  return {
    lineTotalsCents,
    subtotalCents,
    discountCents: clampedDiscountCents,
    taxableBaseCents: netAfterDiscountCents,
    deliveryCents,
    vatMode,
    vatCents,
    totalCents,
  };
}

/**
 * Formats minor units into British/Zimbabwean ledger display: e.g. "977.50 USD" or "26,245.88 ZiG"
 */
export function formatMoney(cents, currencyCode) {
  if (!Number.isInteger(cents)) {
    throw new RangeError('cents must be an integer');
  }
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const groupedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = cents < 0 ? '-' : '';
  return `${sign}${groupedWhole}.${frac} ${currencyCode}`;
}
