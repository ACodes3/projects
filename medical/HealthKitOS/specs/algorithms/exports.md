# Synthetic Dataset Exports

## Specification

- Version: 1.0.0
- Encoding: UTF-8
- Supported formats: JSON and CSV

## JSON Export

Serialize the complete scenario dataset.

Preserve all record collections, identifiers,
relationships, nested objects and synthetic markers.

Pretty formatting is enabled by default and uses
two spaces of indentation.

Compact formatting omits optional whitespace.

No trailing newline is added.

## CSV Export

Return six named table strings:

- patients
- encounters
- conditions
- allergies
- medications
- observations

Each table includes a header row.

Empty collections produce header-only tables.

Record ordering follows the source dataset.

## Patient Columns

    id,givenName,familyName,birthDate,age,administrativeGender,referenceDate,active,address,contact,synthetic

## Encounter Columns

    id,patientId,type,status,startDate,endDate,synthetic

## Condition Columns

    id,patientId,encounterId,code,codeSystem,display,clinicalStatus,onsetDate,recordedDate,resolvedDate,synthetic

## Allergy Columns

    id,patientId,code,codeSystem,display,type,category,clinicalStatus,criticality,onsetDate,recordedDate,resolvedDate,synthetic

## Medication Columns

    id,patientId,encounterId,conditionId,code,codeSystem,display,status,authoredDate,endDate,synthetic

## Observation Columns

    id,patientId,encounterId,code,codeSystem,display,category,status,value,unit,effectiveDate,synthetic

## Delimiters

Supported delimiters:

- Comma
- Semicolon
- Tab

Comma is the default.

## Record Separators

Use CRLF between records.

Include a trailing CRLF.

## Cell Serialization

- Missing or null values produce empty cells.
- Strings preserve their contents.
- Numbers use their string representation.
- Booleans use true or false.
- Nested objects use compact JSON serialization.

## Cell Escaping

Quote cells containing:

- The selected delimiter
- A double quote
- A carriage return
- A line feed

Double any double quotes inside quoted cells.

## Spreadsheet Protection

Spreadsheet-safe mode is enabled by default.

Prefix suspicious string values with an apostrophe
before CSV escaping.

Suspicious values include strings beginning with
optional whitespace followed by:

- Equals sign
- Plus sign
- Minus sign
- At sign
- Tab or newline control characters

Numeric values are not modified.

Protection can be disabled for trusted
machine-to-machine data imports.

This protection is not a universal spreadsheet
security guarantee.

## Determinism

Exporting a dataset must not consume random values
or modify the source dataset.

Equivalent input data and options should produce
equivalent serialized content.

## Filesystem Independence

Export functions return strings.

Writing files, downloading files and transmitting
data are the responsibility of the caller.

## Limitations

CSV exports do not include a separate type schema.

Spreadsheet-safe mode may modify string values.

Nested objects require JSON parsing after CSV import.

JSON should be preferred when preserving the
complete data structure is required.

All exported medical records are synthetic
software testing fixtures.
