import unittest
from document_review_fixture import FIXTURES, process_review_fixture
from document_smoke import run_command
from unittest.mock import patch

class TestFixtureReview(unittest.TestCase):
    def args(self, n):
        return [{k: f[k] for k in ("id", "pdf", "sha256")} for f in FIXTURES[:n]]

    def test_real_pdf_extraction(self):
        with patch("document_review_fixture.scanner_check") as scan:
            result = process_review_fixture(self.args(2), run_command)
            self.assertEqual([d["lines"] for d in result["documents"]], [f["lines"] for f in FIXTURES])
            self.assertEqual(scan.call_count, 1)

    def test_reject_wrong_bytes_before_scanning(self):
        args = self.args(1)
        args[0]["pdf"] += "A"
        with patch("document_review_fixture.scanner_check") as scan:
            with self.assertRaises(ValueError):
                process_review_fixture(args)
            scan.assert_not_called()
