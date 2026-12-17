# HealthLint input preparation

Contract version: 1.0.0. Implemented in Phase 4.3.

## Purpose and boundaries

`prepareHealthLintInput(input, options?)` prepares local data for later rule execution.
It does not validate healthcare semantics, infer clinical meaning, repair data, call
external services or calculate a score. Input is a string containing JSON, CSV or NDJSON,
or a JSON-compatible record object or array. File reading is the caller's responsibility.

The result has `format`, `encoding`, `shape`, `root` and `records`. `root` is the
entire parsed value, including original wrapper metadata; `records` is an ordered view
with `value`, RFC 6901 JSON Pointer `path`, optional one-based source `line`, and
optional `collection`. Paths for text refer to the parsed data, not text offsets.
Both root and records are frozen, detached from original in-memory inputs.

## Options

| Option         | Default  | Contract                                   |
| -------------- | -------- | ------------------------------------------ |
| `format`       | `auto`   | `auto`, `generic`, `medmock`, `fhir-r4`    |
| `encoding`     | inferred | `json`, `csv`, `ndjson`; string input only |
| `csvDelimiter` | comma    | comma, semicolon or tab                    |
| `maxDepth`     | 128      | integer 1 through 256; root depth is zero  |

## Encoding selection and parsing

Remove one leading Unicode BOM. Explicit encoding takes priority. For automatic
encoding, first try a complete JSON document. If it fails, try NDJSON when at least
two nonblank lines each begin with an object marker. JSON-looking input beginning
with an object or array marker is rejected as malformed JSON if neither succeeds.
Otherwise try CSV when at least two nonblank lines exist and the first contains the
configured delimiter; reject unknown text instead of guessing. Use explicit encoding
for ambiguous, single-column, single-line or header-only text. This heuristic does not
guarantee unambiguous identification of all possible text.

JSON follows native JavaScript parsing and number semantics. Duplicate member names,
including escape-equivalent names, are rejected using a lexical scan of the validated
JSON token stream. Nonfinite numeric results are rejected during snapshotting.
Whitespace, original numeric spelling and precision beyond JavaScript numbers are not
preserved. Use string identifiers for large integers. NDJSON requires one object per
nonblank physical line; CRLF and LF are accepted, blank lines skipped. A single object
in automatic mode is JSON. Explicit empty NDJSON represents an empty array.

CSV has a mandatory first-row header with unique, nonblank names. Column names and cell
strings are not trimmed or converted. Quoted cells may include separators, doubled
quotes and multiline content. CRLF, LF and CR row endings are supported. Each data
row must have the header width. Blank data rows are not silently skipped. Trailing
line terminators do not add records. Header-only input yields an empty array.
CSV never automatically infers healthcare meaning from header names; specialized format
selection for CSV is rejected. Caller-provided semantic transformation to objects is
required before specialized analysis. CSV header metadata is not separately returned;
empty header-only datasets therefore have no retained column schema.

## Object snapshot

Accept finite numbers, booleans, strings, null, plain objects (including null-prototype
objects) and dense arrays. Reject unsupported values, cycles, sparse arrays, extra array
properties, non-enumerable properties, symbol keys and accessors. Use own data descriptors
rather than invoking getters or serialization hooks. Preserve own special property names
using safe property definition, never prototype assignment. Escape `~` as `~0` and `/`
as `~1` in pointer segments. Freeze each cloned object and array. Shared noncyclic objects
may be cloned at each occurrence. This is not a sandbox for hostile JavaScript proxies;
for untrusted input prefer text. Input is held in memory; streaming and file size limits
are not part of this phase.

## Semantic classification

In auto mode an object with its own `resourceType` field is FHIR-like, even when the
value is malformed. Otherwise a MedMock marker requires `synthetic: true` and one of:
`records`, `patients`, `patient` plus `ruleVersion`, or `givenName` plus `birthDate`.
Phase 4.12.1 additionally recognizes standalone synthetic addresses with own `line`,
`city`, `postalCode` and `countryCode` fields, and synthetic contacts with own `email`
and `phone` fields and at least one nested synthetic point with its matching system.
Standalone encounters and coded entities require an own `patientId` and either a
matching generated identifier (ENC, CON, ALG, MED or OBS prefix plus 12 uppercase
hex digits) with a distinguishing field, or a supported project code system with
a supplied code field or matching generated identifier. The distinguishing fields
are encounter type/status/startDate, condition clinicalStatus/onsetDate, allergy
criticality/onsetDate, medication status/authoredDate and observation effectiveDate/value.
These markers are heuristics, not proof of provenance. If identifying markers are
removed, automatic classification may remain generic; explicit format is available.
Address and contact records reuse existing nested structure and completeness checks.
CSV behaviour remains unchanged.
Otherwise use generic format. For an array classify each element; require all markers
agree, with empty arrays generic. Mixed markers are rejected rather than guessed. An
explicit semantic format overrides these heuristics for object, JSON and NDJSON data,
so malformed specialized inputs can still be passed to later validators. This is not
FHIR conformance or proof that a record is a valid MedMock record.

| Shape              | Record view                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `record`           | Root object; path is empty string                                                                      |
| `array`            | All elements in input order; paths `/0`, `/1`, etc.                                                    |
| `bundle`           | FHIR Bundle entries; resource path `/entry/i/resource` if present, otherwise `/entry/i`                |
| `clinical-dataset` | MedMock `records` elements, at `/records/i`                                                            |
| `scenario`         | `patients`, `encounters`, `conditions`, `allergies`, `medications`, `observations` in that fixed order |

For specialized wrappers with malformed or missing collections, the complete root is
retained; non-array collections have no extracted record view. Subsequent structural
rules must inspect the root, not infer validity from the number of records. Malformed
array elements remain visible. FHIR Bundles with request-only entries retain the entry
as a record when no resource is present. No nested Bundle flattening or resource
validation is performed. Clinical patient records remain whole, not flattened into
individual clinical events.

## Error contract

`HealthLintInputError` extends `Error`. It contains a stable `code`, generic `message`,
`path` (empty for root), and optional one-based `line`. The parser does not include raw
cell values or source snippets in messages. Paths may themselves reveal field names;
this is not anonymization.

| Code               | Condition                                                |
| ------------------ | -------------------------------------------------------- |
| `INVALID_OPTIONS`  | Unsupported configuration or encoding on non-text input  |
| `INVALID_JSON`     | Malformed JSON or duplicate keys                         |
| `INVALID_NDJSON`   | Malformed or non-object line, or duplicate keys          |
| `INVALID_CSV`      | Missing/duplicate header, invalid quotation or row width |
| `INVALID_VALUE`    | Unsupported object value or nonfinite number             |
| `INVALID_ROOT`     | Root is not an object or array                           |
| `UNKNOWN_ENCODING` | Text cannot be classified by the supported heuristic     |
| `AMBIGUOUS_FORMAT` | Mixed automatic record formats                           |
| `FORMAT_MISMATCH`  | Specialized semantic format requested for CSV            |
| `DEPTH_LIMIT`      | Snapshot nesting exceeds configured limit                |

Errors abort input preparation; no partial successful result is returned. The next
rule-engine phase can translate input errors into incomplete analysis reports.

## Determinism

There are no clocks, randomness, network requests, writes to source objects or external
runtime dependencies. Record order is source order, except the fixed scenario collection
order defined above. Run the package input tests and Phase 4.3 functional smoke script
locally after compilation.
