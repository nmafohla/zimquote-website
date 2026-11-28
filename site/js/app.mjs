import {
  SPECIMEN_SCENARIOS,
  calculateLedgerTotals,
  formatMoney,
} from './ledger-math.mjs';

const state = {
  docType: 'quote',
  currency: 'USD',
  vatMode: 'exclusive',
};

const DEMO_STEPS = [
  {
    src: '/assets/video/step1_offline.mp4',
    poster: '/assets/video/step1_00.png',
    caption: 'Step 1/3 · Business & EcoCash details saved once (works offline)',
  },
  {
    src: '/assets/video/step2_currency.mp4',
    poster: '/assets/video/step2_00.png',
    caption: 'Step 2/3 · Price in USD or ZiG with instant totals',
  },
  {
    src: '/assets/video/step3_whatsapp.mp4',
    poster: '/assets/video/step3_00.png',
    caption: 'Step 3/3 · Tap Share PDF → WhatsApp → Mark Paid',
  },
];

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

  const setField = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setField('spec-doc-type', isInvoice ? 'INVOICE' : 'QUOTE');
  setField('spec-doc-num', isInvoice ? 'INV-0014' : 'QT-0014');
  setField(
    'spec-lineage-note',
    isInvoice
      ? 'Converted from Quote QT-0014 in 1 tap'
      : 'Ready to send on WhatsApp · Works offline',
  );

  const statusEl = document.getElementById('spec-status');
  if (statusEl) {
    statusEl.className = isInvoice ? 'status-chip status-chip--paid' : 'status-chip status-chip--sent';
    statusEl.textContent = isInvoice ? 'Paid · EcoCash' : 'Sent · 14 Days';
  }

  totals.lineTotalsCents.forEach((lineTotal, index) => {
    const item = scenario.items[index];
    if (item) setField(`spec-rate-${index}`, formatMoney(item.unitCents, scenario.code));
    setField(`spec-line-${index}`, formatMoney(lineTotal, scenario.code));
  });

  const vatLabelMap = {
    none: 'VAT (None · 0%)',
    exclusive: 'VAT (15% Excl.)',
    inclusive: 'VAT (15% Incl.)',
  };

  setField('spec-subtotal', formatMoney(totals.subtotalCents, scenario.code));
  setField('spec-discount', `-${formatMoney(totals.discountCents, scenario.code)}`);
  setField('spec-delivery', formatMoney(totals.deliveryCents, scenario.code));
  setField('spec-vat', formatMoney(totals.vatCents, scenario.code));
  setField('spec-vat-label', vatLabelMap[state.vatMode]);
  setField('spec-total', formatMoney(totals.totalCents, scenario.code));
  setField('spec-rail', scenario.paymentRail);
  setField('spec-qr-label', scenario.qrLabel);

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

function setupVideoShowcase() {
  const video = document.getElementById('demo-video');
  const caption = document.getElementById('demo-caption');
  const replayBtn = document.getElementById('demo-replay');
  const tabs = Array.from(document.querySelectorAll('[data-demo-step]'));
  if (!video || tabs.length === 0) return;

  let currentStep = 0;

  function selectStep(index, shouldPlay = true) {
    const step = DEMO_STEPS[index];
    if (!step) return;
    currentStep = index;
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      const bar = tab.querySelector('.demo-progress__bar');
      if (bar) bar.style.width = '0%';
    });
    if (caption) caption.textContent = step.caption;
    video.poster = step.poster;
    video.src = step.src;
    video.load();
    if (shouldPlay) {
      video.play().catch(() => {});
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const idx = Number(tab.getAttribute('data-demo-step'));
      if (!Number.isNaN(idx)) selectStep(idx, true);
    });
  });

  video.addEventListener('timeupdate', () => {
    if (!video.duration) return;
    const pct = Math.min(100, (video.currentTime / video.duration) * 100);
    const activeBar = tabs[currentStep]?.querySelector('.demo-progress__bar');
    if (activeBar) activeBar.style.width = `${pct.toFixed(1)}%`;
  });

  video.addEventListener('ended', () => {
    const next = (currentStep + 1) % DEMO_STEPS.length;
    selectStep(next, true);
  });

  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      video.currentTime = 0;
      video.play().catch(() => {});
    });
  }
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
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeSheet) closeActiveSheet();
  });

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
      sheet.style.transform = `translateY(${Math.max(0, e.clientY - startY)}px)`;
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
    sheet.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', closeActiveSheet));
  });
}

bindSegmentedControls();
setupVideoShowcase();
setupSheets();
renderSpecimen();
