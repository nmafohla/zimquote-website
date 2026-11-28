import {
  SPECIMEN_SCENARIOS,
  calculateLedgerTotals,
  formatMoney,
} from './ledger-math.mjs';

const state = {
  docType: 'quote',     // 'quote' | 'invoice'
  currency: 'USD',      // 'USD' | 'ZiG'
  vatMode: 'exclusive', // 'none' | 'exclusive' | 'inclusive'
};

function renderSpecimen() {
  const card = document.getElementById('specimen-card');
  if (!card) return;

  const scenario = SPECIMEN_SCENARIOS[state.currency];
  const totals = calculateLedgerTotals({
    items: scenario.items,
    discountCents: scenario.discountCents,
    deliveryCents: scenario.deliveryCents,
    vatMode: state.vatMode,
  });

  const isInvoice = state.docType === 'invoice';
  card.dataset.docState = state.docType;

  const docTypeEl = document.getElementById('spec-doc-type');
  const docNumEl = document.getElementById('spec-doc-num');
  const statusEl = document.getElementById('spec-status');
  const lineageNoteEl = document.getElementById('spec-lineage-note');

  if (docTypeEl) docTypeEl.textContent = isInvoice ? 'INVOICE' : 'QUOTE';
  if (docNumEl) docNumEl.textContent = isInvoice ? 'INV-0014' : 'QT-0014';

  if (statusEl) {
    statusEl.className = isInvoice
      ? 'status-chip status-chip--paid'
      : 'status-chip status-chip--sent';
    statusEl.textContent = isInvoice ? 'Paid · Cash / EcoCash' : 'Sent · Valid 14 Days';
  }

  if (lineageNoteEl) {
    lineageNoteEl.textContent = isInvoice
      ? 'Converted from QT-0014 (0 extra credits used)'
      : 'Offline SQLite Vault · 142 KB vector A4 PDF';
  }

  totals.lineTotalsCents.forEach((lineTotal, index) => {
    const rateEl = document.getElementById(`spec-rate-${index}`);
    const totalEl = document.getElementById(`spec-line-${index}`);
    const item = scenario.items[index];
    if (rateEl && item) rateEl.textContent = formatMoney(item.unitCents, scenario.code);
    if (totalEl) totalEl.textContent = formatMoney(lineTotal, scenario.code);
  });

  const setField = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setField('spec-subtotal', formatMoney(totals.subtotalCents, scenario.code));
  setField('spec-discount', `-${formatMoney(totals.discountCents, scenario.code)}`);
  setField('spec-delivery', formatMoney(totals.deliveryCents, scenario.code));
  setField('spec-vat', formatMoney(totals.vatCents, scenario.code));
  setField('spec-total', formatMoney(totals.totalCents, scenario.code));
  setField('spec-rail', scenario.paymentRail);
  setField('spec-qr-label', scenario.qrLabel);

  const vatLabelMap = {
    none: 'VAT (None · 0%)',
    exclusive: 'VAT (15% Exclusive on net)',
    inclusive: 'VAT (15% Inclusive extract)',
  };
  setField('spec-vat-label', vatLabelMap[state.vatMode]);

  // Keep WhatsApp preview sheet synchronised with current specimen state
  setField('wa-file-name', `${isInvoice ? 'INV-0014' : 'QT-0014'}_Mafohla_Solar.pdf`);
  setField('wa-doc-kind', isInvoice ? 'Invoice INV-0014' : 'Quote QT-0014');
  setField('wa-total', formatMoney(totals.totalCents, scenario.code));
  setField('wa-rail', scenario.paymentRail);
}

function bindSegmentedControls() {
  document.querySelectorAll('[data-seg-group]').forEach((button) => {
    button.addEventListener('click', () => {
      const group = button.getAttribute('data-seg-group');
      const value = button.getAttribute('data-seg-value');
      if (!group || !value || !(group in state)) return;

      state[group] = value;
      document
        .querySelectorAll(`[data-seg-group="${group}"]`)
        .forEach((peer) => peer.setAttribute('aria-pressed', String(peer === button)));

      renderSpecimen();
    });
  });
}

function setupSheets() {
  const backdrop = document.getElementById('sheet-backdrop');
  const sheets = Array.from(document.querySelectorAll('.ios-sheet'));
  let activeSheet = null;
  let lastTrigger = null;

  function closeActiveSheet() {
    if (!activeSheet) return;
    activeSheet.dataset.open = 'false';
    activeSheet.setAttribute('aria-hidden', 'true');
    activeSheet.style.transform = '';
    if (backdrop) backdrop.dataset.open = 'false';
    document.body.style.overflow = '';
    const toFocus = lastTrigger;
    activeSheet = null;
    lastTrigger = null;
    if (toFocus && typeof toFocus.focus === 'function') toFocus.focus();
  }

  function openSheet(sheetId, trigger) {
    const target = document.getElementById(sheetId);
    if (!target) return;
    if (activeSheet && activeSheet !== target) closeActiveSheet();
    activeSheet = target;
    lastTrigger = trigger || null;
    target.dataset.open = 'true';
    target.setAttribute('aria-hidden', 'false');
    if (backdrop) backdrop.dataset.open = 'true';
    document.body.style.overflow = 'hidden';
  }

  document.querySelectorAll('[data-open-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-open-sheet');
      if (id) openSheet(id, btn);
    });
  });

  document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
    btn.addEventListener('click', closeActiveSheet);
  });

  if (backdrop) backdrop.addEventListener('click', closeActiveSheet);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeSheet) closeActiveSheet();
  });

  // Swipe-down gesture on pill drag handles (/apple-design)
  sheets.forEach((sheet) => {
    const handle = sheet.querySelector('.sheet-handle-zone');
    if (!handle) return;
    let startY = null;

    handle.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener('pointermove', (e) => {
      if (startY === null) return;
      const deltaY = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translateY(${deltaY}px)`;
    });

    const endDrag = (e) => {
      if (startY === null) return;
      const deltaY = e.clientY - startY;
      startY = null;
      sheet.style.transform = '';
      if (deltaY > 72) closeActiveSheet();
    };

    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);

    sheet.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', closeActiveSheet);
    });
  });
}

bindSegmentedControls();
setupSheets();
renderSpecimen();
