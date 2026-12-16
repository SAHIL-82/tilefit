"""Record the simulator check for all 20 settings.

Uses handler.check, so a recorded result and a live one come from the same code.
Run from the repo root (about 15 minutes under emulation on Apple Silicon):

  finch build --platform linux/amd64 -t tilefit-sim lambda/
  finch run --rm --platform linux/amd64 --entrypoint python \
      -v "$PWD/src/data:/out" tilefit-sim \
      record_results.py --out /out/recorded-results.json
"""
import argparse
import datetime
import json
import resource
import sys

from handler import BMS, BNS, NKI_VERSION, check


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    out = parser.parse_args().out

    recorded_at = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    results, bad = [], 0
    for bm in BMS:
        for bn in BNS:
            result = {**check(bm, bn), "source": "recorded", "recorded_at": recorded_at}
            results.append(result)
            bad += not (result["simulator"] == "passed" and result["matches_numpy"])
            print(json.dumps(result), flush=True)

    payload = {
        "recorded_at": recorded_at,
        "nki_version": NKI_VERSION,
        "environment": "linux/amd64 container on a local machine, not AWS Lambda",
        "results": results,
    }
    with open(out, "w", encoding="utf-8") as file:
        json.dump(payload, file, indent=2)
        file.write("\n")

    peak_mib = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    print(f"wrote {len(results)} results to {out}; {bad} did not pass")
    print(f"peak memory {peak_mib:.0f} MiB (Lambda is configured with 3008 MB)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
