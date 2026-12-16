import {
  SBUF_LIMIT_KIB,
  type BlockM,
  type BlockN,
  type Estimate,
} from "@/lib/estimate";

/** Hint texts are copied from CLAUDE.md. Each shows only when true. */
export function Hints({
  bm,
  bn,
  result,
}: {
  bm: BlockM;
  bn: BlockN;
  result: Estimate;
}) {
  const hints = [
    result.verdict === "Does not fit" &&
      `Lower a block size. This setting needs ${result.sbufKiB} KiB per partition; the limit is ${SBUF_LIMIT_KIB}.`,
    result.verdict === "Tight" &&
      "Little room is left. This may fail to compile for hardware.",
    result.verdict === "Waits for data" &&
      "Bigger blocks reload each input fewer times.",
    (bm < 1024 || bn < 1024) &&
      "Transfers are under 2 KiB per partition, below AWS's advice. Real time would be longer.",
  ].filter((hint): hint is string => typeof hint === "string");

  if (hints.length === 0) return null;

  return (
    <ul aria-label="Hints" className="mt-3 space-y-1 text-sm">
      {hints.map((hint) => (
        <li key={hint} className="flex gap-2">
          <span aria-hidden>→</span>
          {hint}
        </li>
      ))}
    </ul>
  );
}
