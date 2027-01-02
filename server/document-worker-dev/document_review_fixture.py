"""Remote processing of exact, allowlisted fictional PDF bytes only.
Render retains task inputs/outputs: never pass real files or secrets.
"""
import base64
import hashlib
import json
from pathlib import Path
import tempfile

from document_smoke import scanner_check, run_command

FIXTURES = json.loads(Path(__file__).with_name("review-fixtures.json").read_text())

def process_review_fixture(documents, run=run_command):
    if not isinstance(documents, list) or not 1 <= len(documents) <= 2:
        raise ValueError("FIXTURE_NOT_ALLOWED")
    accepted = []
    for i, item in enumerate(documents):
        fixture = FIXTURES[i]
        if not isinstance(item, dict) or set(item) != {"id", "pdf", "sha256"}:
            raise ValueError("FIXTURE_NOT_ALLOWED")
        if any(item[k] != fixture[k] for k in ("id", "pdf", "sha256")):
            raise ValueError("FIXTURE_NOT_ALLOWED")
        data = base64.b64decode(item["pdf"], validate=True)
        if hashlib.sha256(data).hexdigest() != fixture["sha256"]:
            raise ValueError("FIXTURE_NOT_ALLOWED")
        accepted.append((fixture, data))
    with tempfile.TemporaryDirectory(prefix="portal-review-") as temp:
        root = Path(temp)
        paths = []
        for fixture, data in accepted:
            path = root / (fixture["id"] + ".pdf")
            path.write_bytes(data)
            paths.append(path)
        scanner_check(root, paths, run)
        results = []
        for (fixture, data), path in zip(accepted, paths):
            response = run(["pdftotext", "-f", "1", "-l", "1", "-layout", str(path), "-"], 20)
            if response.returncode != 0:
                raise RuntimeError("EXTRACTION_FAILED")
            lines = [line.strip() for line in response.stdout.decode("utf-8", errors="strict").splitlines() if line.strip()]
            if lines != fixture["lines"] or path.read_bytes() != data:
                raise RuntimeError("FIXTURE_CHANGED_OR_EXTRACTION_MISMATCH")
            results.append({"id": fixture["id"], "sha256": fixture["sha256"], "page": 1, "lines": lines, "scan": "clean"})
    return {"syntheticOnly": True, "documents": results}
