# Synthetic Medication Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Medication Model

Each medication record contains:

- id
- patientId
- optional encounterId
- optional conditionId
- code
- codeSystem
- display
- status
- authoredDate
- optional endDate
- synthetic: true

Identifiers use the MED- prefix followed by
12 uppercase hexadecimal characters.

## Terminology

Canonical catalog:

    packages/medmock/src/datasets/medications.json

Code system:

    healthkitos-medication

Catalog entries contain:

- code
- display
- excludedAllergyCodes

Codes are internal synthetic fixture identifiers.

Catalog ordering is significant for reproducibility.

## Supported Statuses

- active
- completed
- stopped
- cancelled
- on-hold

The default status is active.

Only completed and stopped records contain endDate.

## Patient References

Every medication references a synthetic patient
with a valid patient identifier.

Patient birth date must not follow the reference date.

## Encounter Integration

Encounters are optional.

A supplied encounter must reference the same patient
and have a valid synthetic identifier and marker.

Only finished and in-progress encounters are accepted.

Finished encounters require a valid end date.

In-progress encounters must omit endDate.

The encounter cannot precede patient birth or
extend beyond the reference date.

## Condition Integration

Conditions are optional.

A supplied condition must reference the same patient
and have a valid synthetic identifier and marker.

Condition onset must not precede birth.

Condition onset must not follow the recorded date.

Condition recorded date must not follow the
reference date.

If both an encounter and a condition are supplied,
the condition's encounter reference, when present,
must match the supplied encounter.

## Authored Date

Without an encounter:

    earliest = max(birthDay, referenceDay - 365)
    latest = referenceDay

With a finished encounter:

    earliest = encounterStartDay
    latest = encounterEndDay

With an in-progress encounter:

    earliest = encounterStartDay
    latest = referenceDay

When a condition is supplied:

    earliest = max(earliest, conditionRecordedDay)

Reject generation when earliest exceeds latest.

Generate an unbiased integer within the resulting
inclusive range.

## End Date

Completed and stopped medications include an end date.

Generate an unbiased integer within:

    earliest = authoredDay
    latest = referenceDay

The medication end date may occur after the encounter.

## Allergy Fixture Filtering

Supplied allergy records must have valid synthetic
identifiers and markers and reference the same patient.

Collect the codes of supplied active allergy records.

Exclude catalog entries whose excludedAllergyCodes
contain any collected code.

Inactive and resolved allergy records are ignored.

The filter uses supplied allergy statuses regardless
of recorded dates.

Reject generation when no catalog entry matches.

The filter is intentionally incomplete and is not
a clinical medication safety assessment.

## Generation Order

1. Validate patient reference, dates and status.
2. Validate optional encounter and condition references.
3. Calculate the authored date range.
4. Validate supplied allergy references.
5. Filter the medication catalog.
6. Select a matching medication.
7. Generate the MED identifier.
8. Generate the authored date.
9. Generate the end date if applicable.

Explicit code selection does not consume randomness.

Otherwise select a matching entry using the seeded
random generator.

## Limitations

Medication records are synthetic test fixtures.

Catalog entries do not establish clinical indications.

Condition references do not imply appropriate treatment.

Allergy filtering does not assess contraindications,
cross-reactivity, interactions, or medication safety.

No dosage or prescribing instructions are generated.

Identifiers are not guaranteed globally unique.

The model is not a complete FHIR MedicationRequest.

Generated records must not be used for clinical
decision-making.
