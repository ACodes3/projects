# Synthetic Observation Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Observation Model

Each observation contains:

- id
- patientId
- optional encounterId
- code
- codeSystem
- display
- category
- status
- value
- unit
- effectiveDate
- synthetic: true

Identifiers use the OBS- prefix followed by
12 uppercase hexadecimal characters.

## Terminology

Canonical catalog:

    packages/medmock/src/datasets/observations.json

Code system:

    healthkitos-observation

Catalog entries contain:

- code
- display
- category
- unit
- min
- max
- precision

Codes are internal synthetic fixture identifiers.

Catalog ordering is significant.

## Supported Categories

- vital-signs
- laboratory

## Supported Statuses

- preliminary
- final
- amended

The default status is final.

## Catalog Validation

Precision must be an integer between 0 and 6.

Calculate:

    scale = 10 ^ precision

The scaled minimum and maximum must be safe
integers.

The minimum must not exceed the maximum.

The scaled range must be supported by the
Core integer generator.

## Catalog Selection

Filter the catalog by all supplied options:

- code
- category

Preserve the original catalog ordering.

Reject generation when no matching entry exists.

Explicit code selection does not consume randomness.

Otherwise select an entry using the seeded
random generator.

## Patient References

Every observation references a synthetic patient.

The patient must have a valid identifier and
synthetic marker.

Patient birth date must not follow the reference date.

## Encounter Integration

A supplied encounter must:

- Have a valid synthetic identifier and marker.
- Reference the supplied patient.
- Have a finished or in-progress status.
- Start on or after the patient's birth.
- Start on or before the reference date.

Finished encounters require a valid end date.

In-progress encounters must omit endDate.

Planned and cancelled encounters are rejected.

## Effective Date

Without an encounter:

    earliest = max(birthDay, referenceDay - 365)
    latest = referenceDay

With a finished encounter:

    earliest = encounterStartDay
    latest = encounterEndDay

With an in-progress encounter:

    earliest = encounterStartDay
    latest = referenceDay

Generate an unbiased integer within the resulting
inclusive range.

## Numeric Value Generation

Calculate:

    scale = 10 ^ precision
    minimum = min * scale
    maximum = max * scale

Generate an unbiased integer within the inclusive
scaled range.

Calculate:

    value = generatedInteger / scale

Precision describes numeric resolution rather
than mandatory trailing zeros in JSON.

## Explicit Values

An explicit value requires an explicit code.

The value must be a finite number.

Explicit values are returned without rounding.

Values may fall outside catalog ranges to support
validation and exceptional-case testing.

Explicit values do not consume a measurement draw.

## Generation Order

1. Validate inputs and optional encounter.
2. Filter the catalog.
3. Select a matching definition.
4. Generate the OBS identifier.
5. Generate the effective date.
6. Generate a numeric value unless overridden.

## Limitations

Catalog ranges are synthetic test ranges,
not clinical reference intervals.

Values are not adjusted for demographics,
conditions, or medication records.

Systolic and diastolic measurements are
generated independently.

Units are display labels and are not guaranteed
to be standardized UCUM codes.

No clinical interpretation is generated.

Identifiers are not guaranteed globally unique.

The model is not a complete FHIR Observation.

Generated records must not be used for
clinical decision-making.
