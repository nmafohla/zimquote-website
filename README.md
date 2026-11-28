# ZimQuote Website (`zimquote.hakili.online`)

Public product website, Superhuman-inspired waitlist & 3-step video showcase, and App Store / Google Play legal pages (`/privacy`, `/terms`) for **ZimQuote** — the offline-first quoting and invoicing mobile app built by Hakili for small businesses in Zimbabwe.

---

## Architecture

Zero-build static site following `/dugu-website`, ZimQuote's **Sovereign Ledger** design system, and Apple HIG fluid touch standards:

```text
zimquote-website/
├── site/                        # Exact static root served in local & production
│   ├── index.html               # Split waitlist hero, Before/After, 3-step videos & pricing
│   ├── 404.html                 # Custom 404 ledger page
│   ├── privacy/index.html       # Offline-first v1.0 Privacy Policy
│   ├── terms/index.html         # Terms of Use & Free/Pro lineage rules
│   ├── assets/
│   │   ├── zimquote-icon.svg    # Canonical vector ZimQuote mark (single source of truth)
│   │   └── video/               # 3-step MP4 walkthrough clips & PNG posters
│   ├── css/
│   │   ├── tokens.css           # Sovereign Ledger color, type, spacing & motion tokens
│   │   ├── layout.css           # Superhuman split hero, responsive layout & footer
│   │   ├── controls.css         # Tactile HIG controls, waitlist input & iOS bottom sheets
│   │   ├── specimen.css         # Hero device video frame, PDF floater & Before/After cards
│   │   └── video-showcase.css   # Interactive 3-step video player styles
│   └── js/
│       ├── ledger-math.mjs      # Tested integer-cent USD/ZiG & VAT calculation module
│       └── app.mjs              # Progressive enhancement for waitlist, videos & sheets
├── tests/
│   └── ledger-math.test.mjs     # Node test suite for VAT math & project standards
├── scripts/
│   ├── check-standards.mjs      # Enforces <400-line limit, broken links & secret scan
│   └── dev-server.mjs           # Zero-dependency Node static server (fallback for Docker)
├── docker/nginx.conf            # nginx config matching CDN headers & /404.html routing
├── Dockerfile                   # Pinned nginx:1.28.0-alpine local preview container
├── compose.yaml                 # Maps port 8080 with read-only ./site mount
└── vercel.json                  # Static outputDirectory ("site") & security headers
```

---

## Prerequisites

- **Node.js:** `20+` (for running unit tests, standards checks, or the local fallback server)
- **Docker Compose:** Optional, for running the pinned `nginx:1.28.0-alpine` container locally

---

## Environment Variables

This static site requires **zero secrets or API keys**. See [`.env.example`](./.env.example):

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `PORT` | Port for `npm run serve` local Node preview server | `8080` |

---

## Local Setup & Verification

### Option A — Docker Compose (`nginx:1.28.0-alpine`)

```bash
docker compose up --build
# Open http://localhost:8080
```

### Option B — Node Static Server (Zero Dependencies)

```bash
npm run serve
# Open http://localhost:8080
```

### Run Unit Tests & Standards Checks

```bash
npm run check:lines
npm test
```

---

## Third-Party Resources

- **Google Fonts (`Inter`):** Loaded via `https://fonts.googleapis.com` for Sovereign Ledger display, body, and `tabular-nums` currency rendering. No external scripts, analytics trackers, or third-party SDKs are loaded.

---

## Deployment

- **Static Root:** Upload or point your static host's output directory directly to `site/`, mapping `404` responses to `/404.html` and serving HTTPS security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **Domain (`zimquote.hakili.online`):** DNS for `hakili.online` is managed via Vercel DNS (`vercel dns add` only, after explicit owner approval).
