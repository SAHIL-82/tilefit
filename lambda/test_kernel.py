"""P1 checks: run all 20 (B_M, B_N) settings through nki.simulate and compare
with a float32 NumPy product of the same BF16 inputs.

Usage: python test_kernel.py [--size M K N]   (default 2048 2048 4096)
Exit code is non-zero if any setting fails.
"""
import sys
import time

import ml_dtypes
import nki
import numpy as np

from kernel import blocked_matmul

BMS = [128, 256, 512, 1024, 2048]
BNS = [512, 1024, 2048, 4096]
ATOL, RTOL = 1e-4, 1e-2


def run(M, K, N):
    rng = np.random.default_rng(0)
    lhsT = rng.standard_normal((K, M)).astype(ml_dtypes.bfloat16)
    rhs = rng.standard_normal((K, N)).astype(ml_dtypes.bfloat16)
    t = time.perf_counter()
    expected = lhsT.astype(np.float32).T @ rhs.astype(np.float32)
    print(f"numpy reference {M}x{K}x{N}: {time.perf_counter() - t:.2f}s", flush=True)

    failures = 0
    print("B_M  B_N  checked_size   runtime_s  result")
    for bm in BMS:
        for bn in BNS:
            if bm > M or bn > N:
                continue
            t = time.perf_counter()
            try:
                out = nki.simulate(blocked_matmul)(lhsT, rhs, B_M=bm, B_N=bn)
                dt = time.perf_counter() - t
                got = np.asarray(out).astype(np.float32)
                ok = got.shape == expected.shape and np.allclose(
                    got, expected, atol=ATOL, rtol=RTOL)
                status = "PASS" if ok else "FAIL (mismatch)"
            except Exception as e:  # report and continue
                dt = time.perf_counter() - t
                ok, status = False, f"FAIL ({type(e).__name__}: {e})"
            failures += not ok
            print(f"{bm:<4} {bn:<4} {M}x{K}x{N}  {dt:9.2f}  {status}", flush=True)
    return failures


if __name__ == "__main__":
    args = sys.argv[1:]
    M, K, N = (int(x) for x in args[1:4]) if args[:1] == ["--size"] else (2048, 2048, 4096)
    sys.exit(1 if run(M, K, N) else 0)
