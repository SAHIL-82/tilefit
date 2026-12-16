"use client";

import { useState } from "react";

import { Controls } from "@/components/Controls";
import { MemoryMap } from "@/components/MemoryMap";
import { Timeline } from "@/components/Timeline";
import {
  DEFAULT_SETTING,
  SBUF_LIMIT_KIB,
  estimate,
  formatUs,
  type Verdict,
} from "@/lib/estimate";

/** Status colour plus an icon, so colour is never the only signal. */
const VERDICT_STYLE: Record<
  Verdict,
  { icon: string; badge: string; border: string }
> = {
  "Does not fit": {
    icon: "✕",
    badge: "bg-critical text-white",
    border: "border-critical",
  },
  Tight: { icon: "!", badge: "bg-serious text-page", border: "border-serious" },
  "Waits for data": {
    icon: "⧗",
    badge: "bg-warning text-page",
    border: "border-warning",
  },
  "Compute-bound": {
    icon: "✓",
    badge: "bg-good text-page",
    border: "border-good",
  },
};

function Metric({
  label,
  value,
  unit,
  note,
}: {
  label: string;
  value: string;
  unit?: string;
  note: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        <p className="mt-1 font-mono text-3xl font-semibold">
          {value}
          {unit && <span className="ml-1.5 text-lg text-muted">{unit}</span>}
        </p>
        <p className="mt-1 text-sm text-muted">{note}</p>
      </dd>
    </div>
  );
}

export default function Home() {
  const [setting, setSetting] = useState(DEFAULT_SETTING);
  const result = estimate(setting.bm, setting.bn);
  const style = VERDICT_STYLE[result.verdict];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8 sm:py-12">
      <header>
        <h1 className="font-mono text-3xl font-bold tracking-tight">TileFit</h1>
        <p className="mt-2 text-lg">
          A Trainium kernel can pass AWS&apos;s free simulator and still not fit
          on the chip, or spend most of its time waiting for data.
        </p>
        <p className="mt-2 text-sm text-muted">
          One fixed matrix multiply, <span className="font-mono">2048 × 2048 × 4096</span>{" "}
          in BF16 on one Trainium2 core. Change the block size.
        </p>
      </header>

      <Controls
        bm={setting.bm}
        bn={setting.bn}
        onChange={(bm, bn) => setSetting({ bm, bn })}
      />

      <section
        aria-label="Result"
        className={`rounded-lg border-2 bg-panel p-4 sm:p-5 ${style.border}`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p
            role="status"
            className={`rounded-md px-3 py-1.5 text-xl font-bold ${style.badge}`}
          >
            <span aria-hidden className="mr-2">
              {style.icon}
            </span>
            {result.verdict}
          </p>
          <p className="text-sm">Best-case estimate, not measured on Trainium</p>
        </div>
      </section>

      <dl className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Data moved"
          value={String(result.dataMovedMiB)}
          unit="MiB"
          note="between HBM and the chip"
        />
        {result.timeUs === null ? (
          <Metric
            label="Estimated time"
            value="Not valid"
            note="it does not fit"
          />
        ) : (
          <Metric
            label="Estimated time"
            value={formatUs(result.timeUs)}
            unit="µs"
            note="longer of transfer and compute"
          />
        )}
        <Metric
          label="On-chip memory"
          value={String(result.sbufKiB)}
          unit="KiB"
          note={`${Math.round(result.sbufPct)}% of ${SBUF_LIMIT_KIB} KiB`}
        />
      </dl>

      <MemoryMap result={result} />
      <Timeline result={result} />
    </main>
  );
}
