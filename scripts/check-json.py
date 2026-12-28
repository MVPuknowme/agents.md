"""Check UTF-8 JSON syntax without logging input values."""

import json
import sys
from pathlib import Path


def reject_constant(token):
    # Python accepts NaN and infinities by default, unlike JSON.parse.
    raise ValueError("Invalid JSON number")


for filename in sys.argv[1:]:
    try:
        json.loads(Path(filename).read_text(encoding="utf-8"),
                   parse_int=str, parse_float=str, parse_constant=reject_constant)
    except (OSError, ValueError, RecursionError):
        sys.exit(f"Cannot validate JSON in {filename}")
