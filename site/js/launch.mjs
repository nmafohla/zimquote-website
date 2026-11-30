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
  "Active business switcher, live RBZ ZiG rate, and 1-tap New Quote or New Invoice.",
  "Price offline in USD or ZiG with Walk-in Client, saved catalogue items, and 15% VAT.",
  "Track quoted, sent, and paid documents by business and share on WhatsApp or Email.",
];

const TRADES = ["Electrician", "Plumber / trades", "Solar installer", "Salon / tailor", "Mechanic", "Retail / supplier"];
const KEY = "zimquote-early-access";

function classify(value) {
  const trimmed = value.trim();
  if (/^[^\s@<>"'&]+@[^\s@<>"'&]+\.[^\s@<>"'&]+$/.test(trimmed)) return true;
  return /^(\+263|263|0)7\d{8}$/.test(trimmed.replace(/[\s()-]/g, ""));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sheetHtml(currency, totals, lines, rail) {
  const vatLabel = totals.vatMode === "inclusive" ? "VAT 15% inside" : totals.vatMode === "none" ? "VAT" : "VAT 15%";
  const rows = lines
    .map((line) => `<li class="sheet-head"><span>${line.name} · ×${line.qty}</span><span class="tnum">${formatAmount(line.totalCents)}</span></li>`)
    .join("");
  const discount = totals.discountCents ? `<div class="row"><span>Trade discount</span><span class="tnum">−${formatAmount(totals.discountCents)}</span></div>` : "";
  const delivery = totals.deliveryCents ? `<div class="row"><span>Delivery · untaxed</span><span class="tnum">${formatAmount(totals.deliveryCents)}</span></div>` : "";
  return `<div class="sheet-pad"><div class="sheet-head"><div><p class="biz">Moyo</p><p class="tnum">QT-0014 · Tatenda Moyo</p></div><span class="ready">Ready to pay</span></div><p class="tiny tnum eyebrow-muted">28/11/2026 · Specimen</p></div>
    <ul class="lines">${rows}</ul>
    <div class="totals"><div class="row"><span>Subtotal</span><span class="tnum">${formatAmount(totals.subtotalCents)}</span></div>${discount}<div class="row"><span>${vatLabel}</span><span class="tnum">${formatAmount(totals.vatCents)}</span></div>${delivery}</div>
    <div class="total-bar"><div class="sheet-head"><span class="tiny eyebrow-primary">TOTAL DUE</span><strong class="tnum">${formatMoney(totals.totalCents, currency)}</strong></div><p>${rail}</p></div>`;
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
    if (button.hasAttribute("data-discount")) state.discount = !state.discount;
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
  return `mailto:support@zimquote.co.zw?subject=${subject}&body=${body}`;
}

function shareHref() {
  const text = encodeURIComponent("ZimQuote turns a “How much?” into a branded USD or ZiG quote PDF on WhatsApp — even offline. Early access: https://zimquote.co.zw");
  return `https://wa.me/?text=${text}`;
}

async function postWaitlist(signup) {
  const res = await fetch("/api/waitlist.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contact: signup.contact, trade: signup.trade }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Could not save your request right now.");
  }
  return data;
}

function loadSignup() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "");
    if (typeof parsed.contact !== "string" || !classify(parsed.contact)) return null;
    if (typeof parsed.trade !== "string" || !TRADES.includes(parsed.trade)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function renderSaved(form, signup) {
  const box = el("div", "saved");
  const handle = el("div", "sheet-handle");
  handle.setAttribute("aria-hidden", "true");
  const eyebrow = el("p", "tiny good", "YOU'RE ON THE LIST");
  const heading = el("h3", "", "We have saved your early access request.");
  const summary = el("p", "muted");
  const contactSpan = el("span", "tnum", signup.contact);
  summary.append(contactSpan, ` · ${signup.trade}. Select your trade below or share ZimQuote with another business.`);

  const chips = el("div", "chips");
  TRADES.forEach((trade) => {
    const btn = el("button", "chip", trade);
    btn.type = "button";
    btn.setAttribute("aria-pressed", trade === signup.trade ? "true" : "false");
    btn.addEventListener("click", () => {
      const next = { ...signup, trade };
      localStorage.setItem(KEY, JSON.stringify(next));
      document.querySelectorAll("[data-waitlist]").forEach((node) => renderSaved(node, next));
      postWaitlist(next).catch(() => {});
    });
    chips.appendChild(btn);
  });

  const actions = el("div", "actions");
  const waLink = el("a", "btn btn-paid", "Share on WhatsApp");
  waLink.href = shareHref();
  waLink.target = "_blank";
  waLink.rel = "noopener noreferrer";
  const mailLink = el("a", "btn btn-paper", "Email support");
  mailLink.href = mailto(signup);
  actions.append(waLink, mailLink);

  box.append(handle, eyebrow, heading, summary, chips, actions);
  form.replaceChildren(box);
}

function setupWaitlist() {
  const forms = [...document.querySelectorAll("[data-waitlist]")];
  const existing = loadSignup();
  if (existing) {
    forms.forEach((form) => renderSaved(form, existing));
    return;
  }
  forms.forEach((form) => form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = form.querySelector("input");
    const submitBtn = form.querySelector("button[type=submit]");
    const alert = form.querySelector("[role=alert]");
    if (!classify(input.value)) {
      alert.hidden = false;
      alert.textContent = "Enter a valid email, or a Zimbabwe mobile such as +263 77 123 4567.";
      input.setAttribute("aria-invalid", "true");
      if (alert.id) input.setAttribute("aria-describedby", alert.id);
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
    alert.hidden = true;
    const signup = { contact: input.value.trim(), trade: TRADES[0], savedAt: new Date().toISOString() };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Joining...";
    }
    try {
      await postWaitlist(signup);
      localStorage.setItem(KEY, JSON.stringify(signup));
      forms.forEach((node) => renderSaved(node, signup));
    } catch (err) {
      alert.hidden = false;
      alert.textContent = err instanceof Error ? err.message : "Could not save your request. Please try again.";
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Join waitlist";
      }
    }
  }));
}

setupMenu();
setupPhone();
setupWhatsApp();
setupLab();
setupWaitlist();
