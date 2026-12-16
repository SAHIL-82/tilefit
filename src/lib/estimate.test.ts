import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BM_STOPS,
  BN_STOPS,
  DEFAULT_SETTING,
  PRESETS,
  estimate,
  formatUs,
  type BlockM,
  type BlockN,
  type Verdict,
} from "./estimate.ts";

// "All 20 settings" from CLAUDE.md, verbatim.
// [B_M, B_N, data MiB, transfer µs, time µs (null = n/a), memory KiB, verdict]
type Row = [
  BlockM,
  BlockN,
  number,
  number,
  number | null,
  number,
  Verdict,
];

// prettier-ignore
const ROWS: Row[] = [
  [128,  512,  336, 957.4, 957.4, 21,  "Waits for data"],
  [128,  1024, 304, 866.2, 866.2, 38,  "Waits for data"],
  [128,  2048, 288, 820.6, 820.6, 72,  "Waits for data"],
  [128,  4096, 280, 797.8, 797.8, 140, "Waits for data"],
  [256,  512,  208, 592.7, 592.7, 26,  "Waits for data"],
  [256,  1024, 176, 501.5, 501.5, 44,  "Waits for data"],
  [256,  2048, 160, 455.9, 455.9, 80,  "Waits for data"],
  [256,  4096, 152, 433.1, 436.9, 152, "Compute-bound"],
  [512,  512,  144, 410.3, 436.9, 36,  "Compute-bound"],
  [512,  1024, 112, 319.1, 436.9, 56,  "Compute-bound"],
  [512,  2048, 96,  273.5, 436.9, 96,  "Compute-bound"],
  [512,  4096, 88,  250.7, 436.9, 176, "Compute-bound"],
  [1024, 512,  112, 319.1, 436.9, 56,  "Compute-bound"],
  [1024, 1024, 80,  228.0, 436.9, 80,  "Compute-bound"],
  [1024, 2048, 64,  182.4, 436.9, 128, "Compute-bound"],
  [1024, 4096, 56,  159.6, 436.9, 224, "Tight"],
  [2048, 512,  96,  273.5, 436.9, 96,  "Compute-bound"],
  [2048, 1024, 64,  182.4, 436.9, 128, "Compute-bound"],
  [2048, 2048, 48,  136.8, 436.9, 192, "Compute-bound"],
  [2048, 4096, 40,  114.0, null,  320, "Does not fit"],
];

test("the fixture covers every slider combination exactly once", () => {
  const expected = BM_STOPS.flatMap((bm) => BN_STOPS.map((bn) => `${bm}x${bn}`));
  assert.deepEqual(
    ROWS.map(([bm, bn]) => `${bm}x${bn}`),
    expected,
  );
});

for (const [bm, bn, mib, transfer, time, kib, verdict] of ROWS) {
  test(`${bm} x ${bn}: ${verdict}`, () => {
    const result = estimate(bm, bn);
    assert.equal(result.dataMovedMiB, mib);
    assert.equal(formatUs(result.transferUs), transfer.toFixed(1));
    assert.equal(
      result.timeUs === null ? null : formatUs(result.timeUs),
      time === null ? null : time.toFixed(1),
    );
    assert.equal(result.sbufKiB, kib);
    assert.equal(result.verdict, verdict);
  });
}

test("the three memory blocks add up to the CLAUDE.md formula", () => {
  for (const [bm, bn] of ROWS) {
    const { lhsKiB, rhsKiB, outKiB, sbufKiB } = estimate(bm, bn);
    const bytes = 2 * ((2048 / 128) * (bm + bn) + (bm / 128) * bn);
    assert.equal(lhsKiB + rhsKiB + outKiB, sbufKiB);
    assert.equal(sbufKiB, bytes / 1024);
  }
});

test("presets and default match CLAUDE.md", () => {
  assert.deepEqual(
    PRESETS.map((p) => [p.name, p.bm, p.bn]),
    [
      ["Small blocks", 128, 512],
      ["Balanced", 1024, 2048],
      ["Too large", 2048, 4096],
    ],
  );
  assert.deepEqual(DEFAULT_SETTING, { bm: 1024, bn: 2048 });
});
