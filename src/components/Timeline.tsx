import { formatUs, type Estimate } from "@/lib/estimate";

/** Fixed scale, so bars can be compared as the sliders move. */
const SCALE_US = 1000;

export function Timeline({ result }: { result: Estimate }) {
  const { transferUs, computeUs, verdict } = result;
  const invalid = verdict === "Does not fit";
  const transferLonger = transferUs > computeUs;

  const bars = [
    {
      name: "Data transfer",
      us: transferUs,
      color: "bg-transfer",
      longer: transferLonger,
    },
    {
      name: "Compute",
      us: computeUs,
      color: "bg-compute",
      longer: !transferLonger,
    },
  ];

  return (
    <section className="rounded-lg border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-base font-semibold">Timeline</h2>
      <p className="mt-1 text-sm text-muted">
        Transfer and compute overlap, so the longer bar sets the time.
      </p>

      {invalid && (
        <p className="mt-3 rounded-md border border-critical px-3 py-2 text-sm font-semibold">
          ✕ Invalid timeline: this setting does not fit on the chip, so it cannot
          run and has no time.
        </p>
      )}

      <div className="mt-4 space-y-4">
        {bars.map((bar) => (
          <div key={bar.name}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-sm">
                {bar.name}
                {!invalid && bar.longer && (
                  <span className="ml-2 rounded border border-ink px-1.5 py-0.5 text-xs font-semibold">
                    sets the time
                  </span>
                )}
              </span>
              <span
                className={`font-mono text-lg font-semibold ${
                  invalid ? "text-muted line-through" : ""
                }`}
              >
                {formatUs(bar.us)} µs
              </span>
            </div>
            <div className="mt-1 h-5 rounded bg-page">
              <div
                title={`${bar.name}: ${formatUs(bar.us)} µs${invalid ? " (not runnable)" : ""}`}
                className={`h-full rounded transition-all ${
                  invalid
                    ? "hatch-off border border-dashed border-muted"
                    : `${bar.color} ${bar.longer ? "" : "opacity-50"}`
                }`}
                style={{ width: `${(bar.us / SCALE_US) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-1 flex justify-between font-mono text-xs text-muted">
        <span>0</span>
        <span>{SCALE_US} µs</span>
      </div>

      {!invalid && (
        <p className="mt-3 text-sm">
          {transferLonger
            ? `Data transfer is ${formatUs(transferUs - computeUs)} µs longer than compute.`
            : "Compute takes at least as long as data transfer."}
        </p>
      )}
    </section>
  );
}
