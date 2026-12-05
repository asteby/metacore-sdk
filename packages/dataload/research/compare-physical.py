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
    quantity_columns = set(actual['quantityColumns'])
    if len(quantity_columns) != 2 or any(not isinstance(c, int) or c < 0 or c >= actual['columns'] for c in quantity_columns):
        raise ValueError('quantity selection')
    normalized_mismatches = sum(digest([None if col in quantity_columns and value == '#N/D' else value for col, value in enumerate(row)]) != actual['missingJsonDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    if len(actual['previewDigests']) != max(0, len(rows) - 1):
        raise ValueError('preview row count')
    preview_mismatches = sum(digest(row) != actual['previewDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    profile_columns = actual['profileColumns']
    if len(profile_columns) != 4 or len(set(profile_columns)) != 4 or not quantity_columns.issubset(profile_columns):
        raise ValueError('profile selection')
    if len(actual['projectedDigests']) != max(0, len(rows) - 1) or len(actual['projectedPreviewDigests']) != max(0, len(rows) - 1):
        raise ValueError('projected row count')
    projected_mismatches = sum(digest([None if col in quantity_columns and row[col] == '#N/D' else row[col] for col in profile_columns]) != actual['projectedDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    projected_preview_mismatches = sum(digest([row[col] for col in profile_columns]) != actual['projectedPreviewDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    if len(actual['profileDigests']) != max(0, len(rows) - 1) or len(actual['profilePreviewDigests']) != max(0, len(rows) - 1):
        raise ValueError('profile row count')
    def profile_row(row):
        identifier = row[profile_columns[0]]
        if isinstance(identifier, (int, float)) and not isinstance(identifier, bool):
            if not math.isfinite(identifier) or identifier < 0 or identifier > 2**53 - 1 or identifier != int(identifier):
                raise ValueError('numeric identifier')
            identifier = str(int(identifier))
        return [identifier] + [None if col in quantity_columns and row[col] == '#N/D' else row[col] for col in profile_columns[1:]]
    profile_mismatches = sum(digest(profile_row(row)) != actual['profileDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    profile_preview_mismatches = sum(digest([row[col] for col in profile_columns]) != actual['profilePreviewDigests'][i - 1] for i, row in enumerate(rows) if i > 0)
    markers = sum(value == '#N/D' for row in rows[1:] for col, value in enumerate(row) if col in quantity_columns)
    zeros = sum(isinstance(value, (int, float)) and not isinstance(value, bool) and value == 0 for row in rows[1:] for col, value in enumerate(row) if col in quantity_columns)
    print(json.dumps({'rows': len(rows), 'dataRows': max(0, len(rows) - 1), 'mismatchedRows': mismatches, 'mismatchedDataRows': data_mismatches, 'mismatchedJsonRows': json_mismatches, 'mismatchedNormalizedRows': normalized_mismatches, 'mismatchedPreviewRows': preview_mismatches, 'mismatchedProjectedRows': projected_mismatches, 'mismatchedProjectedPreviewRows': projected_preview_mismatches, 'mismatchedProfileRows': profile_mismatches, 'mismatchedProfilePreviewRows': profile_preview_mismatches, 'missingMarkers': markers, 'numericZeros': zeros}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('comparison failed', file=sys.stderr)
        sys.exit(1)
