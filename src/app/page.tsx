"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { Compare } from "@/components/Compare";
import { Controls } from "@/components/Controls";
import { Grid, VERDICT_STYLE } from "@/components/Grid";
import { Hints } from "@/components/Hints";
import { MemoryMap } from "@/components/MemoryMap";
import { SimulatorCheck } from "@/components/SimulatorCheck";
import { Timeline } from "@/components/Timeline";
import {
  BM_STOPS,
  BN_STOPS,
  DEFAULT_SETTING,
  SBUF_LIMIT_KIB,
  estimate,
  formatUs,
  type BlockM,
  type BlockN,
} from "@/lib/estimate";

// The query string holds the selected setting. The prerendered page has none,
// so it shows the default and `/` stays static.
const URL_CHANGE = "tilefit:urlchange";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_CHANGE, onChange);
  };
}

const readSearch = () => window.location.search;
const readServerSearch = () => "";

/** Anything but two allowed values falls back to Balanced. */
function parseSetting(search: string): { bm: BlockM; bn: BlockN } {
  const params = new URLSearchParams(search);
  const bm = BM_STOPS.find((stop) => String(stop) === params.get("bm"));
  const bn = BN_STOPS.find((stop) => String(stop) === params.get("bn"));
  return bm && bn ? { bm, bn } : DEFAULT_SETTING;
}

const sharePath = (bm: BlockM, bn: BlockN) => `?bm=${bm}&bn=${bn}`;

function selectSetting(bm: BlockM, bn: BlockN) {
  window.history.replaceState(null, "", sharePath(bm, bn));
  window.dispatchEvent(new Event(URL_CHANGE));
}

function ShareLink({ bm, bn }: { bm: BlockM; bn: BlockN }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [link, setLink] = useState("");

  async function copy() {
    const url = `${window.location.origin}/${sharePath(bm, bn)}`;
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("manual"); // no clipboard access: show the link to copy
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        className="min-h-11 cursor-pointer rounded-md border border-line bg-panel px-3 py-2 text-sm font-semibold hover:border-muted"
      >
        Copy share link
      </button>
      <span role="status" className="text-sm">
        {status === "copied" && "✓ Link copied"}
        {status === "manual" && "Copy this link:"}
      </span>
      {status === "manual" && (
        <input
          readOnly
          aria-label="Share link"
          value={link}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 rounded border border-line bg-page px-2 py-1 font-mono text-sm"
        />
      )}
    </div>
  );
}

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
  const search = useSyncExternalStore(subscribe, readSearch, readServerSearch);
  const { bm, bn } = parseSetting(search);
  const result = estimate(bm, bn);
  const style = VERDICT_STYLE[result.verdict];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8 sm:py-12 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-lhs">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-mono text-3xl font-bold tracking-tight">
            TileFit
          </h1>
          <Link
            href="/how-it-works"
            className="inline-flex min-h-11 items-center text-sm underline"
          >
            How it works
          </Link>
        </div>
        <p className="mt-2 text-lg">
          A Trainium kernel can pass AWS&apos;s free simulator and still not fit
          on the chip, or spend most of its time waiting for data.
        </p>
        <p className="mt-2 text-sm text-muted">
          One fixed matrix multiply,{" "}
          <span className="font-mono">2048 × 2048 × 4096</span> in BF16 on one
          Trainium2 core. Change the block size.
        </p>
      </header>

      <Controls bm={bm} bn={bn} onChange={selectSetting} />
      {/* The key resets the "copied" note when the setting changes. */}
      <ShareLink key={`${bm}x${bn}`} bm={bm} bn={bn} />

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
        <Hints bm={bm} bn={bn} result={result} />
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
      <SimulatorCheck bm={bm} bn={bn} />
      <Grid bm={bm} bn={bn} onSelect={selectSetting} />
      <Compare current={{ bm, bn }} />

      <footer className="pt-2 text-sm text-muted">
        <Link
          href="/how-it-works"
          className="inline-flex min-h-11 items-center underline"
        >
          Formulas, assumptions and limits
        </Link>
      </footer>
    </main>
  );
}
