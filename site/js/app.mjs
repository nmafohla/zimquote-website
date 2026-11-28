const DEMO_STEPS = [
  {
    src: '/assets/video/step1_offline.mp4',
    poster: '/assets/video/step1_00.png',
    caption: 'Step 1/3 · Business & EcoCash details saved once',
  },
  {
    src: '/assets/video/step2_currency.mp4',
    poster: '/assets/video/step2_00.png',
    caption: 'Step 2/3 · Price in USD or ZiG in seconds',
  },
  {
    src: '/assets/video/step3_whatsapp.mp4',
    poster: '/assets/video/step3_00.png',
    caption: 'Step 3/3 · Send branded PDF on WhatsApp & mark paid',
  },
];

let selectedTrade = 'Plumber / Trades';
let submittedContact = '';

function setupWaitlistFlow(openSheet) {
  const form = document.getElementById('waitlist-form');
  const input = document.getElementById('waitlist-contact');
  const errorEl = document.getElementById('waitlist-error');
  const confirmEl = document.getElementById('thanks-contact');
  const mailtoBtn = document.getElementById('thanks-mailto');
  const waBtn = document.getElementById('thanks-whatsapp');
  const tradeButtons = Array.from(document.querySelectorAll('[data-trade]'));
  if (!form || !input) return;

  function syncLinks() {
    const body = [
      'Hi Hakili team,',
      '',
      'Please add me to the ZimQuote early access list.',
      `Contact: ${submittedContact || '(not entered)'}`,
      `Business type: ${selectedTrade}`,
    ].join('\n');

    if (mailtoBtn) {
      mailtoBtn.setAttribute(
        'href',
        `mailto:support@hakili.co.zw?subject=${encodeURIComponent('ZimQuote Early Access')}&body=${encodeURIComponent(body)}`,
      );
    }

    if (waBtn) {
      const shareText =
        'Check out ZimQuote — turn WhatsApp price requests into branded USD/ZiG quote & invoice PDFs in under 2 minutes: https://zimquote.hakili.online';
      waBtn.setAttribute('href', `https://wa.me/?text=${encodeURIComponent(shareText)}`);
    }
  }

  tradeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTrade = btn.getAttribute('data-trade') || selectedTrade;
      tradeButtons.forEach((peer) => peer.setAttribute('aria-pressed', String(peer === btn)));
      syncLinks();
    });
  });

  form.setAttribute('novalidate', '');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = input.value.trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
    const validPhone = /^\+?[0-9\s-]{8,16}$/.test(raw);
    if (!validEmail && !validPhone) {
      if (errorEl) errorEl.textContent = 'Enter a valid email address or +263 WhatsApp number.';
      input.focus();
      return;
    }
    if (errorEl) errorEl.textContent = '';
    submittedContact = raw;
    if (confirmEl) confirmEl.textContent = raw;
    syncLinks();
    openSheet('thankyou-sheet', form.querySelector('button[type="submit"]'));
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
      tab.setAttribute('aria-selected', String(i === index));
      const bar = tab.querySelector('.demo-progress__bar');
      if (bar) bar.style.width = '0%';
    });
    if (caption) caption.textContent = step.caption;
    video.poster = step.poster;
    video.src = step.src;
    video.load();
    if (shouldPlay) video.play().catch(() => {});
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
    const bar = tabs[currentStep]?.querySelector('.demo-progress__bar');
    if (bar) bar.style.width = `${pct.toFixed(1)}%`;
  });

  video.addEventListener('ended', () => {
    selectStep((currentStep + 1) % DEMO_STEPS.length, true);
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
    activeSheet.setAttribute('inert', '');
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
    target.removeAttribute('inert');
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

  return openSheet;
}

const openSheet = setupSheets();
setupWaitlistFlow(openSheet);
setupVideoShowcase();
