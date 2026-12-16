"use client";

import { useState } from "react";

import { VERDICT_STYLE } from "@/components/Grid";
import {
  BM_STOPS,
  BN_STOPS,
  PRESETS,
  SBUF_LIMIT_KIB,
  estimate,
  formatUs,
  type BlockM,
  type BlockN,
  type Estimate,
} from "@/lib/estimate";

type Setting = { bm: BlockM; bn: BlockN };

const [SMALL, BALANCED] = PRESETS;

function Select<T extends number>({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 font-mono text-sm">
      {name}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) as T)}
        className="min-h-11 w-24 rounded border border-line bg-page px-2"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function Side({
  name,
  setting,
  current,
  onChange,
}: {
  name: "A" | "B";
  setting: Setting;
  current: Setting;
  onChange: (setting: Setting) => void;
}) {
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">Side {name}</h3>
      <Select
        label={`Side ${name} B_M`}
        name="B_M"
        options={BM_STOPS}
        value={setting.bm}
        onChange={(bm) => onChange({ ...setting, bm })}
      />
      <Select
        label={`Side ${name} B_N`}
        name="B_N"
        options={BN_STOPS}
        value={setting.bn}
        onChange={(bn) => onChange({ ...setting, bn })}
      />
      <button
        type="button"
        onClick={() => onChange(current)}
        className="min-h-11 w-full cursor-pointer rounded-md border border-line px-2 py-1.5 text-xs font-semibold hover:border-muted"
      >
        Load slider setting into {name}
      </button>
    </div>
  );
}

function speedup(a: Estimate, b: Estimate): string {
  if (a.timeUs === null || b.timeUs === null) {
    return "No speedup ratio: a setting that does not fit has no valid time.";
  }
  if (a.timeUs === b.timeUs) {
    return `Both take an estimated ${formatUs(a.timeUs)} µs.`;
  }
  const [faster, slower] = a.timeUs < b.timeUs ? ["A", "B"] : ["B", "A"];
  const ratio = Math.max(a.timeUs, b.timeUs) / Math.min(a.timeUs, b.timeUs);
  return `${faster} is an estimated ${ratio.toFixed(2)}× faster than ${slower}.`;
}

export function Compare({ current }: { current: Setting }) {
  const [a, setA] = useState<Setting>({ bm: SMALL.bm, bn: SMALL.bn });
  const [b, setB] = useState<Setting>({ bm: BALANCED.bm, bn: BALANCED.bn });
  const results = [estimate(a.bm, a.bn), estimate(b.bm, b.bn)];

  const rows: { label: string; show: (r: Estimate) => React.ReactNode }[] = [
    {
      label: "Verdict",
      show: (r) => (
        <span
          className={`inline-block rounded px-1 py-0.5 font-sans text-xs font-bold whitespace-nowrap sm:px-1.5 sm:text-sm ${VERDICT_STYLE[r.verdict].badge}`}
        >
          <span aria-hidden>{VERDICT_STYLE[r.verdict].icon} </span>
          {r.verdict}
        </span>
      ),
    },
    { label: "Data moved", show: (r) => `${r.dataMovedMiB} MiB` },
    {
      label: "Estimated time",
      show: (r) =>
        r.timeUs === null ? "Not valid" : `${formatUs(r.timeUs)} µs`,
    },
    {
      label: "On-chip memory",
      show: (r) => (
        <>
          {r.sbufKiB} KiB
          <span className="block text-xs font-normal text-muted">
            {Math.round(r.sbufPct)}% of {SBUF_LIMIT_KIB}
          </span>
        </>
      ),
    },
  ];

  return (
    <section className="rounded-lg border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-base font-semibold">Compare two settings</h2>
      <p className="mt-1 text-sm text-muted">
        Best-case estimates, not measured on Trainium.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-4">
        <Side name="A" setting={a} current={current} onChange={setA} />
        <Side name="B" setting={b} current={current} onChange={setB} />
      </div>

      <table className="mt-4 w-full table-fixed text-left">
        {/* A fixed table ignores cell widths under a hidden head, so set them here. */}
        <colgroup>
          <col className="w-[22%] sm:w-1/4" />
          <col />
          <col />
        </colgroup>
        <thead className="sr-only">
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Side A</th>
            <th scope="col">Side B</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-line align-top">
              <th
                scope="row"
                className="py-2 pr-1 text-xs font-normal text-muted sm:text-sm"
              >
                {row.label}
              </th>
              {results.map((result, side) => (
                <td key={side} className="py-2 pr-1 font-mono text-sm font-semibold sm:text-base">
                  {row.show(result)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-2 border-t border-line pt-3 font-semibold">
        {speedup(results[0], results[1])}
      </p>
    </section>
  );
}
