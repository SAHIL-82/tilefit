# TileFit: single source of truth

Web lab for the AWS Amplify Your Ideas hackathon. Category: `#workplace-efficiency`.
Work in phases P0–P5. Do not build beyond the current phase.

## 1. Project Identity & Scope (Version 1 Only)

- **What TileFit is:** A web lab where you change the block size (`B_M`, `B_N`) of one fixed matrix multiply (`M × K × N = 2048 × 2048 × 4096` in BF16 on one Trainium2 core) and immediately see whether it fits in on-chip SBUF memory and how long it takes, plus a "Run on AWS simulator" check using `nki.simulate`.
- **Core hook:** A Trainium kernel can pass AWS's free CPU simulator and still not fit on the chip, or spend most of its time waiting for data.
- **Hackathon category:** `#workplace-efficiency`.

### Version 1 features ONLY

- Two sliders with fixed stops: `B_M` in `[128, 256, 512, 1024, 2048]` and `B_N` in `[512, 1024, 2048, 4096]`.
- One verdict, tested in this exact order:
  1. **Does not fit**: `sbuf_kib > 224` (strictly greater than 224 KiB; 224 KiB itself is Tight)
  2. **Tight**: `sbuf_kib > 201.6` (over 90% of 224 KiB)
  3. **Waits for data**: `transfer_us > 436.9` (transfer longer than compute)
  4. **Compute-bound**: otherwise
- Memory map of one partition: the two input blocks, the output block, and free or overflow space.
- Timeline with one bar for data transfer and one for compute.
- Grid of all 20 settings, coloured by verdict; clicking a cell selects it.
- Two settings side by side (runs in browser).
- Share link such as `?bm=1024&bn=2048` (bad values fall back to Balanced `1024 × 2048`).
- Presets: **Small blocks** (`128 × 512`), **Balanced** (`1024 × 2048`), **Too large** (`2048 × 4096`).
- "Run on AWS simulator" button with loading and failure states (falls back to recorded JSON results labelled with the date if Lambda fails).
- "How it works" page (`/how-it-works`) with formulas, assumptions, and limits.
- Always display `"Best-case estimate, not measured on Trainium"` beside the verdict.

### Conditional hints (show only when condition is true)

- `Does not fit`: `Lower a block size. This setting needs X KiB per partition; the limit is 224.`
- `Tight`: `Little room is left. This may fail to compile for hardware.`
- `Waits for data`: `Bigger blocks reload each input fewer times.`
- `B_M < 1024 || B_N < 1024`: `Transfers are under 2 KiB per partition, below AWS's advice. Real time would be longer.`

### Stretch (ONLY after P4 passes, separate prompt)

- "Explain" button sending computed numbers (no visitor free text) to Amazon Bedrock.
- Challenge mode: find the compute-bound setting using least memory with transfers >= 2 KiB (answer: `1024 × 1024`, `80 KiB`).

### Never build

- Code editor or anything that runs visitor-submitted code.
- Database, sign-in, or saved run pages.
- Multi-core, collectives, FP8, cost card, precision switch, or extra presets.
- Any claim that the kernel ran on or was compiled for real Trainium hardware.

## 2. Exact Formulas, Units & Chip Limits

Fixed problem: `M = 2048`, `K = 2048`, `N = 4096`, BF16 (2 bytes/element), 1 core.

### Formulas

- `bytes_moved = 2 * M * N * (K / B_M + K / B_N + 1)`
  - Display `data_moved_mib = bytes_moved / (1024 * 1024)` (binary MiB).
- `memory_per_partition_bytes = 2 * ((K / 128) * (B_M + B_N) + (B_M / 128) * B_N)`
  - Display `sbuf_kib = memory_per_partition_bytes / 1024` (binary KiB; limit `<= 224 KiB`).
- `transfer_us = (bytes_moved / 368e9) * 1e6` (NOTE: decimal `368 GB/s = 368 * 10^9 B/s`).
- `compute_us = 436.9` (from `34.36 GFLOP / 78.6 TFLOPS = 436.9 µs` for every setting).
- `time_us = null` ("Not valid" / `n/a`) when `Does not fit`, otherwise `max(transfer_us, 436.9)`.

### Trainium2 chip limits (checked 15 Dec 2026)

- On-chip memory (SBUF): 128 partitions × 224 KiB = 28 MiB
- Accumulator memory (PSUM): 2 MiB
- Tensor Engine: 2.4 GHz, 79 TFLOPS in BF16
- DMA bandwidth per core: 16 engines × 23 B/ns = 368 GB/s
- Transfer size per partition: At least 2 KiB, ideally 4 KiB

### All 20 settings (exact unit-test fixture for `src/lib/estimate.test.ts`)

| B_M | B_N | Data moved (MiB) | Transfer (µs) | Time (µs) | Memory (KiB) | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 128 | 512 | 336 | 957.4 | 957.4 | 21 | Waits for data |
| 128 | 1024 | 304 | 866.2 | 866.2 | 38 | Waits for data |
| 128 | 2048 | 288 | 820.6 | 820.6 | 72 | Waits for data |
| 128 | 4096 | 280 | 797.8 | 797.8 | 140 | Waits for data |
| 256 | 512 | 208 | 592.7 | 592.7 | 26 | Waits for data |
| 256 | 1024 | 176 | 501.5 | 501.5 | 44 | Waits for data |
| 256 | 2048 | 160 | 455.9 | 455.9 | 80 | Waits for data |
| 256 | 4096 | 152 | 433.1 | 436.9 | 152 | Compute-bound |
| 512 | 512 | 144 | 410.3 | 436.9 | 36 | Compute-bound |
| 512 | 1024 | 112 | 319.1 | 436.9 | 56 | Compute-bound |
| 512 | 2048 | 96 | 273.5 | 436.9 | 96 | Compute-bound |
| 512 | 4096 | 88 | 250.7 | 436.9 | 176 | Compute-bound |
| 1024 | 512 | 112 | 319.1 | 436.9 | 56 | Compute-bound |
| 1024 | 1024 | 80 | 228.0 | 436.9 | 80 | Compute-bound |
| 1024 | 2048 | 64 | 182.4 | 436.9 | 128 | Compute-bound |
| 1024 | 4096 | 56 | 159.6 | 436.9 | 224 | Tight |
| 2048 | 512 | 96 | 273.5 | 436.9 | 96 | Compute-bound |
| 2048 | 1024 | 64 | 182.4 | 436.9 | 128 | Compute-bound |
| 2048 | 2048 | 48 | 136.8 | 436.9 | 192 | Compute-bound |
| 2048 | 4096 | 40 | 114.0 | n/a | 320 | Does not fit |

## 3. Architecture, Security & Environment Rules

- **Stack:** Next.js + TypeScript on AWS Amplify (free tier, static pages where possible, no database). Estimates run client-side in `src/lib/estimate.ts`.
- **API route:** `POST /api/check` accepts ONLY `{ "bm": number, "bn": number }`, validates both against allowed lists (returns 400 otherwise), adds server-only shared secret header (no `NEXT_PUBLIC_` prefix; never commit secrets), calls AWS Lambda Function URL, caches all 20 results. Returns `bm`, `bn`, `simulator` (`passed`|`failed`), `matches_numpy`, `fits_on_chip`, `sbuf_kib`, `runtime_ms`, `checked_size`, `nki_version`, `source` (`live`|`recorded`). On Lambda failure, returns 502 and UI shows recorded JSON result with date.
- **Lambda simulator:** Container image (`--platform linux/amd64` on Apple Silicon Mac), Python 3.12, `x86_64`, `nki==0.8.0` (via `pip install nki --extra-index-url https://pip.repos.neuron.amazonaws.com`), `numpy`, `ml_dtypes`, start at 3008 MB / 45 s.
- **Required Lambda env vars:**
  - `NEURON_PLATFORM_TARGET_OVERRIDE=trn2` (required; otherwise assumes Trainium3)
  - `NEURON_LOGICAL_NC_CONFIG=1`
  - `NKI_PRECISE_FP=1`
- **Local Mac constraint (8 GB RAM):** Never run the Lambda Docker container and Amplify's local stack simultaneously.
- **Official docs first:** Never invent NKI, Amplify, or Agent Toolkit commands. Read official docs or the installed `aws-amplify` skill first.
- **Do not reuse from earlier research:**
  - Neuron SDK 2.34.0 ships NKI `0.8.0`, not `0.7.0`.
  - Never cite the unmeasured `$215k` savings figure.
  - Do not claim Amazon's research call names NKI software maturity as the main barrier.
  - Never build a Python AST/filter sandbox for visitor code.
  - Never compare before/after on different matrix sizes.
- **Unproven risks to verify during build:**
  - Full-size `nki.simulate` runtime in Lambda (may need smaller checked size or minimal SBUF-allocation kernel for Too Large).
  - Whether `2048 × 4096` passes `nki.simulate`.
  - `nki==0.8.0` running inside Lambda container.
  - Amplify region availability (`ap-south-1` preferred) and production URL publishing workflow.

## 4. Target Directory Layout

```text
tilefit/
  CLAUDE.md
  README.md
  amplify.jsonc
  src/app/page.tsx
  src/app/how-it-works/page.tsx
  src/app/api/check/route.ts
  src/components/               Controls, MemoryMap, Timeline, Grid, Compare
  src/lib/estimate.ts
  src/lib/estimate.test.ts
  lambda/                       Dockerfile, requirements.txt, template.yaml,
                                handler.py, kernel.py, test_kernel.py,
                                record_results.py
  docs/agent-toolkit-proof/
  THIRD_PARTY_NOTICES.md
```

## 5. Build Plan & Pass Checks

- **P0 (15–17 Dec):** Accounts, AWS CLI, skill install and proof, repo with `CLAUDE.md`, Rules tab -> **Pass check:** The `aws-amplify` skill shows in Claude Code and proof is saved.
- **P1 (18–21 Dec):** NKI in Docker, kernel, tests, timing -> **Pass check:** All 20 settings match NumPy, or a smaller checked size is noted.
- **P2 (22–28 Dec):** `estimate.ts` with tests, sliders, verdict, memory map, timeline, first deploy -> **Pass check:** The live link shows the exact 20-row table values.
- **P3 (29 Dec – 4 Jan):** Grid, comparison, share link, hints, Lambda, `/api/check` -> **Pass check:** "Run on AWS simulator" works on the live site.
- **P4 (5–11 Jan):** Error states, phone layout, README, cost check, classmate testing -> **Pass check:** Three people fix the slow setting without help.
- **P5 (12–14 Jan):** Demo video, article, submit -> **Pass check:** Every link opens in a private window.

If behind schedule, drop Bedrock and challenge mode first, then the comparison view. Keep the sliders, memory map, and simulator check.
