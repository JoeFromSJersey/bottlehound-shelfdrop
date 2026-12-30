# AWS Agent Toolkit — Amplify skill evidence (ShelfDrop)

Dated facts for the **Amplify Your Ideas** hackathon submission. Artifacts live under `/opt/cursor/artifacts/` on the Cloud Agent VM with a `toolkit-` prefix (screenshots and text exports).

## Install (verified)

| Field | Value |
|--------|--------|
| Command | `aws agent-toolkit add-skill --skill-name aws-amplify` |
| First install (transcript) | **2025-12-25 ~19:00 UTC** — output: `Installed aws-amplify (v3) to Cursor — ~/.cursor/skills.` |
| Still installed **2025-12-30** | `aws agent-toolkit list-installed-skills` → agent **Cursor**, name **aws-amplify**, path `~/.cursor/skills/aws-amplify/SKILL.md`, version **v3** |
| On-disk `SKILL.md` mtime | **2025-12-25 19:00:05 UTC** (matches install) |

Artifacts: `toolkit-list-installed-2026-12-30.png`, `toolkit-list-installed-2026-12-30.txt`, `toolkit-install-dec25-transcript-excerpt.txt` (transcript excerpt; no separate Dec 25 terminal log file survived on disk).

## Skill usage (honest)

| When (UTC) | Evidence | What happened |
|------------|----------|----------------|
| **2025-12-25 17:56** | Cloud agent `read_file` on **plugin-bundled** `$2/aws-amplify/SKILL.md` (not yet the toolkit path under `~/.cursor/skills`) | Alpha scaffold → PR #1 |
| **2025-12-25 19:00** | `add-skill` + `list-installed-skills` (transcript) | Toolkit copy installed to `~/.cursor/skills` |
| **2025-12-25 19:00+** | `aws amplifygen3` deploy/create (transcript); **no** logged reads of `~/.cursor/skills/aws-amplify/*` | Deployments `cha2zwwafc`, `rvlphokqa3`, `kxjntkotys`, etc. |
| **2025-12-30** | Round 5: read `~/.cursor/skills/aws-amplify/SKILL.md` and `references/backend-migrations-create.md` before `migrations/20261230140000_rate_limit_counters.sql` | Log: `toolkit-skill-read-round5-2026-12-30.txt` |

**Plain statement:** Most alpha code was written **before** the toolkit CLI install, using the separate Cursor AWS plugin copy of the same skill family. After install, deploy steps followed Amplify Gen 3 CLI/docs; the transcript does **not** show the toolkit-installed skill file being read until **this round (2025-12-30)**.

## Amplify Gen 3 CLI (ShelfDrop app)

- App name: **shelfdrop**
- Custom domain (production): `shelfdrop.bottlehoundapp.com`
- Production deployment (post PR #2): `znb1ty9rrt` @ merge `5cbf93cb` (not modified in round 5)
- Preview deploy for round 5: see PR / agent report (preview only)

Deployment history export: `toolkit-deployment-history-2026-12-30.txt`

## What to capture manually for submission

- Screenshot: `aws agent-toolkit list-installed-skills` (see artifact above)
- Screenshot: Snap-to-Drop with `source: bedrock` on preview or production
- Screenshot: `/cost` transparency page after round 5 pricing corrections

No Bottle Hound private secrets belong in this repository.