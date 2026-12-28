"""Run with python -m unittest discover -s tests -p test_json_syntax.py."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

CHECK = Path(__file__).resolve().parents[1] / "scripts" / "check-json.py"


class JsonSyntaxTest(unittest.TestCase):
    def test_json_numbers_and_quoted_words(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "test file.json"
            path.write_text('[-3.5e+7, "NaN", "Infinity", "-Infinity"]', encoding="utf-8")
            command = [sys.executable, "-I", str(CHECK), str(path)]
            subprocess.run(command, check=True)
            invalid = path.with_name("invalid.json")
            for token in ("NaN", "Infinity", "-Infinity", "+Infinity", "1,"):
                with self.subTest(token=token):
                    invalid.write_text('{"canary": [' + token + ']}', encoding="utf-8")
                    result = subprocess.run([*command, str(invalid)], capture_output=True)
                    self.assertEqual(result.returncode, 1)
                    self.assertNotIn(b"canary", result.stdout + result.stderr)
