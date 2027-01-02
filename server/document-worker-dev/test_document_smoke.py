import subprocess
import tempfile
import unittest
from pathlib import Path
from document_smoke import create_fixtures, extraction_check, scanner_check, run_command, smoke, EICAR

class SmokeTests(unittest.TestCase):
    def test_real_text_and_ocr(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            extraction_check(root, *create_fixtures(root))

    def test_scan_control_and_fail_closed(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            pdfs = create_fixtures(root)
            def fake(args, timeout):
                if args[0] == "freshclam":
                    (root / "signatures" / "main.cvd").write_bytes(b"mock")
                    return subprocess.CompletedProcess(args, 0, b"", b"")
                if Path(args[-1]).name == "eicar-test.txt":
                    self.assertEqual(Path(args[-1]).read_bytes(), EICAR)
                    return subprocess.CompletedProcess(args, 1, b"Eicar-Signature FOUND", b"")
                return subprocess.CompletedProcess(args, 2, b"", b"")
            with self.assertRaisesRegex(RuntimeError, "CLEAN_FIXTURE_SCAN_FAILED"):
                scanner_check(root, pdfs, fake)
            self.assertFalse((root / "eicar-test.txt").exists())

    def test_update_failure_blocks_scanning(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            calls = []
            def fake(args, timeout):
                calls.append(args[0])
                return subprocess.CompletedProcess(args, 1, b"", b"")
            with self.assertRaisesRegex(RuntimeError, "SIGNATURE_UPDATE_FAILED"):
                scanner_check(root, create_fixtures(root), fake)
            self.assertEqual(calls, ["freshclam"])

if __name__ == "__main__":
    unittest.main()
