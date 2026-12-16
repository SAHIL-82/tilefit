import {
  BM_STOPS,
  BN_STOPS,
  SBUF_LIMIT_KIB,
  estimate,
  type Estimate,
} from "@/lib/estimate";

/**
 * One fixed scale for every setting, ending at the largest one (320 KiB), so
 * the 224 KiB line never moves while the sliders do.
 */
const SCALE_KIB = estimate(
  BM_STOPS[BM_STOPS.length - 1],
  BN_STOPS[BN_STOPS.length - 1],
).sbufKiB;

const percent = (kib: number) => (kib / SCALE_KIB) * 100;

export function MemoryMap({ result }: { result: Estimate }) {
  const { lhsKiB, rhsKiB, outKiB, sbufKiB } = result;

  const blocks = [
    { name: "lhsT", kib: lhsKiB, start: 0, color: "bg-lhs" },
    { name: "rhs", kib: rhsKiB, start: lhsKiB, color: "bg-rhs" },
    { name: "output", kib: outKiB, start: lhsKiB + rhsKiB, color: "bg-out" },
  ];

  const overKiB = Math.max(0, sbufKiB - SBUF_LIMIT_KIB);
  const freeKiB = Math.max(0, SBUF_LIMIT_KIB - sbufKiB);
  const spare =
    overKiB > 0
      ? { name: "Over the limit", kib: overKiB, swatch: "hatch-over" }
      : { name: "Free", kib: freeKiB, swatch: "border border-muted" };

  const summary = `lhsT ${lhsKiB} KiB, rhs ${rhsKiB} KiB, output ${outKiB} KiB. ${spare.name}: ${spare.kib} KiB of a ${SBUF_LIMIT_KIB} KiB limit.`;

  return (
    <section className="rounded-lg border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-base font-semibold">Memory map of one partition</h2>
      <p className="mt-1 text-sm text-muted">
        What has to sit in on-chip memory (SBUF) at the same time.
      </p>

      <div role="img" aria-label={summary} className="mt-8">
        <div className="relative h-12">
          {/* On the chip: 0 to 224 KiB. */}
          <div
            className="absolute inset-y-0 left-0 rounded-l border border-line bg-page"
            style={{ width: `${percent(SBUF_LIMIT_KIB)}%` }}
          />
          {/* Past the limit: there is no memory here. */}
          <div
            className="hatch-off absolute inset-y-0 right-0 rounded-r"
            style={{ left: `${percent(SBUF_LIMIT_KIB)}%` }}
          />

          {blocks.map((block) => (
            <div
              key={block.name}
              title={`${block.name}: ${block.kib} KiB`}
              className={`absolute inset-y-1 rounded-sm transition-all ${block.color}`}
              style={{
                left: `${percent(block.start)}%`,
                width: `max(2px, calc(${percent(block.kib)}% - 2px))`,
              }}
            />
          ))}

          {overKiB > 0 && (
            <div
              title={`Over the limit: ${overKiB} KiB`}
              className="hatch-over absolute inset-y-0 rounded-r border-2 border-critical"
              style={{
                left: `${percent(SBUF_LIMIT_KIB)}%`,
                width: `${percent(overKiB)}%`,
              }}
            />
          )}

          {/* The limit line. */}
          <div
            className="absolute -top-5 bottom-0 w-0.5 bg-ink"
            style={{ left: `${percent(SBUF_LIMIT_KIB)}%` }}
          >
            <span className="absolute top-0 right-2 font-mono text-xs whitespace-nowrap">
              {SBUF_LIMIT_KIB} KiB limit
            </span>
          </div>
        </div>

        <div className="relative mt-1 h-4 font-mono text-xs text-muted">
          <span className="absolute left-0">0</span>
          <span className="absolute right-0">{SCALE_KIB} KiB</span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ...blocks.map((b) => ({ name: b.name, kib: b.kib, swatch: b.color })),
          spare,
        ].map((item) => (
          <div key={item.name}>
            <dt className="flex items-center gap-2 text-sm text-muted">
              <span aria-hidden className={`size-3 rounded-sm ${item.swatch}`} />
              {item.name}
            </dt>
            <dd className="mt-0.5 font-mono text-lg font-semibold">
              {item.kib} KiB
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
