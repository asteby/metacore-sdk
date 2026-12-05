"""Compare raw physical records against numbers-parser; print counts only.

Requires numbers-parser 4.22.0 installed separately, Node, and a built package.
Use only on a trusted local document: numbers-parser is not a bounded decoder.
The private document is read locally, never copied or written, and individual
row digests remain in memory. This is not validation of rendered formatting.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import sys
import warnings

from numbers_parser import Document
from numbers_parser.containers import ObjectStore


def digest(row):
    result = hashlib.sha256()
    for value in row:
        if value is None:
            result.update(b'\0')
        elif isinstance(value, str):
            encoded = value.encode('utf-8')
            result.update(b'\1' + struct.pack('>I', len(encoded)) + encoded)
        elif isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value):
            result.update(b'\2' + struct.pack('>d', value))
        else:
            raise ValueError('unsupported cell')
    return result.hexdigest()


def main():
    if len(sys.argv) != 2:
        raise ValueError('argument')
    env = {**os.environ, 'IWORK_COMPARISON_CHILD': '1'}
    helper = Path(__file__).with_name('compare-physical.mjs')
    child = subprocess.run(['node', str(helper), sys.argv[1]], env=env, capture_output=True, check=True)
    actual = json.loads(child.stdout)
    # The supplied outer ZIP is a Numbers package wrapper with a .zip suffix.
    # Override the extension check only; no document is rewritten or copied.
    ObjectStore.allowed_format = lambda self, extension: extension.lower() in ('.zip', '.numbers')
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        document = Document(sys.argv[1])
        if len(document.sheets) != 1 or len(document.sheets[0].tables) != 1:
            raise ValueError('ambiguous document')
        rows = document.sheets[0].tables[0].rows(values_only=True)
    if len(rows) != actual['rows'] or any(len(row) != actual['columns'] for row in rows):
        raise ValueError('dimensions')
    mismatches = sum(digest(row) != actual['digests'][i] for i, row in enumerate(rows))
    data_mismatches = sum(digest(row) != actual['digests'][i] for i, row in enumerate(rows) if i > 0)
    if len(actual['jsonDigests']) != max(0, len(rows) - 1):
        raise ValueError('json row count')
    json_mismatches = sum(digest(row) != actual['jsonDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    if len(actual['missingJsonDigests']) != max(0, len(rows) - 1):
        raise ValueError('normalized row count')
    normalized_mismatches = sum(digest([None if value == '#N/D' else value for value in row]) != actual['missingJsonDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    markers = sum(value == '#N/D' for row in rows[1:] for value in row)
    zeros = sum(isinstance(value, (int, float)) and not isinstance(value, bool) and value == 0 for row in rows[1:] for value in row)
    print(json.dumps({'rows': len(rows), 'dataRows': max(0, len(rows) - 1), 'mismatchedRows': mismatches, 'mismatchedDataRows': data_mismatches, 'mismatchedJsonRows': json_mismatches, 'mismatchedNormalizedRows': normalized_mismatches, 'missingMarkers': markers, 'numericZeros': zeros}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('comparison failed', file=sys.stderr)
        sys.exit(1)
