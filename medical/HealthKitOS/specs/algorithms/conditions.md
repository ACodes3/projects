# Synthetic Condition Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Condition Model

Each condition contains:

- id
- patientId
- optional encounterId
- code
- codeSystem
- display
- clinicalStatus
- onsetDate
- recordedDate
- optional resolvedDate
- synthetic: true

Condition identifiers use the CON- prefix followed
by 12 uppercase hexadecimal characters.

## Terminology

The canonical condition catalog is located at:

    packages/medmock/src/datasets/conditions.json

The code system identifier is:

    healthkitos-condition

Catalog entries contain a code and display label.

These codes are internal synthetic fixture codes.
They are not ICD, SNOMED CT, or other official
clinical terminology identifiers.

Catalog ordering is significant for reproducibility.

## Clinical Status

Supported statuses:

- active
- inactive
- resolved

The default status is active.

Only resolved conditions include resolvedDate.

## Validation

Validate the patient reference, birth date,
reference date, condition code, clinical status,
and optional encounter before random generation.

The patient must have a valid synthetic identifier
and synthetic marker.

Patient birth date must not follow the reference date.

## Encounter Integration

A linked encounter must:

- Have a valid synthetic encounter identifier.
- Have a synthetic marker.
- Reference the supplied patient.
- Have a finished or in-progress status.
- Start on or after the patient's birth.
- Start on or before the reference date.

Finished encounters require an end date that is
not before their start date or after the reference
date.

In-progress encounters must omit the end date.

## Recorded Date

Without an encounter:

    earliest = max(birthDay, referenceDay - 365)
    latest = referenceDay

With a finished encounter:

    earliest = encounterStartDay
    latest = encounterEndDay

With an in-progress encounter:

    earliest = encounterStartDay
    latest = referenceDay

Generate an unbiased integer within the inclusive
range.

## Onset Date

Calculate:

    earliest = max(birthDay, recordedDay - 365)
    latest = recordedDay

Generate an unbiased integer within the inclusive
range.

## Resolution Date

Only resolved conditions include a resolution date.

Generate an unbiased integer between recordedDay
and referenceDay, inclusive.

## Generation Order

1. Validate inputs.
2. Select a catalog entry if no code is supplied.
3. Generate the CON identifier.
4. Generate the recorded date.
5. Generate the onset date.
6. Generate the resolution date if applicable.

Explicit code selection does not consume randomness.

All date boundaries are inclusive.

## Limitations

Generated conditions are synthetic test fixtures.

Condition selection is not based on clinical
eligibility, patient demographics, disease
prevalence, or medical guidelines.

Identifier uniqueness is not guaranteed.

Generated conditions must not be used for
clinical decision-making.

The condition model is not a complete FHIR
Condition resource.
