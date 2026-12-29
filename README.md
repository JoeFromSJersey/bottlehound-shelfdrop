# ShelfDrop by Bottle Hound

AI-powered **live shelf pages**, instant **social drop cards**, and **counter QR kits** for independent spirits shops. Built for **AWS Amplify Gen 3** (hackathon: Amplify Your Ideas · `#commercial-potential`).

**21+ informational only** — in-store shelf visibility and marketing. No online alcohol sales, cart, checkout, or shipping.

**Deploy target:** `https://shelfdrop.bottlehoundapp.com` (AWS Amplify). This app is **not** published to Grok Build.

## Features (alpha)

| Area | What you get |
|------|----------------|
| **Demo store** | One-click [**Explore Demo Store**](https://shelfdrop.bottlehoundapp.com/s/pine-barrens-spirits) — no login (`/s/pine-barrens-spirits`) |
| **Snap-to-Drop** | Photo → editable bottle card via **Amazon Bedrock** vision (server-side; local mock only with explicit dev flag) |
| **Stock toggles** | `In Stock` / `Low Stock` / `Sold Out` on public shelf + last updated |
| **Marketing kit** | Client-side Canvas: **1080×1920** story + **1080×1080** feed PNGs |
| **QR poster** | Printable counter poster + PNG/SVG download |
| **Bottle Hound bridge** | `GET /api/stores/:slug/drops.json` + optional **HMAC-signed webhooks** |
| **Costs** | `/cost` transparent monthly breakdown for Builder Center article |

Fictional craft spirits only in seed data (no third-party whiskey trademarks).

## Architecture

```
┌─────────────────┐     /api/*      ┌──────────────────┐
│  React + Vite   │ ───────────────►│  Node.js API     │
│  (static dist)  │                 │  (Amplify compute)│
└─────────────────┘                 └────────┬─────────┘
                                               │
                    ┌──────────────────────────┼──────────────────────────┐
                    ▼                          ▼                          ▼
            Amazon Bedrock              Amplify Auth sessions       Amplify Postgres
            (vision on deploy)          + Bearer to /api            + shelf data
```

- **`amplify.jsonc`** — deploy, `spa_fallback`, `backend`, `servers.api` (static `dist` + `/api` routes)
- **`migrations/`** — Postgres schema + row-level security for store owners
- **`server/`** — Express API (Bedrock extract, webhooks, JSON feed)
- **`src/`** — React UI (dashboard, shelf, poster, cost)

## Local development

**Requirements:** Node.js 22+ (24 recommended for Amplify parity), npm.

```bash
git clone https://github.com/JoeFromSJersey/bottlehound-shelfdrop.git
cd bottlehound-shelfdrop
npm ci
cp .env.example .env   # optional
npm run dev
```

- Web: [http://127.0.0.1:5173](http://127.0.0.1:5173)
- API: [http://127.0.0.1:3001](http://127.0.0.1:3001) (proxied through Vite as `/api`)

**Demo paths**

- Home + **Explore Demo Store** → `/s/pine-barrens-spirits`
- JSON feed → `/api/stores/pine-barrens-spirits/drops.json`
- QR poster → `/s/pine-barrens-spirits/poster`
- Costs → `/cost`

Owner sign-in uses **Amplify Auth** (email and password). The dashboard talks to the Amplify auth API; shelf APIs accept the session Bearer token. For full auth locally, run an Amplify Gen 3 local backend or use the deployed preview URL.

### Quality checks

```bash
npm run typecheck
npm test
npm run build
```

## AWS Amplify Gen 3 deploy

Prerequisites: [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) with `aws amplifygen3`, AWS credentials, Node 24+.

```bash
# First-time app (from repo root)
aws amplifygen3 create
aws amplifygen3 local backend add    # if not already in amplify.jsonc

# Optional: Amazon Bedrock model id (server-side only)
aws amplifygen3 var set BEDROCK_MODEL_ID amazon.nova-lite-v1:0 --env production

aws amplifygen3 deploy --env preview
aws amplifygen3 deploy --env production
aws amplifygen3 domain add shelfdrop.bottlehoundapp.com --env production
```

Connect Bedrock via your environment IAM role / integration (see [Add server code](https://docs.aws.amazon.com/amplify/latest/userguide/backend-server-code.html)).

Agent toolkit evidence template: [`docs/agent-toolkit-evidence.md`](docs/agent-toolkit-evidence.md)

## Environment variables

| Variable | Where | Purpose |
|----------|--------|---------|
| `BEDROCK_MODEL_ID` | Server secret | Bedrock model for Snap-to-Drop |
| `AWS_REGION` | Server | Bedrock region (set per Amplify environment) |
| `AMPLIFY_BACKEND_URL` | Set by Amplify | Postgres Data API base URL |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Set by Amplify | User-scoped client operations |
| `PUBLIC_SHELF_BASE_URL` | Server | Canonical shelf URL for QR/cards (e.g. production domain) |
| `VITE_PUBLIC_SHELF_BASE_URL` | Build-time | Same for client-generated assets |
| `PORT` / `HOST` | Local API | Default `3001` / `127.0.0.1` |

Never expose Bedrock or webhook signing secrets to the browser. `.gitignore` excludes `.amplify/`, `.secrets/`, `amplify.local.json`, `.env*`.

## API — Bottle Hound bridge

**Read-only feed**

```http
GET /api/stores/:slug/drops.json
```

**Webhooks** (dashboard): `drop.published`, `drop.status_changed` — JSON body with header `X-Shelfdrop-Signature: sha256=<hmac>`.

## License

MIT — see [LICENSE](LICENSE).