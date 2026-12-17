# HealthLint input preparation

Contract version: 1.0.0. Implemented in Phase 4.3; standalone detection extended in Phase 4.12.1 and explicit MedMock CSV mapping added in Phase 4.12.2.

## Purpose and boundaries

`prepareHealthLintInput(input, options?)` prepares local data for later rule execution.
It does not validate healthcare semantics, infer clinical meaning, repair data, call
external services or calculate a score. Input is a string containing JSON, CSV or NDJSON,
or a JSON-compatible record object or array. File reading is the caller's responsibility.

The result has `format`, `encoding`, `shape`, `root` and `records`. `root` is the
entire parsed value, including original wrapper metadata (or explicitly mapped CSV rows); `records` is an ordered view
with `value`, RFC 6901 JSON Pointer `path`, optional one-based source `line`, and
optional `collection`. Paths for text refer to the parsed data, not text offsets.
Both root and records are frozen, detached from original in-memory inputs.

## Options

| Option         | Default  | Contract                                                        |
| -------------- | -------- | --------------------------------------------------------------- |
| `format`       | `auto`   | `auto`, `generic`, `medmock`, `fhir-r4`                         |
| `encoding`     | inferred | `json`, `csv`, `ndjson`; string input only                      |
| `csvDelimiter` | comma    | comma, semicolon or tab                                         |
| `maxDepth`     | 128      | integer 1 through 256; root depth is zero                       |
| `medmockCsv`   | absent   | explicit schema, collection and optional spreadsheetSafe policy |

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

CSV has a mandatory first-row header with unique, nonblank names. Generic CSV column
names and cell strings are not trimmed or converted. Quoted cells may include separators, doubled
quotes and multiline content. CRLF, LF and CR row endings are supported. Each data
row must have the header width. Blank data rows are not silently skipped. Trailing
line terminators do not add records. Header-only input yields an empty array.
CSV never automatically infers healthcare meaning from header names. Without
`medmockCsv`, specialized format selection for CSV is rejected; generic header-only
datasets remain empty arrays without retained column schema. The parser retains
header and physical row lines internally for the explicit MedMock mapping adapter.

## Explicit MedMock CSV semantic mapping (Phase 4.12.2)

`medmockCsv: { schema: 'scenario' | 'clinical', collection, spreadsheetSafe? }`
selects an immutable known export schema. It requires string input; `encoding` may
be omitted or `csv`, and `format` omitted, `auto` or `medmock`. Mapping forces CSV
parsing even for header-only text, then resolves the semantic format to MedMock
independently of automatic record markers. Inconsistent options or unknown schema
or collection raise `INVALID_OPTIONS`. Existing explicit `format: 'medmock'` with
CSV but without the mapping option still raises `FORMAT_MISMATCH`.

| Export schema | Supported collection keys                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| scenario      | patients, encounters, conditions, allergies, medications, observations                                                                                                                                                                                                    |
| clinical      | patients, physicalProfiles, physicalSnapshots, encounters, conditions, allergies, medications, observations, laboratoryPanels, laboratoryResults, procedures, immunizations, familyHistory, familyHistoryEntries, socialHistory, clinicalNotes, timelines, timelineEvents |

The schema is a dependency-independent snapshot of the two MedMock CSV exporters.
For each selected table the header must contain the exact set of exported columns;
order may differ. Missing, unknown and duplicate columns are rejected before row
mapping, including on an empty table. Existing quoting and delimiter rules apply.
No external terminology/data service or package dependency is introduced.

### Cell conversion and projection

- Text, identifiers, codes, dates and postal codes are not trimmed or numerically
  coerced. Generic CSV is unaffected.
- Numeric cells use the JSON decimal/exponent grammar and finite JavaScript number
  semantics; reject nonnumeric strings, whitespace, hexadecimal, leading-zero
  numeric forms, overflow and nonzero underflow to zero. Numeric source spelling
  and arbitrary precision are not retained.
- Boolean cells accept exactly `true` and `false`.
- Scenario patient address/contact cells require JSON objects. Clinical list cells
  (address lines, reasons, symptoms, references, reactions and complications) are
  JSON arrays of strings. The existing duplicate-key JSON parser and JSON snapshot
  validation apply; nonfinite or incompatible container values are rejected.
- Empty optional cells are omitted. Empty nullable clinical medication duration/
  review date and social-history start/stop date cells become null. Empty required
  cells are absent, allowing the completeness rule to identify them; they never
  become numeric zero or boolean false. The exporter cannot distinguish every
  possible empty-string/null/undefined original value, so this is a projection
  contract rather than a universal lossless CSV decoder.
- Clinical patient columns reconstruct address/contact points, and record-level
  `ruleVersion`, `profile` and `recordSynthetic` are retained in `recordMetadata`
  (`ruleVersion`, `profile`, `synthetic`). Physical profile columns reconstruct
  `baseline`; medication dose columns reconstruct `dose`; laboratory reference
  columns reconstruct `reference`. Split tables keep their exported linking keys
  and sequence/entry numbers. No unsupplied child collection is synthesized.
- With `spreadsheetSafe` absent or false, text cell content is preserved verbatim.
  With `spreadsheetSafe: true`, remove a single leading apostrophe only when followed
  by a string prefix protected by the MedMock exporter (formula-like prefix or
  tab/newline prefix). This is an explicit reversible convention for known exported
  data, not a guarantee of distinguishing literal leading apostrophes. Never
  evaluate formula-like text. JSON and numeric cells are not unescaped this way.

Wrong cell types raise `INVALID_CSV` with the original column pointer `/i/header`
(RFC 6901 escaped) and physical starting line of the row. No raw cell value is
included. Final snapshot applies the configured maxDepth and freezes all rows.
Header/schema failures use root path and line 1. The original source is not modified.

### Record view and diagnostic locations

The prepared input has shape `array`, format `medmock`, encoding `csv`, frozen
`medmockCsv` metadata and an ordered row view with `collection`, `path` (`/i`) and
physical starting `line`. The engine preserves normalized JSON Pointer paths and
prepared `recordIndex`; mapped findings include `csvLocation: { line, column? }`
when their path identifies a row. A nested path such as `/0/dose/amount` maps back
to the original `doseAmount` column; `/0/address/line/0` on a scenario patient
maps to `address`. For a path spanning multiple columns or addressing the whole
row, return its line without guessing a column. Reports retain `medmockCsv`
metadata to distinguish a projected CSV analysis from complete record analysis.

### Validation scope

Reuse the 46-rule catalog. Structural mapping validates typed cells, and existing
patient structure checks apply to nested JSON. `completeness.medmock-records`
checks the declared required column values and existing conditional dates, including
when code/identifier markers are damaged. Do not require absent tables or fields
not exported. Identity checks reuse entity IDs and detect duplicate composite keys
in split tables: (physicalProfileId,date), (panelId,code),
(familyHistoryId,entryNumber), (timelineId,sequence). Temporal checks use available
local date/timestamp fields. Clinical checks reuse local age, BMI, dosage, laboratory
interval and smoking consistency, plus same-table vital measurement groups where
all required operands exist. Terminology checks use declared collection context,
including independent laboratory analyte and family-history entry terminology.
Rule disabling, severity overrides, optional evidence and deterministic execution
are unchanged; CSV source coordinates are not treated as sensitive evidence.

A single table is not a closed graph. Missing related tables are not fabricated
and cross-table references/ownership, complete history/encounter bounds,
physical-snapshot links, parent panel membership and panel-derived laboratory
calculations are not certified by a single-table report. Complete clinical or
scenario object/JSON input remains the supported graph-validation path.
`complete` continues to mean successful rule execution, not full clinical coverage.
The original generic CSV parser and all other input formats remain unchanged.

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
Phase 4.12.1 left generic CSV behaviour unchanged; the explicit Phase 4.12.2 adapter
described above is independent of these automatic classification heuristics.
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

A single nonblank NDJSON object with `resourceType: "Bundle"` is normalized to the
Bundle root when the resolved format is FHIR R4 (automatic or explicit). Its
encoding remains `ndjson`; entry records carry the original physical line number.
JSON Pointers and record indices match object/JSON Bundle analysis, including
request-only entries. The normalization occurs before snapshot depth validation.
Multiple NDJSON objects, ordinary single resources, and explicit generic or
MedMock analysis retain their array view. Bundle reference scopes remain separate;
no nested Bundle flattening is introduced. NDJSON parse errors still refer to the
original stream position. A single JSON object in automatic encoding mode remains JSON.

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

| Code               | Condition                                                                         |
| ------------------ | --------------------------------------------------------------------------------- |
| `INVALID_OPTIONS`  | Unsupported configuration or encoding on non-text input                           |
| `INVALID_JSON`     | Malformed JSON or duplicate keys                                                  |
| `INVALID_NDJSON`   | Malformed or non-object line, or duplicate keys                                   |
| `INVALID_CSV`      | Missing/duplicate/wrong mapped header, invalid quotation, row width or typed cell |
| `INVALID_VALUE`    | Unsupported object value or nonfinite number                                      |
| `INVALID_ROOT`     | Root is not an object or array                                                    |
| `UNKNOWN_ENCODING` | Text cannot be classified by the supported heuristic                              |
| `AMBIGUOUS_FORMAT` | Mixed automatic record formats                                                    |
| `FORMAT_MISMATCH`  | Specialized semantic format requested for CSV without explicit mapping            |
| `DEPTH_LIMIT`      | Snapshot nesting exceeds configured limit                                         |

Errors abort input preparation; no partial successful result is returned. The next
rule-engine phase can translate input errors into incomplete analysis reports.

## Determinism

There are no clocks, randomness, network requests, writes to source objects or external
runtime dependencies. Record order is source order, except the fixed scenario collection
order defined above. Run the package input tests and Phase 4.3 functional smoke script
locally after compilation.
