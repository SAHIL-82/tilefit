# TileFit

**A Trainium kernel can pass AWS's free CPU simulator and still not fit on the chip, or spend most of its time waiting for data.**

TileFit is a small web lab for the AWS Amplify Your Ideas hackathon (`#workplace-efficiency`). You change the block size of one fixed matrix multiply and immediately see whether it fits in on-chip memory and how long it takes.

> Every number is a **best-case estimate, not measured on Trainium**. Nothing here was compiled for or run on Trainium hardware.

| | |
| --- | --- |
| **Live URL** | **TBD** (fill in after the Cloud Sprint) |
| **Measured AWS running cost** | **TBD** (fill in after the Cloud Sprint) |
| **Status** | Built and tested locally. Not yet deployed. |

## The simulator gap

`nki.simulate` runs a Neuron Kernel Interface (NKI) kernel on an ordinary CPU, so you can check its output without Trainium hardware. AWS's [NKI CPU Simulator guide](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/nki_simulator.html) says it does not validate against SBUF/PSUM capacity limits.

So a kernel can return the right answer in the simulator while needing more on-chip memory than the chip has. In TileFit, the `2048 × 4096` block passes the simulator and matches NumPy, yet needs **320 KiB** per partition where the chip has **224 KiB**.

The other trap is slower to spot. A block that is too small reloads the same inputs again and again. `128 × 512` moves 336 MiB, and the estimated transfer (957.4 µs) is more than twice the compute time (436.9 µs).

## Why workplace efficiency

Picking a block size is a routine step when writing a Trainium kernel. TileFit answers "does it fit?" and "will it wait for data?" in a browser, at the moment of choosing, and shows the arithmetic behind each answer. It teaches the trade-off for one fixed problem. It is not a general profiler.

## What you can do

- Move two sliders (`B_M`, `B_N`) or pick a preset: Small blocks, Balanced, Too large.
- Read one verdict, a memory map of one partition, and a transfer-versus-compute timeline.
- See all 20 settings in a colour-coded grid, or compare two side by side.
- Share a setting with a link such as `?bm=1024&bn=2048`.
- Press **Run on AWS simulator** to check the kernel with `nki.simulate`.

## Architecture

```text
Browser
  |  Estimates are computed in the browser (src/lib/estimate.ts).
  |
  |  "Run on AWS simulator": POST /api/check {"bm": 1024, "bn": 2048}
  v
Next.js route /api/check                      (AWS Amplify)
  |  Validates bm and bn, caches live results, adds the x-runner-secret header.
  v
AWS Lambda Function URL                       (container, x86_64, 3008 MB, 120 s)
     nki.simulate on CPU, compared with a NumPy reference built into the image.

If the Lambda cannot answer, /api/check returns 502 and the browser shows the
recorded result for that setting, labelled with its date.
```

There is no database, no sign-in, and no way to submit code. The Lambda runs one fixed kernel with two allowed-list integers.

## Formulas

Fixed problem: `M = 2048`, `K = 2048`, `N = 4096`, BF16 (2 bytes per element), one Trainium2 core.

```text
bytes_moved = 2 * M * N * (K / B_M + K / B_N + 1)

memory_per_partition_bytes = 2 * ((K / 128) * (B_M + B_N) + (B_M / 128) * B_N)

transfer_us = bytes_moved / 368e9 * 1e6        (368 GB/s, decimal)
compute_us  = 436.9                            (34.36 GFLOP / 78.6 TFLOPS)
time_us     = max(transfer_us, compute_us)     (none if the block does not fit)
```

Data moved is shown in MiB and memory in KiB, both binary.

The verdict is the first test that matches:

1. **Does not fit:** memory is over 224 KiB.
2. **Tight:** memory is over 201.6 KiB (90% of the limit).
3. **Waits for data:** transfer is longer than 436.9 µs.
4. **Compute-bound:** otherwise.

[`src/lib/estimate.test.ts`](src/lib/estimate.test.ts) checks all 20 settings against a fixed table.

## Trainium2 chip limits

Checked 15 December 2026.

| Limit | Value |
| --- | --- |
| On-chip memory (SBUF) | 128 partitions × 224 KiB = 28 MiB |
| Accumulator memory (PSUM) | 2 MiB |
| Tensor Engine | 2.4 GHz, 79 TFLOPS in BF16 |
| DMA bandwidth per core | 16 engines × 23 B/ns = 368 GB/s (theoretical peak) |
| Transfer size per partition | At least 2 KiB, ideally 4 KiB |

Sources: SBUF and PSUM sizes are in the [Trainium2 Architecture Guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium2_arch.html). The DMA figure is in the table in [Introduction to DMA with NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/get-started/about/nki-dma-overview.html). The same page also quotes 27.2 GB/s per engine, which does not agree with its own table; TileFit uses the table.

## What TileFit does not model

- **Real hardware.** Nothing was compiled for, run on or measured on Trainium.
- **The compiler.** Spills, extra buffers and memory bank conflicts are ignored.
- **Imperfect data movement.** It assumes full DMA bandwidth, no latency, and complete overlap of transfers and compute.
- **Small transfers.** Blocks under 1024 move less than 2 KiB per partition, so real time would be longer.
- **Anything else:** accumulator memory limits, more than one core, other data types, other problem sizes.

## The simulator check

- A **pass** means the kernel ran in `nki.simulate` and its output matched a float32 NumPy product (`atol=1e-4`, `rtol=1e-2`). It says nothing about fit.
- **On-chip fit** comes from TileFit's memory formula, not from the simulator.
- **Live** results come from the Lambda. **Recorded** results ([`src/data/recorded-results.json`](src/data/recorded-results.json)) were produced by the same code in a local x86_64 container and are labelled with their date.
- A cold call took 36.7 s under x86_64 emulation on an Apple Silicon Mac. **Real Lambda latency is not yet measured.** Amplify ends a server request at 60 s, and `/api/check` gives up at 55 s. See [`lambda/p1_timing_notes.md`](lambda/p1_timing_notes.md).

## Run it locally

Needs Node.js 22.18 or later.

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # 20-setting table and formula checks
npm run lint
npm run build
```

Without a Lambda configured, **Run on AWS simulator** shows the recorded result.

## Build and test the simulator container

Needs Finch or Docker. The commands below were tested with Finch; Docker should accept the same arguments but has not been tested here. The first build downloads the base image and packages.

```bash
finch build --platform linux/amd64 -t tilefit-sim lambda/

# All 20 settings against NumPy (about 15 minutes under emulation)
finch run --rm --platform linux/amd64 --entrypoint python tilefit-sim test_kernel.py

# A quick run at a smaller size
finch run --rm --platform linux/amd64 --entrypoint python tilefit-sim \
  test_kernel.py --size 1024 512 1024

# Re-record the fallback results
finch run --rm --platform linux/amd64 --entrypoint python \
  -v "$PWD/src/data:/out" tilefit-sim \
  record_results.py --out /out/recorded-results.json
```

To call the handler through the Lambda runtime emulator in the base image:

```bash
finch run -d --name tilefit-rie --platform linux/amd64 -p 9000:8080 \
  -e RUNNER_SHARED_SECRET=local-test tilefit-sim

curl -X POST http://localhost:9000/2015-03-31/functions/function/invocations \
  -d '{"headers":{"x-runner-secret":"local-test"},"body":"{\"bm\":2048,\"bn\":4096}"}'

finch rm -f tilefit-rie
```

On an 8 GB machine, do not run this container and Amplify's local stack at the same time.

## Deploy to AWS

> These steps have **not been run yet**. The template passes `sam validate --lint` and `sam build` succeeds locally; the `deploy` and `var set` commands were checked only against their CLI help.

Needs AWS CLI v2 (latest), AWS SAM CLI, Finch or Docker, and signed-in AWS credentials (`aws login`). `ap-south-1` is preferred; if Amplify is not offered there, choose another region.

```bash
export AWS_REGION=ap-south-1
export RUNNER_SHARED_SECRET="$(openssl rand -hex 32)"   # never commit this
```

**1. The simulator (AWS Lambda)**

```bash
sam validate --template lambda/template.yaml --lint
sam build --template lambda/template.yaml
sam deploy --stack-name tilefit-sim --region "$AWS_REGION" \
  --resolve-s3 --resolve-image-repos --capabilities CAPABILITY_IAM \
  --parameter-overrides RunnerSharedSecret="$RUNNER_SHARED_SECRET"
```

Copy the `SimulatorUrl` output.

**2. The web app (AWS Amplify)**

```bash
aws amplifygen3 create        # creates the app named in amplify.jsonc

aws amplifygen3 var set NKI_RUNNER_URL "<SimulatorUrl>" -e preview -e production
printf %s "$RUNNER_SHARED_SECRET" |
  aws amplifygen3 var set RUNNER_SHARED_SECRET --secret -e preview -e production

aws amplifygen3 deploy                  # preview: check it first
aws amplifygen3 deploy -e production
```

Neither variable has a `NEXT_PUBLIC_` prefix, so neither reaches the browser. Variables take effect on the next deployment.

**3. After deploying**

- Time a cold **Run on AWS simulator** call. It must finish within 55 s to show as live.
- The Function URL is public; calls without the secret get `403`. `/api/check` itself is open, and failed or timed-out runs are not cached, so repeated clicks can start repeated Lambda runs. Watch the cost.
- Fill in the two **TBD** rows at the top of this file.

## Project layout

```text
src/app/            page, /how-it-works, /api/check
src/components/     Controls, Hints, MemoryMap, Timeline, SimulatorCheck, Grid, Compare
src/lib/            estimate.ts and its tests
src/data/           recorded simulator results
lambda/             Dockerfile, handler, kernel, SAM template, tests
docs/agent-toolkit-proof/   how the Agent Toolkit skill was set up and used
amplify.jsonc       Amplify build settings
```

## How it was built

TileFit was built with **Claude Code** using the official **`aws-amplify` Agent Toolkit skill**. The evidence and a timestamped log are in [`docs/agent-toolkit-proof/`](docs/agent-toolkit-proof/BUILD_LOG.md). The scope and formulas are in [`CLAUDE.md`](CLAUDE.md).

## Credits and licences

The kernel follows AWS's [NKI matrix multiplication tutorial](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/tutorials/matrix_multiplication.html). See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
