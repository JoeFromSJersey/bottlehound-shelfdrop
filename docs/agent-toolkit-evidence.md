# AWS Agent Toolkit & Amplify Gen 3 — evidence checklist

Use this checklist when capturing screenshots for the **Amplify Your Ideas** hackathon submission and Builder Center article.

## Agent Toolkit skill install

- [ ] Run: `aws agent-toolkit add-skill --skill-name aws-amplify`
- [ ] Screenshot: terminal showing successful skill install
- [ ] Screenshot: skill listed in your agent tooling (Cursor / CLI)

## Amplify Gen 3 CLI

- [ ] `aws amplifygen3 help` (CLI v2 with amplifygen3 subcommand)
- [ ] `aws amplifygen3 create` or repo connect — app name `shelfdrop`
- [ ] `aws amplifygen3 local backend add` — `migrations/`, `.secrets/`, `amplify.jsonc` backend block
- [ ] `aws amplifygen3 local run` — local Postgres + API + Vite (optional; alpha validates with `npm run dev`)
- [ ] `aws amplifygen3 deploy --env preview`
- [ ] `aws amplifygen3 deploy --env production`
- [ ] `aws amplifygen3 domain add shelfdrop.bottlehoundapp.com --env production`

## App verification (Gate 1 — no login)

- [ ] Landing page **Explore Demo Store** button
- [ ] `/s/pine-barrens-spirits` shelf with 5–6 fictional bottles
- [ ] Toggle stock statuses (demo)
- [ ] Snap-to-Drop photo → draft card
- [ ] Download story + feed PNGs
- [ ] `/s/pine-barrens-spirits/poster` QR PNG/SVG
- [ ] `GET /api/stores/pine-barrens-spirits/drops.json`
- [ ] `/cost` transparency page

## Bedrock (optional production)

- [ ] Integration or IAM role for Bedrock runtime
- [ ] `aws amplifygen3 var set BEDROCK_MODEL_ID --env production`
- [ ] Screenshot: Snap-to-Drop showing `bedrock` source in dashboard

## Notes

- Do **not** publish this repo to Grok Build Apps — target host is **AWS Amplify** only.
- No Bottle Hound private secrets in this repository.