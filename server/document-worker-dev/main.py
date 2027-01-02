from render import Retry, TaskContext, Workflows
from document_smoke import smoke

app = Workflows()

@app.task(name="document-security-smoke", plan="2c-4g",
          timeout_seconds=600, retry=Retry(max_retries=0, wait_duration_ms=1000))
def document_security_smoke(_ctx: TaskContext) -> dict:
    # Takes no inputs; only locally generated fictional PDFs.
    try:
        return smoke()
    except RuntimeError as e:
        if str(e) in {"SIGNATURE_UPDATE_FAILED", "SIGNATURES_MISSING",
                     "TEST_SIGNATURE_NOT_DETECTED", "CLEAN_FIXTURE_SCAN_FAILED",
                     "EXTRACTION_FAILED", "TEXT_MISMATCH",
                     "SCANNED_FIXTURE_NOT_IMAGE_ONLY", "OCR_MISMATCH", "FIXTURE_CHANGED"}:
            raise RuntimeError(str(e)) from None
        raise RuntimeError("DOCUMENT_TEST_FAILED") from None
    except Exception:
        raise RuntimeError("DOCUMENT_TEST_FAILED") from None

if __name__ == "__main__":
    app.start()
