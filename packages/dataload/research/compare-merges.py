"""Compare merge ranges from two unbounded readers on a trusted local file.

Requires numbers-parser 4.22.0, the verified Cupertino 0.7.0 package, Node and
the built SDK. Only aggregate counts are printed; no source data is written.
"""
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import warnings
from numbers_parser import Document
from numbers_parser.containers import ObjectStore


def main():
    if len(sys.argv) != 3:
        raise ValueError('arguments')
    helper = Path(__file__).with_name('compare-merges.mjs')
    child = subprocess.run(['node', str(helper), sys.argv[1], sys.argv[2]], env={**os.environ, 'IWORK_COMPARISON_CHILD': '1'}, capture_output=True, check=True)
    actual = json.loads(child.stdout)['digests']
    ObjectStore.allowed_format = lambda self, extension: extension.lower() in ('.zip', '.numbers')
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        doc = Document(sys.argv[1])
        if len(doc.sheets) != 1 or len(doc.sheets[0].tables) != 1:
            raise ValueError('ambiguous')
        cells = doc.sheets[0].tables[0].rows()
    expected = []
    for row, cells_in_row in enumerate(cells):
        for column, cell in enumerate(cells_in_row):
            if cell.is_merged:
                data = struct.pack('>IIII', row, column, cell.size[0], cell.size[1])
                expected.append(hashlib.sha256(data).hexdigest())
    expected.sort()
    print(json.dumps({'merges': len(expected), 'matching': actual == expected}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('comparison failed', file=sys.stderr)
        sys.exit(1)
