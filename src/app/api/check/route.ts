// POST /api/check: asks the Lambda simulator about one of the 20 settings.
// Server only: the runner URL and shared secret never reach the browser.

import { BM_STOPS, BN_STOPS, type BlockM, type BlockN } from "@/lib/estimate";

export interface SimulatorResult {
  bm: number;
  bn: number;
  simulator: "passed" | "failed";
  matches_numpy: boolean;
  fits_on_chip: boolean;
  sbuf_kib: number;
  runtime_ms: number;
  checked_size: string;
  nki_version: string;
  source: "live" | "recorded";
  /** YYYY-MM-DD. Present on recorded results only. */
  recorded_at?: string;
}

/** Amplify ends a server request at 60 s, so give up first and answer cleanly. */
const RUNNER_TIMEOUT_MS = 55_000;

/** Live results only. At most 20 entries, one per setting. */
const cache = new Map<string, SimulatorResult>();

/** Accepts exactly { bm, bn } with both numbers in the allowed lists. */
function parseSetting(body: unknown): { bm: BlockM; bn: BlockN } | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  if (Object.keys(body).length !== 2) return null;
  const { bm, bn } = body as Record<string, unknown>;
  if (!BM_STOPS.includes(bm as BlockM) || !BN_STOPS.includes(bn as BlockN)) {
    return null;
  }
  return { bm: bm as BlockM, bn: bn as BlockN };
}

/** Copies the contract fields from the runner's reply, or null if it is wrong. */
function readRunnerReply(
  data: unknown,
  setting: { bm: BlockM; bn: BlockN },
): SimulatorResult | null {
  if (typeof data !== "object" || data === null) return null;
  const r = data as Record<string, unknown>;
  if (
    r.bm !== setting.bm ||
    r.bn !== setting.bn ||
    (r.simulator !== "passed" && r.simulator !== "failed") ||
    typeof r.matches_numpy !== "boolean" ||
    typeof r.fits_on_chip !== "boolean" ||
    typeof r.sbuf_kib !== "number" ||
    typeof r.runtime_ms !== "number" ||
    typeof r.checked_size !== "string" ||
    typeof r.nki_version !== "string"
  ) {
    return null;
  }
  return {
    bm: setting.bm,
    bn: setting.bn,
    simulator: r.simulator,
    matches_numpy: r.matches_numpy,
    fits_on_chip: r.fits_on_chip,
    sbuf_kib: r.sbuf_kib,
    runtime_ms: r.runtime_ms,
    checked_size: r.checked_size,
    nki_version: r.nki_version,
    source: "live",
  };
}

const failure = (status: number, error: string) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const setting = parseSetting(await request.json().catch(() => null));
  if (!setting) {
    return failure(400, "Body must be {bm, bn} from the allowed lists.");
  }

  const key = `${setting.bm}x${setting.bn}`;
  const cached = cache.get(key);
  if (cached) return Response.json(cached);

  const url = process.env.NKI_RUNNER_URL;
  const secret = process.env.RUNNER_SHARED_SECRET;
  if (!url || !secret) {
    return failure(502, "The live simulator is not available.");
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-runner-secret": secret,
      },
      body: JSON.stringify(setting),
      cache: "no-store",
      signal: AbortSignal.timeout(RUNNER_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`runner answered ${response.status}`);

    const result = readRunnerReply(await response.json(), setting);
    if (!result) throw new Error("runner sent an unexpected reply");

    cache.set(key, result);
    return Response.json(result);
  } catch (error) {
    console.error(`simulator check ${key} failed:`, error);
    return failure(502, "The live simulator is not available.");
  }
}
