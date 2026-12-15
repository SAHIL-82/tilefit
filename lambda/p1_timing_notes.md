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
