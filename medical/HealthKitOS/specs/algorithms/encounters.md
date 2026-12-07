# Synthetic Encounter Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Encounter Model

Each encounter contains:

- id
- patientId
- type
- status
- startDate
- optional endDate
- synthetic: true

## Encounter Types

- outpatient
- inpatient
- emergency

## Encounter Statuses

- finished
- in-progress
- planned
- cancelled

The default status is finished.

When no encounter type is supplied, select one
using the seeded random generator in the order
listed above.

## Patient References

The encounter must reference a synthetic patient.

Patient identifiers use the PAT- prefix followed
by 12 uppercase hexadecimal characters.

The encounter cannot precede the patient's birth.

## Generation Order

1. Validate patient reference, dates and options.
2. Select the encounter type if not supplied.
3. Generate an ENC identifier.
4. Generate the start date.
5. Generate a duration if applicable.
6. Construct the encounter record.

All input validation occurs before random draws.

## Historical Encounters

Finished, in-progress and cancelled encounters
use an inclusive start date range:

    earliest = max(birthDay, referenceDay - 365)
    latest = referenceDay

## Planned Encounters

Planned encounters use an inclusive range:

    earliest = referenceDay + 1
    latest = min(referenceDay + 30, maximumDay)

Reject generation when no future supported
calendar date exists.

## Finished Encounters

Outpatient and emergency encounters have
same-day start and end dates.

Inpatient encounters use an integer duration
between 1 and 14 days when possible.

The duration cannot exceed the number of days
remaining before the reference date.

If no days remain, use a duration of zero.

## Other Statuses

In-progress, planned and cancelled encounters
omit endDate.

For cancelled encounters, startDate represents
the originally scheduled date.

## Reproducibility

Equivalent seeds, inputs, datasets and method
call sequences must produce equivalent results.

## Limitations

Encounter identifiers are not guaranteed
globally unique.

Encounter records are simplified synthetic
fixtures, not complete FHIR Encounter resources.

Durations and encounter type distributions
are not intended to represent real populations.

Generated encounters must not be used for
clinical decision-making.
