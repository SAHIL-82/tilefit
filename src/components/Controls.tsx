import {
  BM_STOPS,
  BN_STOPS,
  PRESETS,
  type BlockM,
  type BlockN,
} from "@/lib/estimate";

interface ControlsProps {
  bm: BlockM;
  bn: BlockN;
  onChange: (bm: BlockM, bn: BlockN) => void;
}

/** Width of the native range thumb, used to line labels up with their stops. */
const THUMB_PX = 16;

function StopSlider<T extends number>({
  id,
  label,
  hint,
  stops,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  stops: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-mono text-sm font-semibold">
          {label}
          <span className="ml-2 font-sans font-normal text-muted">{hint}</span>
        </label>
        {/* The slider announces its own value, so this copy is visual only. */}
        <span aria-hidden className="font-mono text-2xl font-semibold">
          {value}
        </span>
      </div>

      <div className="px-2">
        {/* The slider moves over stop positions, so only listed sizes exist. */}
        <input
          id={id}
          type="range"
          min={0}
          max={stops.length - 1}
          step={1}
          value={stops.indexOf(value)}
          aria-valuetext={String(value)}
          onChange={(event) => onChange(stops[Number(event.target.value)])}
          className="h-11 w-full cursor-pointer accent-ink"
        />
        <div aria-hidden className="relative h-4 font-mono text-xs text-muted">
          {stops.map((stop, index) => {
            const at = index / (stops.length - 1);
            return (
              <span
                key={stop}
                className={`absolute -translate-x-1/2 ${
                  stop === value ? "font-semibold text-ink" : ""
                }`}
                style={{
                  left: `calc(${at * 100}% + ${THUMB_PX * (0.5 - at)}px)`,
                }}
              >
                {stop}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Controls({ bm, bn, onChange }: ControlsProps) {
  return (
    <section
      aria-label="Block size"
      className="rounded-lg border border-line bg-panel p-4 sm:p-5"
    >
      <div role="group" aria-label="Presets" className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => {
          const active = preset.bm === bm && preset.bn === bn;
          return (
            <button
              key={preset.name}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(preset.bm, preset.bn)}
              className={`min-h-11 cursor-pointer rounded-md border px-3 py-2 text-left text-sm font-semibold transition-colors ${
                active
                  ? "border-ink bg-ink text-page"
                  : "border-line hover:border-muted"
              }`}
            >
              {preset.name}
              <span className="ml-2 font-mono font-normal opacity-75">
                {preset.bm} × {preset.bn}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2 md:gap-8">
        <StopSlider
          id="bm"
          label="B_M"
          hint="block rows"
          stops={BM_STOPS}
          value={bm}
          onChange={(next) => onChange(next, bn)}
        />
        <StopSlider
          id="bn"
          label="B_N"
          hint="block columns"
          stops={BN_STOPS}
          value={bn}
          onChange={(next) => onChange(bm, next)}
        />
      </div>
    </section>
  );
}
