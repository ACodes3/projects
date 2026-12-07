# Synthetic Scenario Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Calendar: Proleptic Gregorian
- Timezone: UTC

## Dataset Model

A scenario dataset contains six record collections:

- patients
- encounters
- conditions
- allergies
- medications
- observations

The dataset includes synthetic: true.

## Configuration

| Option                   | Default  |
| ------------------------ | -------- |
| patientCount             | Required |
| encountersPerPatient     | 1        |
| conditionsPerPatient     | 1        |
| allergiesPerPatient      | 1        |
| medicationsPerPatient    | 1        |
| observationsPerEncounter | 3        |
| includeAddress           | false    |
| includeContact           | false    |

## Validation

Patient count must be an integer between
0 and 100000.

Other record counts must be integers between
0 and 1000.

Address and contact options must be booleans.

The maximum total number of top-level records
is 100000.

All configuration validation occurs before
random generation.

## Dataset Size

Let:

- P = patientCount
- E = encountersPerPatient
- C = conditionsPerPatient
- A = allergiesPerPatient
- M = medicationsPerPatient
- O = observationsPerEncounter

Calculate:

    total = P * (1 + E + C + A + M + E * O)

Reject generation when total exceeds 100000.

Nested addresses and contacts are not counted
as separate top-level records.

## Generation Order

For each patient:

1. Generate the patient.
2. Generate finished encounters.
3. Generate conditions.
4. Generate allergies.
5. Generate medications.
6. Generate observations for each encounter.

Preserve generation order within each
record collection.

## Encounter Assignment

Assign conditions to encounters in round-robin
order.

When there are no encounters, generate
standalone conditions.

## Medication Assignment

Assign medications to conditions in
round-robin order.

When a condition references an encounter,
use the same encounter.

When no conditions exist, assign medications
to encounters in round-robin order.

When neither exists, generate standalone
patient-linked medication records.

Pass all generated patient allergy records
to the medication generator.

## Observations

Generate the configured number of observations
for each encounter.

When there are no encounters, generate
no observations.

## Identifier Uniqueness

Maintain a dataset-wide set of record identifiers.

When a generated identifier already exists,
discard the record and regenerate it.

Allow a maximum of 33 generation attempts
per record.

Throw an error if no unique identifier
can be generated.

Resolve collisions before creating dependent
records.

Uniqueness is guaranteed only within a
successfully returned scenario dataset.

## Reproducibility

Equivalent generator states, options,
catalogs and algorithm versions must produce
equivalent scenario datasets.

Invalid configuration does not consume
random values.

Generation failures after validation may
advance the random generator state.

## Limitations

Scenarios represent synthetic software
testing fixtures.

Conditions, medications, allergies and
observations are not clinically coordinated.

Allergy filtering is limited to explicit
catalog exclusion rules.

Measurements are generated independently.

Scenario generation is performed in memory.

Generated records must not be used for
clinical decision-making.
