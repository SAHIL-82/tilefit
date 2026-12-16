"""TileFit simulator check, called through a Lambda Function URL.

Runs kernel.py with nki.simulate (a CPU simulator, not Trainium hardware) and
compares the output with a float32 NumPy product of the same BF16 inputs.
nki.simulate does not check SBUF capacity, so fits_on_chip and sbuf_kib come
from TileFit's memory formula (CLAUDE.md), not from the simulator.
"""
import base64
import functools
import hmac
import json
import os
import time
import traceback
from importlib.metadata import version

import ml_dtypes
import nki
import numpy as np

from kernel import blocked_matmul

M, K, N = 2048, 2048, 4096
BMS = (128, 256, 512, 1024, 2048)
BNS = (512, 1024, 2048, 4096)
SBUF_LIMIT_KIB = 224
ATOL, RTOL = 1e-4, 1e-2
NKI_VERSION = version("nki").split("+")[0]


@functools.lru_cache(maxsize=1)
def reference():
    """Fixed inputs and their NumPy product, built once per warm instance."""
    rng = np.random.default_rng(0)
    lhsT = rng.standard_normal((K, M)).astype(ml_dtypes.bfloat16)
    rhs = rng.standard_normal((K, N)).astype(ml_dtypes.bfloat16)
    expected = lhsT.astype(np.float32).T @ rhs.astype(np.float32)
    return lhsT, rhs, expected


def sbuf_kib(bm, bn):
    """SBUF per partition. A whole number of KiB for every allowed pair."""
    return 2 * ((K // 128) * (bm + bn) + (bm // 128) * bn) // 1024


def check(bm, bn):
    """Simulate one setting. Returns every response field except `source`."""
    lhsT, rhs, expected = reference()
    simulator, matches = "failed", False
    start = time.perf_counter()
    try:
        out = nki.simulate(blocked_matmul)(lhsT, rhs, B_M=bm, B_N=bn)
        elapsed = time.perf_counter() - start
        got = np.asarray(out).astype(np.float32)
        matches = bool(
            got.shape == expected.shape
            and np.allclose(got, expected, atol=ATOL, rtol=RTOL)
        )
        simulator = "passed"
    except Exception:  # a simulator failure is a result, not a server error
        elapsed = time.perf_counter() - start
        traceback.print_exc()

    kib = sbuf_kib(bm, bn)
    return {
        "bm": bm,
        "bn": bn,
        "simulator": simulator,
        "matches_numpy": matches,
        "fits_on_chip": kib <= SBUF_LIMIT_KIB,
        "sbuf_kib": kib,
        "runtime_ms": round(elapsed * 1000),
        "checked_size": f"{M}x{K}x{N}",
        "nki_version": NKI_VERSION,
    }


def parse_setting(event):
    """Return (bm, bn) from a body of exactly {"bm": int, "bn": int}, or None."""
    try:
        body = event.get("body") or ""
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body).decode("utf-8")
        data = json.loads(body)
    except ValueError:
        return None
    if not isinstance(data, dict) or set(data) != {"bm", "bn"}:
        return None
    bm, bn = data["bm"], data["bn"]
    # type() rather than isinstance(): rejects booleans and floats.
    if type(bm) is not int or type(bn) is not int:
        return None
    if bm not in BMS or bn not in BNS:
        return None
    return bm, bn


def reply(status, payload):
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(payload),
    }


def lambda_handler(event, context):
    secret = os.environ.get("RUNNER_SHARED_SECRET", "")
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    supplied = headers.get("x-runner-secret", "")
    # An unset secret rejects everyone: the URL itself has no authentication.
    if not secret or not hmac.compare_digest(secret.encode(), supplied.encode()):
        return reply(403, {"error": "Forbidden"})

    setting = parse_setting(event)
    if setting is None:
        return reply(400, {"error": "Body must be {bm, bn} from the allowed lists"})

    return reply(200, {**check(*setting), "source": "live"})
