# Build log: Claude Code with the `aws-amplify` Agent Toolkit skill

Times are IST. They come from git commit times and file modification times, except where a file states its own time.

## Files in this folder and beside it

| File | What it shows |
| --- | --- |
| [`01-skill-install.txt`](01-skill-install.txt) | CLI messages: `aws-amplify` (v3) already installed for agents and for Claude Code |
| [`02-claude-code-skill-check.md`](02-claude-code-skill-check.md) | The skill listed as available inside a Claude Code session |
| [`03-p2-local-init.txt`](03-p2-local-init.txt) | Raw output of `aws amplifygen3 local init` |
| [`../../amplify.jsonc`](../../amplify.jsonc) | The file that command generated |

## P0: setup

| When | What |
| --- | --- |
| 2026-12-15 18:52 | Skill install messages saved (`01`). Repository started (commit `136acff`). |
| 2026-12-15 18:55 | Skill confirmed in Claude Code (`02`). |
| 2026-12-15 18:56–18:58 | `CLAUDE.md` with scope, formulas and the P0–P5 plan (commits `3337db0`, `85e5575`). |

## P1: simulator kernel

| When | What |
| --- | --- |
| 2026-12-15 19:18 | NKI container, blocked matmul kernel and tests. All 20 settings match NumPy at full size (commit `536ab60`, notes in `lambda/p1_timing_notes.md`). |

## P2-Local: estimate engine and core UI

| When | What |
| --- | --- |
| 2026-12-16 | Claude Code loaded the `aws-amplify` skill and read its getting-started and app references. |
| 2026-12-16 | Scaffolded Next.js with `--no-cache-components`, as the skill advises, so static pages stay static. |
| 2026-12-16 20:24 | `aws amplifygen3 local init` (offline, frontend only) wrote `amplify.jsonc`: build command `npx @aws-amplifygen3/adapter-nextjs`, output `.amplify`, no active `backend` block (`03`). |
| 2026-12-16 | Ran the adapter build locally: succeeded. |
| 2026-12-16 20:26 | Commit `303e082`. |

## P3-Local: remaining UI, API route and Lambda package

| When | What |
| --- | --- |
| 2026-12-16 | From the skill's runtime troubleshooting reference: Amplify server requests are cut off at 60 s. `/api/check` was given a 55 s limit. |
| 2026-12-16 | From the skill's variables reference: server secrets are set with `var set --secret` and read from `process.env`. |
| 2026-12-16 | Recorded `nki.simulate` results for all 20 settings in a local container. Adapter build succeeded. |
| 2026-12-16 21:02 | Commit `671e00c`. |

## P4-Local: hardening and documentation

| When | What |
| --- | --- |
| 2026-12-16 21:13 | Timed the handler before changes: 51.1 s cold. |
| 2026-12-16 21:15 | NumPy reference moved into the image build. Cold call afterwards: 36.7 s. |
| 2026-12-16 | `sam validate --lint` passed; `sam build` succeeded with Finch. |
| 2026-12-16 | Read `aws amplifygen3 var set`, `deploy` and `create` help (no cloud calls) to write the deployment steps. |
| 2026-12-16 | UI hardening and phone layout checks in headless Chrome; adapter build succeeded; README, notices and this log written. |

## Cloud Sprint: pending

Blocked on AWS account login. None of these have been run.

- [ ] `aws login`
- [ ] `sam deploy` the simulator and note `SimulatorUrl`
- [ ] `aws amplifygen3 create`
- [ ] `aws amplifygen3 var set` for `NKI_RUNNER_URL` and `RUNNER_SHARED_SECRET` (`--secret`)
- [ ] `aws amplifygen3 deploy`, check preview, then `deploy -e production`
- [ ] Check the 20-row values and **Run on AWS simulator** on the live site (the P2 and P3 pass checks)
- [ ] Time a cold live call and check running cost
- [ ] Add the live URL and measured cost to `README.md`

The commands in full are in the [README](../../README.md#deploy-to-aws).
