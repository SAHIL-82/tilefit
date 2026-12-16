// Best-case estimate for one fixed matmul on one Trainium2 core.
// Formulas, units and chip limits are copied from CLAUDE.md section 2.

export const M = 2048;
export const K = 2048;
export const N = 4096;
const BYTES_PER_ELEMENT = 2; // BF16

export const BM_STOPS = [128, 256, 512, 1024, 2048] as const;
export const BN_STOPS = [512, 1024, 2048, 4096] as const;

export type BlockM = (typeof BM_STOPS)[number];
export type BlockN = (typeof BN_STOPS)[number];

/** On-chip memory (SBUF) per partition, in binary KiB. */
export const SBUF_LIMIT_KIB = 224;
/** 90% of the limit. */
const TIGHT_KIB = 201.6;
/** 34.36 GFLOP / 78.6 TFLOPS. The same for every block size. */
export const COMPUTE_US = 436.9;
/** DMA bandwidth per core: decimal 368 GB/s. */
const DMA_BYTES_PER_SECOND = 368e9;

export const PRESETS = [
  { name: "Small blocks", bm: 128, bn: 512 },
  { name: "Balanced", bm: 1024, bn: 2048 },
  { name: "Too large", bm: 2048, bn: 4096 },
] as const satisfies readonly { name: string; bm: BlockM; bn: BlockN }[];

export const DEFAULT_SETTING: { bm: BlockM; bn: BlockN } = {
  bm: 1024,
  bn: 2048,
};

export type Verdict =
  | "Does not fit"
  | "Tight"
  | "Waits for data"
  | "Compute-bound";

/** One decimal, as in the CLAUDE.md table. The UI and the tests share this. */
export function formatUs(us: number): string {
  return us.toFixed(1);
}

export interface Estimate {
  bytesMoved: number;
  dataMovedMiB: number;
  lhsKiB: number;
  rhsKiB: number;
  outKiB: number;
  sbufKiB: number;
  sbufPct: number;
  transferUs: number;
  computeUs: number;
  /** null when the setting does not fit: there is no valid time. */
  timeUs: number | null;
  verdict: Verdict;
}

/** The order of these tests matters. The limit itself (224 KiB) is Tight. */
function judge(sbufKiB: number, transferUs: number): Verdict {
  if (sbufKiB > SBUF_LIMIT_KIB) return "Does not fit";
  if (sbufKiB > TIGHT_KIB) return "Tight";
  if (transferUs > COMPUTE_US) return "Waits for data";
  return "Compute-bound";
}

export function estimate(bm: BlockM, bn: BlockN): Estimate {
  const bytesMoved = BYTES_PER_ELEMENT * M * N * (K / bm + K / bn + 1);

  const lhsKiB = (BYTES_PER_ELEMENT * (K / 128) * bm) / 1024;
  const rhsKiB = (BYTES_PER_ELEMENT * (K / 128) * bn) / 1024;
  const outKiB = (BYTES_PER_ELEMENT * (bm / 128) * bn) / 1024;
  const sbufKiB = lhsKiB + rhsKiB + outKiB;

  const transferUs = (bytesMoved / DMA_BYTES_PER_SECOND) * 1e6;
  const verdict = judge(sbufKiB, transferUs);

  return {
    bytesMoved,
    dataMovedMiB: bytesMoved / (1024 * 1024),
    lhsKiB,
    rhsKiB,
    outKiB,
    sbufKiB,
    sbufPct: (sbufKiB / SBUF_LIMIT_KIB) * 100,
    transferUs,
    computeUs: COMPUTE_US,
    timeUs:
      verdict === "Does not fit" ? null : Math.max(transferUs, COMPUTE_US),
    verdict,
  };
}
