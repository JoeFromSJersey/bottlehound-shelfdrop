# ShelfDrop by Bottle Hound

AI-powered **live shelf pages**, instant **social drop cards**, and **counter QR kits** for independent spirits shops. Built for **AWS Amplify Gen 3** (hackathon: Amplify Your Ideas · `#commercial-potential`).

**21+ informational only** — in-store shelf visibility and marketing. No online alcohol sales, cart, checkout, or shipping.

**Production:** `https://shelfdrop.bottlehoundapp.com` (AWS Amplify Gen 3).

## Features (alpha)

| Area | What you get |
|------|----------------|
| **Demo store** | One-click [**Explore Demo Store**](https://shelfdrop.bottlehoundapp.com/s/pine-barrens-spirits) — no login (`/s/pine-barrens-spirits`) |
| **Snap-to-Drop** | Photo → editable bottle card via **Amazon Bedrock** (server-side; local mock only with explicit dev flag) |
| **Owner shelf** | Sign in, publish, **edit**, **delete**, and toggle stock on your bottles |
| **Stock toggles** | `In Stock` / `Low Stock` / `Sold Out` on public shelf + last updated |
| **Marketing kit** | Client-side Canvas: **1080×1920** story + **1080×1080** feed PNGs |
| **QR poster** | Printable counter poster + PNG/SVG download |
| **Bottle Hound bridge** | `GET /api/stores/:slug/drops.json` + optional **HMAC-signed webhooks** |
| **Costs** | `/cost` transparent monthly breakdown (Amplify Basic + Bedrock tokens) |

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
            (vision on deploy)          + session header to /api    + shelf data
```

- **`amplify.jsonc`** — deploy, `spa_fallback`, `backend` auth, `servers.api` (static `dist` + `/api` routes)
- **`migrations/`** — Postgres schema + **row-level security** policies for browser clients using the publishable key
- **`server/`** — Express API: **service-role** Postgres access (bypasses RLS), ownership checks on owner routes, Bedrock extract, webhooks, JSON feed
- **`src/`** — React UI (dashboard, shelf, poster, cost)

**Data access:** Browser clients use the Amplify Data API with RLS. The Node API uses the backend **service role** (`createClientFromEnv` + IAM) for authoritative reads/writes and **enforces store ownership in application code** (403 for non-owners). Deployed environments require Postgres; file/memory storage is only for local dev (`SHELFDROP_FILE_STORE=1`).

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

Owner sign-in uses **Amplify Auth** (email and password). The dashboard sends the Amplify session to owner `/api/*` routes. For full auth + Postgres locally, use Amplify Gen 3 `local run` or the deployed preview URL.

### Quality checks

```bash
npm run typecheck
npm test
npm run build
```

## AWS Amplify Gen 3 deploy

Prerequisites: [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) with `aws amplifygen3`, AWS credentials, Node 24+.

```bash
aws amplifygen3 deploy --env preview    # validate before production
aws amplifygen3 deploy --env production
```

Batch preview deploys during development—the Basic plan shares **5 vCPU-hours/month** for builds and server rendering across your account ([Amplify pricing](https://aws.amazon.com/amplify/pricing/)).

Connect Bedrock via an Amplify integration on the app environment.

Hackathon evidence notes: [`docs/agent-toolkit-evidence.md`](docs/agent-toolkit-evidence.md)

## Environment variables

| Variable | Where | Purpose |
|----------|--------|---------|
| `BEDROCK_MODEL_ID` / integration | Server | Bedrock model for Snap-to-Drop |
| `AMPLIFY_BACKEND_URL` | Set by Amplify | Postgres Data API base URL |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Set by Amplify | Browser Data API client |
| `PUBLIC_SHELF_BASE_URL` | Server | Canonical shelf URL for QR/cards |
| `VITE_PUBLIC_SHELF_BASE_URL` | Build-time | Same for client-generated assets |
| `SHELFDROP_EXTRACT_DAILY_CAP` | Server | Shared app daily photo-read cap (default 500) |
| `SHELFDROP_EXTRACT_VISITOR_DAILY_CAP` | Server | Per-visitor daily photo-read cap (default 60; checked before shared cap) |
| `SHELFDROP_EXTRACT_PER_MINUTE` | Server | Per-visitor minute cap (default 12) |
| `SHELFDROP_TRUST_PROXY_HOPS` / `TRUST_PROXY_HOPS` | Server | Local dev only; deploy uses AWS ip-ranges walk on `X-Forwarded-For` |
| `SHELFDROP_AWS_IP_REGIONS` | Build | Optional comma list limiting EC2 prefixes in bundled `ip-ranges.json` (unset = all EC2 regions) |
| `SHELFDROP_RATE_LIMIT_SECRET` | Server secret | **Required in production/preview deploy.** HMAC key for rate-limit identity hashing (never the publishable key) |
| `SHELFDROP_ALLOW_MOCK_EXTRACTOR` | Local only | Deterministic mock extract (never in deploy) |
| `SHELFDROP_FILE_STORE` | Local | `1` to persist memory store JSON under `./data` |
| `PORT` / `HOST` | Local API | Default `3001` / `127.0.0.1` |

Never expose Bedrock, rate-limit, or webhook signing secrets to the browser. `.gitignore` excludes `.amplify/`, `.secrets/`, `amplify.local.json`, `.env*`.

## API — Bottle Hound bridge

**Read-only feed**

```http
GET /api/stores/:slug/drops.json
```

**Owner routes** require a signed-in owner (except demo shelf publish/toggle/reset). Non-owners receive **403**.

**Webhooks** (dashboard): `drop.published`, `drop.status_changed`, `drop.updated`, `drop.deleted` — JSON body with header `X-Shelfdrop-Signature: sha256=<hmac>`. Deletes and edits that remove a bottle from the public shelf still emit `drop.deleted` / `drop.updated` when configured.

## License

MIT — see [LICENSE](LICENSE).