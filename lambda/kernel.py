"""Blocked BF16 matmul for TileFit (M x K x N = 2048 x 2048 x 4096).

APIs follow the official NKI matrix multiplication tutorial
(nki_matmul_block_free_dimension_ / nki_matmul_hoist_load_), adapted so the
SBUF footprint per partition matches the formula in CLAUDE.md:

  2 * ((K/128) * (B_M + B_N) + (B_M/128) * B_N) bytes
   = lhsT block (K/128 strips of [128, B_M])
   + rhs block  (K/128 strips of [128, B_N])
   + output block (B_M/128 tiles of [128, B_N], BF16)

nki.simulate does not check SBUF/PSUM capacity, so a block that cannot fit on
a real chip still runs. TileFit's estimate.ts is what reports fit.
"""
from pathlib import Path

import ml_dtypes
import nki
import nki.isa as nisa
import nki.language as nl
import numpy as np

# The one problem TileFit checks, and the seed for its inputs.
M, K, N = 2048, 2048, 4096
SEED = 0

TILE_M = 128  # nl.tile_size.gemm_stationary_fmax
TILE_K = 128  # nl.tile_size.pmax
TILE_N = 512  # nl.tile_size.gemm_moving_fmax


@nki.jit
def blocked_matmul(lhsT, rhs, B_M=1024, B_N=2048):
    """lhsT [K, M] and rhs [K, N] (BF16, K on partitions) -> result [M, N]."""
    K, M = lhsT.shape
    K_, N = rhs.shape
    assert K == K_, "lhsT and rhs must share the contraction dimension"
    assert K % TILE_K == 0 and B_M % TILE_M == 0 and B_N % TILE_N == 0
    assert M % B_M == 0 and N % B_N == 0

    result = nl.ndarray((M, N), dtype=lhsT.dtype, buffer=nl.shared_hbm)

    for m in nl.affine_range(M // B_M):
        for n in nl.affine_range(N // B_N):
            # Input strips for this output block.
            lhsT_strips = []
            rhs_strips = []
            for k in nl.affine_range(K // TILE_K):
                lt = nl.ndarray((TILE_K, B_M), dtype=lhsT.dtype, buffer=nl.sbuf)
                nisa.dma_copy(dst=lt,
                              src=lhsT[k * TILE_K:(k + 1) * TILE_K,
                                       m * B_M:(m + 1) * B_M])
                lhsT_strips.append(lt)
                rt = nl.ndarray((TILE_K, B_N), dtype=rhs.dtype, buffer=nl.sbuf)
                nisa.dma_copy(dst=rt,
                              src=rhs[k * TILE_K:(k + 1) * TILE_K,
                                      n * B_N:(n + 1) * B_N])
                rhs_strips.append(rt)

            # Output block in SBUF: B_M/128 tiles of [128, B_N], BF16.
            out_rows = []
            for bm in nl.affine_range(B_M // TILE_M):
                out_rows.append(nl.ndarray((TILE_M, B_N), dtype=result.dtype,
                                           buffer=nl.sbuf))

            for bm in nl.affine_range(B_M // TILE_M):
                for bn in nl.affine_range(B_N // TILE_N):
                    acc = nl.ndarray((TILE_M, TILE_N), dtype=nl.float32,
                                     buffer=nl.psum)
                    for k in nl.affine_range(K // TILE_K):
                        nisa.nc_matmul(
                            dst=acc,
                            stationary=lhsT_strips[k][:, bm * TILE_M:(bm + 1) * TILE_M],
                            moving=rhs_strips[k][:, bn * TILE_N:(bn + 1) * TILE_N])
                    nisa.tensor_copy(
                        dst=out_rows[bm][:, bn * TILE_N:(bn + 1) * TILE_N],
                        src=acc)

            # Output block -> HBM.
            for bm in nl.affine_range(B_M // TILE_M):
                r0 = m * B_M + bm * TILE_M
                nisa.dma_copy(dst=result[r0:r0 + TILE_M, n * B_N:(n + 1) * B_N],
                              src=out_rows[bm])
    return result


def write_reference(directory=Path(__file__).parent):
    """Save the fixed inputs and their float32 NumPy product.

    The Dockerfile runs this once, so no request has to repeat the product.
    """
    rng = np.random.default_rng(SEED)
    lhsT = rng.standard_normal((K, M)).astype(ml_dtypes.bfloat16)
    rhs = rng.standard_normal((K, N)).astype(ml_dtypes.bfloat16)
    # .npy cannot store bfloat16, so the inputs are saved as their raw bits.
    np.save(directory / "lhsT.npy", lhsT.view(np.uint16))
    np.save(directory / "rhs.npy", rhs.view(np.uint16))
    np.save(directory / "expected.npy",
            lhsT.astype(np.float32).T @ rhs.astype(np.float32))


def load_reference(directory=Path(__file__).parent):
    """Return (lhsT, rhs, expected) as written above, marked read-only."""
    arrays = (
        np.load(directory / "lhsT.npy").view(ml_dtypes.bfloat16),
        np.load(directory / "rhs.npy").view(ml_dtypes.bfloat16),
        np.load(directory / "expected.npy"),
    )
    for array in arrays:
        array.setflags(write=False)
    return arrays
