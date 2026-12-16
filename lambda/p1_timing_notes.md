# P1 timing and verification notes

Run date: 2026-12-15. Command: `finch build --platform linux/amd64 -t tilefit-sim lambda/`, then `finch run --rm --platform linux/amd64 tilefit-sim` (runs `test_kernel.py`).

- Image: `public.ecr.aws/lambda/python:3.12`, `linux/amd64`, `nki==0.8.0+44686950052.g5b291982`, numpy 2.5.5, ml_dtypes 0.7.0. Env vars from CLAUDE.md set in the Dockerfile.
- Inputs: random normal BF16 `lhsT [2048, 2048]` and `rhs [2048, 4096]` (seed 0). Reference: float32 NumPy product of the same BF16 values. Tolerance `atol=1e-4, rtol=1e-2`.

## Results

- **Check 1:** all 20 settings PASS at the full checked size 2048 x 2048 x 4096.
- **Check 3:** `2048 x 4096` (Too large, 320 KiB per partition) PASSES `nki.simulate`. The guide says the simulator does not check SBUF or PSUM capacity, so no fallback kernel was needed. This is the "passes the simulator, does not fit the chip" demonstration.
- **Check 2 (timing):** the full-size run takes **36–41 s per setting** (fastest 35.8 s, slowest 40.9 s) inside the amd64 container on an Apple Silicon Mac, where it runs under emulation. Lambda runs x86_64 natively, so it should be faster, but this is unmeasured. Numpy reference alone took 16 s here (not part of the Lambda path if the reference is precomputed or cheaper).

## Implications for P3

- 45 s is too thin a margin against 36–41 s emulated. Plan to raise the Lambda timeout (for example 120 s) and measure on real Lambda before choosing; memory 3008 MB or more.
- The Lambda handler must not recompute the full 16 s NumPy reference on top of the simulator run without measuring. Options if too slow: smaller K (kernel SBUF footprint scales with K, so the allocation for 2048 x 4096 changes), or recorded results as fallback (already in the plan).
- The smaller-size fallback was not needed for correctness and was not tested at full 20 settings. A 1024 x 512 x 1024 smoke run passed for the 8 settings that fit that size (1.1–1.7 s each).

## Raw output

```text
numpy reference 2048x2048x4096: 16.16s
B_M  B_N  checked_size   runtime_s  result
128  512  2048x2048x4096      40.92  PASS
128  1024 2048x2048x4096      39.79  PASS
128  2048 2048x2048x4096      40.44  PASS
128  4096 2048x2048x4096      38.79  PASS
256  512  2048x2048x4096      39.95  PASS
256  1024 2048x2048x4096      38.51  PASS
256  2048 2048x2048x4096      37.58  PASS
256  4096 2048x2048x4096      36.68  PASS
512  512  2048x2048x4096      38.30  PASS
512  1024 2048x2048x4096      37.30  PASS
512  2048 2048x2048x4096      38.07  PASS
512  4096 2048x2048x4096      36.81  PASS
1024 512  2048x2048x4096      37.39  PASS
1024 1024 2048x2048x4096      36.64  PASS
1024 2048 2048x2048x4096      35.96  PASS
1024 4096 2048x2048x4096      35.77  PASS
2048 512  2048x2048x4096      36.77  PASS
2048 1024 2048x2048x4096      36.11  PASS
2048 2048 2048x2048x4096      36.23  PASS
2048 4096 2048x2048x4096      37.83  PASS

[exited with code 0]
```

## P4: NumPy reference precomputed at image build

Run date: 2026-12-16. The Dockerfile now builds the fixed inputs and the float32
reference once (`kernel.write_reference`, 18.6 s during the build) and
`handler.py` loads them read-only at cold start.

Method, the same before and after: a fresh container with a read-only filesystem
and writable `/tmp`, called through a local HTTP-to-Lambda-emulator bridge with
setting `2048 x 4096`. "Cold" is the first call to the container, "warm" the
second. Time is the whole HTTP request.

| | Cold call | Warm call | `runtime_ms` (cold / warm) |
| --- | --- | --- | --- |
| Before (reference computed on first request) | 51.1 s | 34.0 s | 33.0 / 33.8 s |
| After (reference loaded from the image) | 36.7 s | 35.8 s | 35.3 / 35.6 s |

- Cold calls are **14.4 s faster**. Nearly all that remains is `nki.simulate`
  itself; the warm difference is run-to-run variation in the simulator.
- An earlier P3 cold call through the whole web app (browser, `/api/check`,
  bridge) took 54.0 s before this change. That full path was not re-timed.
- Margin for a cold call is now about 18 s under the 55 s limit in `/api/check`
  and 23 s under Amplify's 60 s cutoff.
- Loading the arrays takes about 0.5 s. They add 56 MiB (uncompressed) to the image.
- Checked: saved inputs are bit-identical to a fresh seed-0 build, the reference
  matches a fresh product within `atol=1e-4, rtol=1e-2`, and a non-root user can
  read the files. The 13 handler cases (200, 400, 403) pass.

**Not measured:** real Lambda. These runs are x86_64 emulated on Apple Silicon,
so native Lambda is expected to be faster, but it also has a container-image cold
start that the local emulator does not show. Time a cold call first after
`sam deploy`.
