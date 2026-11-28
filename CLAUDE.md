# ZimQuote Public Website (`zimquote.hakili.online`) — Project Rules

Public product website, Superhuman-inspired waitlist & 3-step video showcase, and store compliance pages (`/privacy`, `/terms`) for **ZimQuote** (`co.zw.hakili.zimquote`).

## 1. Architecture & Skill Alignment

- **`/dugu-website` Static Layout:** Served directly from `site/` as plain HTML, CSS, and progressive ES-module JavaScript with zero build step. Every page reads completely with JavaScript disabled.
- **Single Canonical Brand Asset (Engineering Rule 4):** The vector brand mark traced from `app_icon_1024.png` lives once at `site/assets/zimquote-icon.svg` (rather than keeping a duplicate copy under `design/images/`).
- **Language & Copy:** British English (`en-GB`) throughout (`Catalogue`, `Colour`, `Itemised`, `Organise`, `DD/MM/YYYY`), matching `zimquote/CLAUDE.md`. Contact actions use `mailto:support@hakili.co.zw`.
- **Sovereign Ledger Visual System (`zimquote/DESIGN.md` + `/frontend-design` + `/apple-design`):**
  - Zero decorative gradients, zero stock photography, zero illustrative emojis, 1.5px–2px stroke SVG line icons only.
  - Inter typography with strict `font-variant-numeric: tabular-nums` (`tnum`) on all figures, currencies (`USD`, `ZiG`), dates (`DD/MM/YYYY`), and document numbers (`QT-0014`, `INV-0014`).
  - Minimum `48px` touch targets, `cubic-bezier(0.32, 0.72, 0, 1)` spring physics, `scale(0.96)` tactile active feedback, hover rules gated by `@media (hover: hover) and (pointer: fine)`, and iOS-style bottom sheets with pill drag handles on mobile.
- **File Limits & Testing (Engineering Rules 5 & 8):**
  - Every source file is strictly `< 400` lines (`npm run check:lines`).
  - Integer-cent money and VAT calculations (`none`, `exclusive`, `inclusive` on `subtotal - discount`, never `deliveryFee`) live in `site/js/ledger-math.mjs` and are unit-tested in `tests/ledger-math.test.mjs` (`npm test`).

## 2. Hosting Rule Note (Engineering Rule 9 vs Vercel)

- Global Engineering Rule 9 defaults new `*.hakili.online` projects to **AWS Amplify Hosting** (`--profile Hakili --region eu-west-2`), with Vercel DNS (`vercel dns add`) used for `hakili.online` records, unless a project's `CLAUDE.md` explicitly records a host exception and the owner approves deployment.
- Both `Dockerfile` + `compose.yaml` (local nginx parity) and `vercel.json` (`outputDirectory: "site"` + CSP/security headers) are included for portability, and **no production or cloud deployment is executed without explicit owner confirmation**.
