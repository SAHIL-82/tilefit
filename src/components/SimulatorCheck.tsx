"use client";

import { useState } from "react";

import type { SimulatorResult } from "@/app/api/check/route";
import recorded from "@/data/recorded-results.json";
import { SBUF_LIMIT_KIB, type BlockM, type BlockN } from "@/lib/estimate";

const RECORDED = recorded.results as SimulatorResult[];

type Check =
  | { status: "loading" }
  | { status: "done"; result: SimulatorResult }
  | { status: "error" };

/** Live result from /api/check, or the recorded one if that fails. */
async function runCheck(bm: BlockM, bn: BlockN): Promise<Check> {
  try {
    const response = await fetch("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bm, bn }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return { status: "done", result: await response.json() };
  } catch {
    const result = RECORDED.find((r) => r.bm === bm && r.bn === bn);
    return result ? { status: "done", result } : { status: "error" };
  }
}

function Outcome({
  label,
  good,
  children,
}: {
  label: string;
  good: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-md border-2 p-3 ${good ? "border-good" : "border-critical"}`}
    >
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-lg font-bold">
        <span aria-hidden className="mr-1.5">
          {good ? "✓" : "✕"}
        </span>
        {children}
      </p>
    </div>
  );
}

function Result({ result }: { result: SimulatorResult }) {
  const live = result.source === "live";
  const passed = result.simulator === "passed";
  const simulatorText = !passed
    ? "Failed"
    : result.matches_numpy
      ? "Passed (matches NumPy)"
      : "Ran, but does not match NumPy";

  return (
    <div className="mt-4">
      <p
        className={`inline-block rounded border px-2 py-1 text-sm font-semibold ${
          live ? "border-good" : "border-dashed border-warning"
        }`}
      >
        {live
          ? "Live result from AWS Lambda"
          : `Recorded simulator result (dated ${result.recorded_at})`}
      </p>
      {!live && (
        <p className="mt-1 text-sm text-muted">
          The live simulator is unavailable. This is a saved run of the same
          check, made in a local x86_64 container.
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Outcome label="Simulator" good={passed && result.matches_numpy}>
          {simulatorText}
        </Outcome>
        <Outcome label="On-chip fit" good={result.fits_on_chip}>
          {result.fits_on_chip ? "Fits" : "Does not fit"} ({result.sbuf_kib} KiB
          / {SBUF_LIMIT_KIB} KiB)
        </Outcome>
      </div>

      {passed && !result.fits_on_chip && (
        <p className="mt-3 rounded-md bg-critical px-3 py-2 font-semibold text-white">
          This is the catch: the simulator passes a kernel that cannot fit on the
          chip.
        </p>
      )}

      <p className="mt-3 font-mono text-xs text-muted">
        checked {result.checked_size} · simulator ran{" "}
        {(result.runtime_ms / 1000).toFixed(1)} s on CPU (not chip time) · NKI{" "}
        {result.nki_version}
      </p>
    </div>
  );
}

export function SimulatorCheck({ bm, bn }: { bm: BlockM; bn: BlockN }) {
  // Kept per setting, so moving a slider never shows another setting's result.
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const key = `${bm}x${bn}`;
  const check = checks[key];
  const loading = check?.status === "loading";

  async function run() {
    setChecks((all) => ({ ...all, [key]: { status: "loading" } }));
    const done = await runCheck(bm, bn);
    setChecks((all) => ({ ...all, [key]: done }));
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-base font-semibold">Simulator check</h2>
      <p className="mt-1 text-sm text-muted">
        <span className="font-mono">nki.simulate</span> runs the kernel on a CPU.
        Nothing here runs on Trainium hardware. The simulator does not check
        on-chip memory, so the fit answer comes from TileFit&apos;s formula.
      </p>

      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-page disabled:cursor-wait disabled:opacity-70"
      >
        {loading && (
          <span
            aria-hidden
            className="size-4 animate-spin rounded-full border-2 border-page border-t-transparent"
          />
        )}
        {loading ? "Running…" : "Run on AWS simulator"}
      </button>
      <span className="ml-3 font-mono text-sm text-muted">
        {bm} × {bn}
      </span>

      <div aria-live="polite">
        {loading && (
          <p className="mt-3 text-sm text-muted">
            Waiting for the simulator. This can take up to a minute.
          </p>
        )}
        {check?.status === "done" && <Result result={check.result} />}
        {check?.status === "error" && (
          <p className="mt-3 text-sm font-semibold">
            The check failed and there is no recorded result for this setting.
          </p>
        )}
      </div>
    </section>
  );
}
