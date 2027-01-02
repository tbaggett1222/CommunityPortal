from render import Retry, TaskContext, Workflows
from document_smoke import smoke
from document_review_fixture import process_review_fixture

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

@app.task(name="document-review-fixture", plan="2c-4g",
          timeout_seconds=600, retry=Retry(max_retries=0, wait_duration_ms=1000))
def document_review_fixture(_ctx: TaskContext, documents: list) -> dict:
    try:
        return process_review_fixture(documents)
    except (ValueError, RuntimeError) as error:
        if str(error) in {"FIXTURE_NOT_ALLOWED", "SIGNATURE_UPDATE_FAILED", "SIGNATURES_MISSING",
                          "TEST_SIGNATURE_NOT_DETECTED", "CLEAN_FIXTURE_SCAN_FAILED", "EXTRACTION_FAILED",
                          "FIXTURE_CHANGED_OR_EXTRACTION_MISMATCH"}:
            raise RuntimeError(str(error)) from None
        raise RuntimeError("DOCUMENT_REVIEW_FIXTURE_FAILED") from None
    except Exception:
        raise RuntimeError("DOCUMENT_REVIEW_FIXTURE_FAILED") from None

if __name__ == "__main__":
    app.start()
