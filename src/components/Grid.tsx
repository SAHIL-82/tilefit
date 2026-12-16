import {
  BM_STOPS,
  BN_STOPS,
  estimate,
  formatUs,
  type BlockM,
  type BlockN,
  type Verdict,
} from "@/lib/estimate";

/**
 * Status colour plus an icon, so colour is never the only signal. Shared by the
 * verdict badge, this grid and the comparison.
 */
export const VERDICT_STYLE: Record<
  Verdict,
  { icon: string; badge: string; border: string; cell: string }
> = {
  "Does not fit": {
    icon: "✕",
    badge: "bg-critical text-white",
    border: "border-critical",
    cell: "border-critical bg-critical/35",
  },
  Tight: {
    icon: "!",
    badge: "bg-serious text-page",
    border: "border-serious",
    cell: "border-serious bg-serious/30",
  },
  "Waits for data": {
    icon: "⧗",
    badge: "bg-warning text-page",
    border: "border-warning",
    cell: "border-warning bg-warning/20",
  },
  "Compute-bound": {
    icon: "✓",
    badge: "bg-good text-page",
    border: "border-good",
    cell: "border-good bg-good/20",
  },
};

export function Grid({
  bm,
  bn,
  onSelect,
}: {
  bm: BlockM;
  bn: BlockN;
  onSelect: (bm: BlockM, bn: BlockN) => void;
}) {
  return (
    <section className="rounded-lg border border-line bg-panel px-2.5 py-4 sm:p-5">
      <h2 className="text-base font-semibold">All 20 settings</h2>
      <p className="mt-1 text-sm text-muted">
        Memory per partition and estimated time. Select a cell to open it.
      </p>

      <table className="mt-3 w-full table-fixed border-separate border-spacing-0.5 font-mono sm:border-spacing-1">
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="w-10 text-left font-normal sm:w-20">
              <span className="block">B_M ↓</span>
              <span className="block">B_N →</span>
            </th>
            {BN_STOPS.map((col) => (
              <th key={col} scope="col" className="font-semibold">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BM_STOPS.map((row) => (
            <tr key={row}>
              <th scope="row" className="text-left text-xs text-muted">
                {row}
              </th>
              {BN_STOPS.map((col) => {
                const cell = estimate(row, col);
                const style = VERDICT_STYLE[cell.verdict];
                const selected = row === bm && col === bn;
                const time =
                  cell.timeUs === null ? "n/a" : `${formatUs(cell.timeUs)} µs`;
                return (
                  <td key={col}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={`B_M ${row}, B_N ${col}: ${cell.verdict}, ${cell.sbufKiB} KiB, ${time}`}
                      onClick={() => onSelect(row, col)}
                      className={`w-full cursor-pointer rounded-md border py-1.5 text-center text-xs leading-tight whitespace-nowrap sm:text-sm ${style.cell} ${
                        selected
                          ? "outline-3 outline-offset-1 outline-ink"
                          : "hover:border-ink"
                      }`}
                    >
                      <span className="block font-semibold">
                        {/* Own line on phones, so every cell wraps the same. */}
                        <span className="block sm:mr-1 sm:inline">
                          {style.icon}
                        </span>
                        {cell.sbufKiB} KiB
                      </span>
                      <span className="block">{time}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {(Object.keys(VERDICT_STYLE) as Verdict[]).map((verdict) => (
          <li key={verdict} className="flex items-center gap-1.5 text-sm">
            <span
              aria-hidden
              className={`flex size-5 items-center justify-center rounded border text-xs ${VERDICT_STYLE[verdict].cell}`}
            >
              {VERDICT_STYLE[verdict].icon}
            </span>
            {verdict}
          </li>
        ))}
      </ul>
    </section>
  );
}
