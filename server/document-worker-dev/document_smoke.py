"""Fictional-only diagnostic; no caller path, URL, storage credentials or AI."""
import base64
import hashlib
import os
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

MARKER = "FICTIONAL COVENANT TEST"
LINE = "Exterior changes require written approval."
# EICAR's standard harmless antivirus test signature (not executable malware).
EICAR = base64.b64decode("WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo=")

def born_digital():
    stream = f"BT /F1 14 Tf 50 700 Td ({MARKER}) Tj 0 -28 Td ({LINE}) Tj ET".encode()
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
    ]
    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, 1):
        offsets.append(len(pdf))
        pdf.extend(str(i).encode() + b" 0 obj\n" + obj + b"\nendobj\n")
    xref = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        pdf.extend(f"{offset:010} 00000 n \n".encode())
    pdf.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(pdf)

def create_fixtures(root):
    text_pdf = root / "text.pdf"
    text_pdf.write_bytes(born_digital())
    scanned_pdf = root / "scanned.pdf"
    image = Image.new("RGB", (1600, 1000), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype("DejaVuSans.ttf", 48)
    draw.text((80, 100), MARKER, font=font, fill="black")
    draw.text((80, 200), LINE, font=font, fill="black")
    image.save(scanned_pdf, "PDF", resolution=150)
    return text_pdf, scanned_pdf

def run_command(args, timeout):
    # CLI arguments and paths never originate from the user. No child output is logged.
    return subprocess.run(args, capture_output=True, check=False, timeout=timeout,
                          env={**os.environ, "LC_ALL": "C", "OMP_THREAD_LIMIT": "1"})

def scanner_check(root, pdfs, run=run_command):
    db = root / "signatures"
    db.mkdir()
    cfg = root / "freshclam.conf"
    cfg.write_text("DatabaseMirror database.clamav.net\nDatabaseDirectory " + str(db) +
                   "\nConnectTimeout 20\nReceiveTimeout 60\nMaxAttempts 1\n")
    if run(["freshclam", "--config-file=" + str(cfg)], 150).returncode != 0:
        raise RuntimeError("SIGNATURE_UPDATE_FAILED")
    if not any(p.suffix in {".cvd", ".cld"} for p in db.iterdir()):
        raise RuntimeError("SIGNATURES_MISSING")
    # Only fixed, known synthetic inputs; a clean scan of these is not production clearance.
    control = root / "eicar-test.txt"
    control.write_bytes(EICAR)
    try:
        args = ["clamscan", "--database=" + str(db), "--no-summary"]
        detected = run(args + [str(control)], 90)
        if detected.returncode != 1 or b"eicar" not in detected.stdout.lower():
            raise RuntimeError("TEST_SIGNATURE_NOT_DETECTED")
        # For ClamAV: return code 0 clean, 1 detection, 2 error. Fail closed.
        if run(args + [str(p) for p in pdfs], 90).returncode != 0:
            raise RuntimeError("CLEAN_FIXTURE_SCAN_FAILED")
    finally:
        control.unlink(missing_ok=True)

def extraction_check(root, text_pdf, scanned_pdf, run=run_command):
    def checked(args, timeout):
        response = run(args, timeout)
        if response.returncode != 0:
            raise RuntimeError("EXTRACTION_FAILED")
        return response.stdout.decode("utf-8", errors="replace")
    text = checked(["pdftotext", "-f", "1", "-l", "1", "-layout", str(text_pdf), "-"], 20)
    if MARKER not in text or LINE not in text:
        raise RuntimeError("TEXT_MISMATCH")
    absent = checked(["pdftotext", str(scanned_pdf), "-"], 20)
    if absent.strip():
        raise RuntimeError("SCANNED_FIXTURE_NOT_IMAGE_ONLY")
    target = root / "page"
    checked(["pdftoppm", "-f", "1", "-l", "1", "-scale-to", "2400", "-png", "-singlefile", str(scanned_pdf), str(target)], 30)
    ocr = checked(["tesseract", str(target) + ".png", "stdout", "-l", "eng", "--psm", "6"], 40)
    if MARKER not in ocr or LINE not in ocr:
        raise RuntimeError("OCR_MISMATCH")

def smoke(run=run_command):
    # Return only diagnostic statuses. Never return PDF bytes or extracted contents to orchestrator logs.
    with tempfile.TemporaryDirectory(prefix="portal-fixture-") as temp:
        root = Path(temp)
        pdfs = create_fixtures(root)
        hashes = [hashlib.sha256(p.read_bytes()).hexdigest() for p in pdfs]
        scanner_check(root, pdfs, run)
        extraction_check(root, *pdfs, run)
        if hashes != [hashlib.sha256(p.read_bytes()).hexdigest() for p in pdfs]:
            raise RuntimeError("FIXTURE_CHANGED")
    return {"syntheticOnly": True, "malwareTestSignatureDetected": True,
            "knownCleanPdfsScanned": True, "pdfTextExtractionVerified": True,
            "imageOnlyPdfOcrVerified": True, "sourceIntegrityVerified": True,
            "storageConnected": False, "aiInvoked": False}
