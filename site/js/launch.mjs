import { calculateLedgerTotals, formatMoney } from "./ledger-math.mjs";

function formatAmount(cents) {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0 ? "-" : ""}${grouped}.${frac}`;
}

const CATALOGUE = {
  USD: {
    rail: "EcoCash 0771 234 567 · CBZ Nostro USD",
    discountCents: 500,
    deliveryCents: 800,
    items: [
      { id: "board", name: "DB board & breakers", unitCents: 4500 },
      { id: "labour", name: "Labour, 4 hours", unitCents: 3000 },
      { id: "cable", name: "Cable & sundries", unitCents: 1250 },
    ],
  },
  ZiG: {
    rail: "EcoCash ZiG Biller 44821 · ZB Bank ZiG",
    discountCents: 13500,
    deliveryCents: 21600,
    items: [
      { id: "board", name: "DB board & breakers", unitCents: 121500 },
      { id: "labour", name: "Labour, 4 hours", unitCents: 81000 },
      { id: "cable", name: "Cable & sundries", unitCents: 33750 },
    ],
  },
};

const VAT_COPY = {
  none: "No VAT on this quote. Delivery, if any, is added in full.",
  exclusive: "15% VAT is added on subtotal minus discount. Delivery is never taxed.",
  inclusive: "15% VAT sits inside the item prices. Delivery is added after, untaxed.",
};

const PHONE = [
  "Logo, +263 phone, EcoCash and bank details stay on the phone for every quote after this.",
  "USD or ZiG, integer cents, VAT that never touches delivery. No data bundle required.",
  "A branded A4 leaves in the share sheet. Mark it paid when the EcoCash lands.",
];

const TRADES = ["Electrician", "Plumber / trades", "Solar installer", "Salon / tailor", "Mechanic", "Retail / supplier"];
const KEY = "zimquote-early-access";

function classify(value) {
  const trimmed = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  return /^(\+263|263|0)7\d{8}$/.test(trimmed.replace(/[\s()-]/g, ""));
}

function sheetHtml(currency, totals, lines, rail) {
  const vatLabel = totals.vatMode === "inclusive" ? "VAT 15% inside" : totals.vatMode === "none" ? "VAT" : "VAT 15%";
  const rows = lines
    .map((line) => `<li class="sheet-head"><span>${line.name} · ×${line.qty}</span><span class="tnum">${formatAmount(line.totalCents)}</span></li>`)
    .join("");
  const discount = totals.discountCents ? `<div class="row"><span>Trade discount</span><span class="tnum">−${formatAmount(totals.discountCents)}</span></div>` : "";
  const delivery = totals.deliveryCents ? `<div class="row"><span>Delivery · untaxed</span><span class="tnum">${formatAmount(totals.deliveryCents)}</span></div>` : "";
  return `<div class="sheet-pad"><div class="sheet-head"><div><p class="biz">Mafohla Electrical</p><p class="tnum">QT-0014 · Tatenda Moyo</p></div><span class="ready">Ready to pay</span></div><p class="tiny tnum" style="color:var(--muted);font-weight:500">28/11/2026 · Specimen</p></div>
    <ul class="lines">${rows}</ul>
    <div class="totals"><div class="row"><span>Subtotal</span><span class="tnum">${formatAmount(totals.subtotalCents)}</span></div>${discount}<div class="row"><span>${vatLabel}</span><span class="tnum">${formatAmount(totals.vatCents)}</span></div>${delivery}</div>
    <div class="total-bar"><div class="sheet-head"><span class="tiny" style="color:var(--primary)">TOTAL DUE</span><strong class="tnum">${formatMoney(totals.totalCents, currency)}</strong></div><p>${rail}</p></div>`;
}

function setupPhone() {
  const root = document.querySelector("[data-phone]");
  if (!root) return;
  const screens = [...root.querySelectorAll("[data-screen]")];
  const tabs = [...document.querySelectorAll("[data-step]")];
  const caption = document.querySelector("[data-caption]");
  let step = 0;
  const show = (next) => {
    step = next;
    screens.forEach((node) => node.toggleAttribute("hidden", node.dataset.screen !== String(step)));
    tabs.forEach((tab) => tab.setAttribute("aria-selected", tab.dataset.step === String(step) ? "true" : "false"));
    if (caption) caption.textContent = PHONE[step];
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => show(Number(tab.dataset.step))));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(() => show((step + 1) % PHONE.length), 4200);
  }
}

function setupMenu() {
  const button = document.querySelector(".menu-btn");
  const nav = document.getElementById("mobile-nav");
  if (!button || !nav) return;
  button.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.textContent = open ? "Close" : "Menu";
  });
  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
    nav.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
    button.textContent = "Menu";
  }));
}

function setupWhatsApp() {
  const root = document.querySelector("[data-wa]");
  if (!root) return;
  const send = root.querySelector("[data-send]");
  send?.addEventListener("click", () => {
    root.querySelector("[data-sent]")?.removeAttribute("hidden");
    root.querySelector("[data-attach]")?.setAttribute("hidden", "");
    const caption = root.querySelector("[data-caption-wa]");
    if (caption) caption.textContent = "Sent to Tatenda";
    send.disabled = true;
    send.setAttribute("aria-label", "PDF sent on WhatsApp");
  });
}

function setupLab() {
  const root = document.querySelector("[data-lab]");
  if (!root) return;
  const state = { currency: "USD", vat: "exclusive", discount: true, delivery: false, qty: { board: 1, labour: 1, cable: 1 } };
  const lines = root.querySelector("[data-lines]");
  const paintLines = () => {
    const cat = CATALOGUE[state.currency];
    lines.innerHTML = cat.items.map((item) => `<li><div><strong>${item.name}</strong><br /><span class="tnum muted">${formatMoney(item.unitCents, state.currency)} each</span></div><div class="stepper"><button type="button" data-bump="${item.id}:-1" aria-label="Fewer ${item.name}">−</button><span class="tnum">${state.qty[item.id]}</span><button type="button" data-bump="${item.id}:1" aria-label="More ${item.name}">+</button></div></li>`).join("");
  };
  const paint = () => {
    const cat = CATALOGUE[state.currency];
    const picked = cat.items.filter((item) => state.qty[item.id] > 0);
    const totals = calculateLedgerTotals({
      items: picked.map((item) => ({ qty: state.qty[item.id], unitCents: item.unitCents })),
      discountCents: state.discount ? cat.discountCents : 0,
      deliveryCents: state.delivery ? cat.deliveryCents : 0,
      vatMode: state.vat,
    });
    const view = picked.map((item, index) => ({ name: item.name, qty: state.qty[item.id], totalCents: totals.lineTotalsCents[index] }));
    root.querySelector("[data-sheet]").innerHTML = sheetHtml(state.currency, totals, view, cat.rail);
    root.querySelector("[data-live]").textContent = formatMoney(totals.totalCents, state.currency);
    root.querySelector("[data-vat-copy]").textContent = VAT_COPY[state.vat];
    root.querySelector("[data-empty]").hidden = view.length > 0;
    root.querySelector("[data-discount-label]").textContent = formatMoney(cat.discountCents, state.currency);
    root.querySelector("[data-delivery-label]").textContent = `${formatMoney(cat.deliveryCents, state.currency)} · untaxed`;
    paintLines();
  };
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.currency) state.currency = button.dataset.currency;
    if (button.dataset.vat) state.vat = button.dataset.vat;
    if (button.dataset.discount !== undefined && button.hasAttribute("data-discount")) state.discount = !state.discount;
    if (button.hasAttribute("data-delivery")) state.delivery = !state.delivery;
    if (button.dataset.bump) {
      const [id, delta] = button.dataset.bump.split(":");
      state.qty[id] = Math.max(0, Math.min(9, state.qty[id] + Number(delta)));
    }
    root.querySelectorAll("[data-currency]").forEach((node) => node.setAttribute("aria-pressed", node.dataset.currency === state.currency ? "true" : "false"));
    root.querySelectorAll("[data-vat]").forEach((node) => node.setAttribute("aria-pressed", node.dataset.vat === state.vat ? "true" : "false"));
    root.querySelector("[data-discount]")?.setAttribute("aria-pressed", state.discount ? "true" : "false");
    root.querySelector("[data-delivery]")?.setAttribute("aria-pressed", state.delivery ? "true" : "false");
    paint();
  });
  paint();
}

function mailto(signup) {
  const subject = encodeURIComponent("ZimQuote early access");
  const body = encodeURIComponent(`Please add me to the ZimQuote early list.\n\nContact: ${signup.contact}\nTrade: ${signup.trade}\n`);
  return `mailto:support@hakili.co.zw?subject=${subject}&body=${body}`;
}

function shareHref() {
  const text = encodeURIComponent("ZimQuote turns a “How much?” into a branded USD or ZiG quote PDF on WhatsApp — even offline. Early access: https://zimquote.hakili.online");
  return `https://wa.me/?text=${text}`;
}

function loadSignup() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "");
    if (!parsed.contact || !parsed.trade) return null;
    return parsed;
  } catch {
    return null;
  }
}

function renderSaved(form, signup) {
  form.innerHTML = `<div class="saved"><p class="tiny good">SAVED ON THIS DEVICE</p><h3>Confirm so we can actually reach you.</h3><p class="muted"><span class="tnum">${signup.contact}</span> · ${signup.trade}. This page keeps the request here — the email is what sends it.</p><div class="chips">${TRADES.map((trade) => `<button type="button" class="chip" data-trade="${trade}" aria-pressed="${trade === signup.trade}">${trade}</button>`).join("")}</div><div class="actions"><a class="btn btn-primary" href="${mailto(signup)}">Confirm via email</a><a class="btn btn-primary" style="background:var(--paid)" href="${shareHref()}" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a></div></div>`;
  form.querySelectorAll("[data-trade]").forEach((button) => button.addEventListener("click", () => {
    const next = { ...signup, trade: button.dataset.trade };
    localStorage.setItem(KEY, JSON.stringify(next));
    document.querySelectorAll("[data-waitlist]").forEach((node) => renderSaved(node, next));
  }));
}

function setupWaitlist() {
  const forms = [...document.querySelectorAll("[data-waitlist]")];
  const existing = loadSignup();
  if (existing) {
    forms.forEach((form) => renderSaved(form, existing));
    return;
  }
  forms.forEach((form) => form.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = form.querySelector("input");
    const alert = form.querySelector("[role=alert]");
    if (!classify(input.value)) {
      alert.hidden = false;
      alert.textContent = "Enter a valid email, or a Zimbabwe mobile such as +263 77 123 4567.";
      return;
    }
    const signup = { contact: input.value.trim(), trade: TRADES[0], savedAt: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(signup));
    forms.forEach((node) => renderSaved(node, signup));
  }));
}

setupMenu();
setupPhone();
setupWhatsApp();
setupLab();
setupWaitlist();
