# @healthkitos/fhir-faker

Deterministic FHIR R4 resources and synthetic healthcare interoperability fixtures.

## Status

Early development, version `0.0.1`. The terminology foundation is implemented. Complete FHIR
resource generation, conversion, Bundles, validation and serialization are planned, not yet available.
The package is private within the HealthKitOS pnpm workspace and has not been published to npm.

## Overview

FHIR Faker targets HL7 FHIR R4 (4.0.1). It will reuse MedMock clinical records rather than generate
independent clinical histories. The current terminology layer provides explicit LOINC mappings for
the nine MedMock clinical vital codes, UCUM mappings for known units, and stable local coding systems.
It does not generate complete FHIR resources yet.

## Development

Node.js 22 or newer and pnpm are required. From the repository root:

```sh
pnpm install
pnpm format
pnpm check
```

Run the FHIR Faker tests after building the workspace:

```sh
pnpm build
pnpm exec vitest run packages/fhir-faker/tests
```

## Quick Start

The following example uses implemented terminology functions with actual MedMock clinical data:

```typescript
import { MedMock } from '@healthkitos/medmock';
import { mapVitalMeasurement } from '@healthkitos/fhir-faker';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();
const measurements = record.observations.map(mapVitalMeasurement);
```

Each mapped measurement contains a `code`, a `valueQuantity` and a `bloodPressureComponent`
flag. This is intermediate mapping data, not a FHIR Observation resource. The two blood pressure
measurements must be assembled into one component-based Observation by a later resource mapper.

## Public API

| Export                                                | Purpose                                                           |
| ----------------------------------------------------- | ----------------------------------------------------------------- |
| `FHIR_R4_VERSION`                                     | Target specification version (`4.0.1`)                            |
| `FHIR_TERMINOLOGY_MAPPING_VERSION`                    | Version of the local terminology mapping dataset                  |
| `FHIR_CODE_SYSTEMS`                                   | Known external coding system identifiers                          |
| `HEALTHKITOS_CODE_SYSTEMS`                            | Project-local coding system identifiers                           |
| `getInternalCodeSystem(sourceSystem)`                 | Resolve a registered HealthKitOS system key to its URI            |
| `createInternalConcept(sourceSystem, code, display?)` | Preserve a local concept without asserting a standardized code    |
| `getUcumCode(unit)`                                   | Look up a supported source unit; returns `undefined` if unmapped  |
| `toFhirQuantity(value, unit)`                         | Construct a quantity without changing its numeric value           |
| `getVitalMapping(code)`                               | Look up the mapped vital code, source unit and component metadata |
| `mapVitalMeasurement(input)`                          | Map a MedMock vital measurement to intermediate terminology data  |
| `createBloodPressurePanelConcept()`                   | Construct the LOINC concept for the blood pressure panel          |

Public types include `FhirFakerOptions`, `FhirCoding`, `FhirCodeableConcept`, `FhirQuantity`,
`HealthKitOSCodeSystem`, `VitalMapping`, `VitalMeasurementInput` and `MappedVitalMeasurement`.
The datatype interfaces describe the subset emitted by the current helpers, not complete FHIR R4
resource or datatype definitions. `FhirFakerOptions` shares the existing MedMock seed, locale and
reference-date contract; the generator class is not yet implemented.

## Local Terminology

Original HealthKitOS concepts remain identifiable even when there is no verified standardized mapping.

```typescript
import { createInternalConcept } from '@healthkitos/fhir-faker';

const concept = createInternalConcept('healthkitos-condition', 'HK-CON-001', 'Hypertension');
```

The local URI identifies the HealthKitOS coding domain, and the original code and optional display
are preserved. No SNOMED CT mapping is asserted. The project-local URIs are identifiers, not live
FHIR terminology endpoints or published CodeSystem resources.

## Quantities

```typescript
import { toFhirQuantity } from '@healthkitos/fhir-faker';

const pressure = toFhirQuantity(120, 'mmHg');
const cellCount = toFhirQuantity(5.2, '10^9/L');
const dose = toFhirQuantity(25, 'microgram');
const inhalations = toFhirQuantity(2, 'puff');
```

Known source units receive the verified UCUM system and code. Unsupported units, such as `puff`,
retain their original text without a UCUM system or code. No numerical unit conversion or rounding
is performed. Non-finite values and empty units are rejected.

## Vital Signs

The versioned terminology dataset covers the nine MedMock clinical vital codes and a separate
blood pressure panel code. The vital-sign mapper adds the R4 profile coding alongside the original
HealthKitOS coding. Oxygen saturation uses the R4 vital-sign profile code; it does not assert a
specific measurement method.

Mappings are case-sensitive. Unknown vital codes and mismatched units are rejected by the dedicated
vital-sign mapper. Use the local-concept helper for unmapped concepts in other domains.

## Reproducibility

Terminology mapping is deterministic and does not consume random generator state, depend on the
system clock, mutate input records or require network access. The JSON dataset is included in the
compiled package.

See the [shared terminology specification](../../specs/datasets/fhir-terminology.md) for the
mapping contract, mapping version and fallback rules.

## Validation and Limitations

The current functions perform limited input checks. They do not validate complete FHIR resources,
profiles, value sets or clinical correctness. No claim of official FHIR conformance is made.
Standardized laboratory, condition, allergy, medication, procedure and vaccine concept mappings are
not included in this foundation. Known laboratory units can already be mapped by `toFhirQuantity`.

## Privacy and Disclaimer

HealthKitOS is intended for synthetic data generation, healthcare software development and testing.
It is not a clinical decision system, a real patient record system or a regulatory certification tool.
Do not use generated data for clinical care. Do not use real patient information in test fixtures.

## License

MIT for HealthKitOS code. See [third-party notices](./THIRD-PARTY-NOTICES.md) for FHIR, LOINC and UCUM
references and licensing information.
