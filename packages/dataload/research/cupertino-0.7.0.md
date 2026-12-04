# Evaluation: cupertino-files 0.7.0 (2026-12-04)

**Decision: do not enable or add the dependency yet.** This is a promising candidate for an eventual browser reader; the current package cannot enforce the resource and fidelity requirements for importing untrusted data. The experimental ZIP probe is not a substitute for those controls.

## Provenance and maturity

- Evaluated the published [0.7.0 npm tarball](https://registry.npmjs.org/cupertino-files/-/cupertino-files-0.7.0.tgz), SHA-256 `91200d42c47e9b30cc92f76ad130f8f11ddf3eeb2ac4ba74ace0704ae19920bd`; its SHA-512 matched the registry integrity. The corresponding source checkout was [`3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec`](https://github.com/den-frie-vilje/cupertino-files/tree/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec). No upstream package is committed or installed as an SDK dependency.
- [MIT license](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/LICENSE), no declared runtime dependencies, modern IWA, Node >=22 and browser support. The package's [third-party notices](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/THIRD-PARTY-NOTICES.md) also describe BSD-licensed code and recovered Apple schema files; review the notices before redistribution. The SDK itself advertises Node >=20, so compatibility with that minimum would need separate verification.
- The registry records creation in August 2026. It is a young reverse-engineered implementation with its own corpus and tests; this evaluation is not a security audit or evidence of an independent security review. Only version 0.7.0 was run here.

## Compatibility and fidelity observations

- The user-provided synthetic file opened in Node and in a local headless Chromium browser using a bundled build. Both reported 3 sheets, 3 tables, 18 non-empty cells and 1 empty table. The Node checks matched the synthetic text identifier, numeric value, zero, and `#N/D` **stored as text**. No sheets had multiple tables: this fixture checks selection across sheets, not multiple tables on one sheet. The private file was read locally with aggregate counts only, no opaque components and no cell output; successful decoding alone does not prove equivalence.
- A self-authored in-memory save/load test found 2 tables on one sheet, and separate round trips passed 5/5 simple text/number/boolean/date/empty checks and 5/5 formula/cache checks. These use the same library as writer and reader, not an independent Numbers oracle. A public upstream formula fixture had a formula whose rendered expression matched its known expectation; another observed formula had an unnamed reference or function. Formulas use cached results; the library does not evaluate them. Uncached formulas and cached values must remain distinct.
- A public upstream error fixture yielded 4 error cells. All 4 had a generic `{ type: 'error', isFormula: true }` with no error code and were rendered as `#ERROR`. The synthetic `#N/D` is text, so it does not test preservation of an actual error subtype. More independent fixtures are required for missing, empty, error and formula-result distinctions.
- Decimal128 is converted to JavaScript `number`; an artificial exactly representable Decimal128 integer lost precision in the conversion. Even a numeric cell formatted to display leading zeros needs separate handling from a stored text identifier. In [`decodeCellRecord`](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/src/tst/tables.ts), truncated/missing data and unresolved strings can fall back to zero or empty text, so a malformed file may look like valid data. Unreadable components may be retained as opaque; an adapter would have to detect and fail closed, not accept a partial table as complete.

## Resource limits and privacy

- [`ZipReader.read`](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/src/base/zip.ts) supplies a ZIP directory's untrusted uncompressed size to `inflateRaw`; [`Inflator.ensureOut`](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/src/base/inflate.ts) grows past that size. In a bounded artificial test, an input declaring 1 byte produced 1 MiB. The container reads every outer entry, and can read a nested `Index.zip` too.
- [`snappyUncompressBlock`](https://github.com/den-frie-vilje/cupertino-files/blob/3fe15ebd4ae23ec1d5b9bcb58839a7daed3134ec/src/base/snappy.ts) allocates its output from the block's untrusted varint before validating the body; a tiny malformed block caused an 8 MiB allocation before failing. `decodeIwaData` retains chunks and concatenates them. ZIP header checks, a worker, or a Node heap option alone are not reliable total-memory limits.
- The ZIP reader can include entry names in errors, so any adapter must sanitize errors without forwarding their causes. Do not log document metadata, paths, names, formulas or values.

Before activation, enforce actual per-entry, aggregate, nested ZIP and IWA decompression budgets **inside or before each allocating decoder**, plus bounds on object/cell counts and work; audit other supported codecs and malformed inputs; and use browser isolation/cancellation as an additional responsiveness measure. Resolve error subtype and decimal precision fidelity, fail closed for unknown/unreadable records, test independent multi-table/empty/error/formula fixtures, and integrate explicit sheet/table selection into the actual launcher without reinterpreting other formats.

## Reproduce locally

Unpack the verified tarball in a temporary directory, then run the research script with Node 22+ and the committed synthetic file. Optional arguments are a private local file and the public upstream `fixtures/numbers-parser-v26.1-xlsx-lineage.numbers`; use `-` to skip the private file. The script prints counts and boolean checks only, and writes no input data. Do not attach private output to a PR.

```text
node packages/dataload/research/cupertino-audit.mjs <unpacked-package-directory> <synthetic.numbers> [private.numbers|-] [public-error-fixture.numbers]
```
