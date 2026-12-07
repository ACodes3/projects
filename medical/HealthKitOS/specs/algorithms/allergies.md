# Synthetic Allergy and Intolerance Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Allergy Model

Each record contains:

- id
- patientId
- code
- codeSystem
- display
- type
- category
- clinicalStatus
- criticality
- onsetDate
- recordedDate
- optional resolvedDate
- synthetic: true

Identifiers use the ALG- prefix followed by
12 uppercase hexadecimal characters.

## Terminology

Canonical catalog:

    packages/medmock/src/datasets/allergies.json

Code system:

    healthkitos-allergy

All codes are internal synthetic fixture codes.

They are not official clinical terminology codes.

Catalog ordering is significant.

## Supported Types

- allergy
- intolerance

## Supported Categories

- food
- medication
- environment

## Clinical Status

- active
- inactive
- resolved

The default status is active.

Only resolved records include resolvedDate.

## Criticality

- low
- high
- unable-to-assess

The default is unable-to-assess.

Criticality is not inferred from the substance
or patient demographics.

## Catalog Selection

Filter the catalog using all supplied options:

- code
- category
- type

Every supplied filter must match.

Preserve the original catalog ordering.

Reject generation if no matching entry exists.

When a code is explicitly supplied, select the
matching entry without consuming randomness.

Otherwise select an entry using the seeded
random generator, even when only one entry matches.

## Validation

Validate the patient identifier, synthetic marker,
birth date, reference date, and all supplied options
before consuming random values.

Patient birth date must not follow the reference date.

## Recorded Date

Generate an unbiased integer within:

    earliest = max(birthDay, referenceDay - 365)
    latest = referenceDay

## Onset Date

Generate an unbiased integer within:

    earliest = birthDay
    latest = recordedDay

## Resolution Date

Only resolved records include a resolution date.

Generate an unbiased integer between recordedDay
and referenceDay, inclusive.

## Generation Order

1. Validate inputs.
2. Filter the catalog.
3. Select a matching definition.
4. Generate the ALG identifier.
5. Generate the recorded date.
6. Generate the onset date.
7. Generate the resolution date if applicable.

All date boundaries are inclusive.

## Patient Integration

Every allergy record references a synthetic patient.

Allergy records are independent of encounters
in this specification version.

## Limitations

Generated records are synthetic test fixtures.

Selection does not reflect medical prevalence,
clinical eligibility, or patient risk.

Catalog classifications are simplified examples.

Criticality values are not medical assessments.

Identifiers are not guaranteed globally unique.

The model is not a complete FHIR
AllergyIntolerance resource.

Generated records must not be used for
clinical decision-making.
