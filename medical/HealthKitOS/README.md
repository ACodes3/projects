# HealthKitOS

> Build better healthcare software.

HealthKitOS is an open-source, modular developer toolkit
for healthcare software development, testing, synthetic
data generation, and data quality validation.

HealthKitOS provides deterministic, offline-capable tools
for generating and validating healthcare data without
requiring access to real patient records or external
healthcare services.

## Packages

| Package                   | Description                                                                                | Status      |
| ------------------------- | ------------------------------------------------------------------------------------------ | ----------- |
| `@healthkitos/core`       | Shared random generation, identifier generation and calendar utilities                     | Implemented |
| `@healthkitos/medmock`    | Synthetic patient records, longitudinal clinical histories, validation and dataset exports | Implemented |
| `@healthkitos/fhir-faker` | Deterministic FHIR R4 fixtures, Bundles, validation and exports                            | Implemented |
| `@healthkitos/healthlint` | Healthcare data linting                                                                    | Implemented |

## Features

- TypeScript-first
- Privacy-first
- Offline-capable
- Deterministic data generation
- Modular architecture
- No mandatory external APIs
- Synthetic patient demographics
- Longitudinal clinical patient generation
- Configurable clinical profiles
- Interconnected healthcare records
- Modeled medication indications and allergy exclusions
- Longitudinal physical measurements and laboratory results
- Clinical documentation and patient timelines
- Structural and semantic validation
- JSON and relational CSV exports
- FHIR R4 resources, Bundles, offline validation and controlled invalid fixtures
- FHIR JSON and grouped NDJSON exports
- Language-independent data contracts and reference fixtures
- Future multi-language support

## HealthLint

HealthLint analyzes in-memory records, JSON, NDJSON and CSV using 46 built-in
rules across seven categories. It supports explicit MedMock CSV mappings,
selected FHIR R4 checks, reusable policies, custom synchronous rules, optional
quality scores and JSON, CSV, Markdown and text report exports.

- [HealthLint guide](packages/healthlint/README.md)
- [Public API](packages/healthlint/docs/API.md)
- [Usage and troubleshooting](packages/healthlint/docs/USAGE.md)
- [Algorithm specifications](specs/algorithms/healthlint-index.md)
- [End-to-end acceptance](specs/algorithms/healthlint-acceptance.md)

HealthLint checks configured data contracts, not clinical safety or full FHIR
conformance. It is a private workspace package, not a published npm release.

## FHIR Faker

FHIR Faker converts synthetic MedMock records into linked HL7 FHIR R4 (4.0.1) resources. It supports
independent fixtures, full clinical histories and populations, five Bundle workflows, offline
validation, controlled negative fixtures and JSON/NDJSON exports.

After `pnpm install` and `pnpm build`, run this from the repository root:

```sh
node --input-type=module -e "import { FhirFaker, validateFHIRDataset } from './packages/fhir-faker/dist/index.js'; const faker = new FhirFaker({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' }); console.log(validateFHIRDataset(faker.clinicalPatient().resources));"
```

- [FHIR Faker guide](packages/fhir-faker/README.md)
- [Public API reference](packages/fhir-faker/docs/API.md)
- [Architecture](packages/fhir-faker/docs/ARCHITECTURE.md)
- [Integration recipes and troubleshooting](packages/fhir-faker/docs/USAGE.md)
- [End-to-end acceptance](specs/acceptance/fhir-end-to-end.md)
- [Development changelog](packages/fhir-faker/CHANGELOG.md)
- [Documentation verification runner](specs/acceptance/fhir-documentation.mjs)

FHIR Faker validates its generated subset, not arbitrary FHIR profiles or official conformance.
All packages remain private workspace packages; npm release and feature-branch integration are
separate milestones.

## MedMock

MedMock is the synthetic healthcare data generation package
of HealthKitOS.

It supports both individual healthcare fixtures and
longitudinal clinical patient records.

### Individual Healthcare Fixtures

Generate patient demographics, addresses, contact
information, encounters, conditions, allergies,
medications and observations independently.

The fixture API is intended for component testing,
database population, application development and
structural data validation.

### Longitudinal Clinical Patient Records

The clinical generation API produces interconnected
medical histories with modeled relationships between:

- Patient demographics and age
- Physical measurements and body mass index
- Medical conditions and symptoms
- Allergies and medication exclusions
- Medication indications and treatment durations
- Encounters and follow-up visits
- Vital signs and laboratory results
- Procedures and immunizations
- Family and social history
- SOAP clinical notes
- Chronological patient timelines

Clinical records are generated internally. Callers do not
need to construct an initial medical history, physical
profile or treatment plan.

### Quick Start

```typescript
import {
  MedMock,
  validateClinicalPatient,
  exportClinicalPatientJSON,
  exportClinicalPatientCSV,
} from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();

const validation = validateClinicalPatient(record);

if (!validation.valid) {
  throw new Error(JSON.stringify(validation.issues));
}

const json = exportClinicalPatientJSON(record);
const csv = exportClinicalPatientCSV(record);

console.log(json);
console.log(csv.patients);
console.log(csv.medications);
console.log(csv.laboratoryResults);
console.log(csv.timelineEvents);
```

The same seed, locale, reference date, generation options
and sequence of API calls reproduce the same results
within a compatible library version.

Calling `mock.reset()` restores the initial random
generator state.

### Clinical Profiles

| Profile        | Description                                              |
| -------------- | -------------------------------------------------------- |
| `general`      | General-purpose longitudinal clinical patient generation |
| `healthy`      | Patients without diagnosed conditions                    |
| `chronic-care` | Patients with modeled chronic or episodic conditions     |
| `acute-care`   | Patients with at least one modeled acute condition       |

Age bounds, history duration, explicit condition codes,
allergy codes, routine visit intervals and immunization
generation can be configured.

### Validation and Exports

MedMock provides separate validation and serialization
functions for fixture datasets and longitudinal
clinical patient records.

| Function                      | Purpose                                                 |
| ----------------------------- | ------------------------------------------------------- |
| `validateDataset()`           | Validate fixture scenario datasets                      |
| `exportJSON()`                | Serialize fixture scenario datasets                     |
| `exportCSV()`                 | Export fixture scenario datasets as six CSV tables      |
| `validateClinicalPatient()`   | Validate a longitudinal clinical patient record         |
| `exportClinicalPatientJSON()` | Serialize a complete clinical patient record            |
| `exportClinicalPatientCSV()`  | Export a clinical patient record as eighteen CSV tables |

For complete API documentation, configuration options,
clinical record structures and examples, see the
[MedMock documentation](packages/medmock/README.md).

## Development

### Requirements

- Node.js 22 or newer
- pnpm

### Installation

Clone the HealthKitOS repository, enter the repository
root and install the workspace dependencies.

```sh
pnpm install
```

HealthKitOS currently uses a local pnpm workspace.
The implemented packages are private workspace packages
and are not documented as publicly published npm releases.

### Commands

Build the workspace:

```sh
pnpm build
```

Run automated tests:

```sh
pnpm test
```

Run TypeScript checking:

```sh
pnpm typecheck
```

Run static analysis:

```sh
pnpm lint
```

Format source code and documentation:

```sh
pnpm format
```

Check formatting:

```sh
pnpm format:check
```

Run the complete quality verification pipeline:

```sh
pnpm check
```

### Local Execution

After building the workspace, run a clinical generation
example directly from the repository root using Node.js:

```sh
node --input-type=module -e "import { MedMock, validateClinicalPatient } from './packages/medmock/dist/index.js'; const mock = new MedMock({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' }); const record = mock.clinicalPatient(); console.log(JSON.stringify(record, null, 2)); console.log(validateClinicalPatient(record));"
```

This example uses the compiled local package and does not
require MedMock to be published to a package registry.

## Repository Specifications

HealthKitOS maintains language-independent specifications
and reference data in the repository.

| Directory             | Purpose                                                  |
| --------------------- | -------------------------------------------------------- |
| `specs/algorithms/`   | Generation algorithms and behavioral specifications      |
| `specs/datasets/`     | Dataset definitions and localization specifications      |
| `specs/schemas/`      | JSON Schema data contracts                               |
| `specs/test-vectors/` | Deterministic reference fixtures                         |
| `specs/acceptance/`   | Standalone functional and documentation acceptance gates |

The clinical engine specification is maintained in
`specs/algorithms/clinical-engine.md`.

These specifications support consistent implementation
behavior and future language ports.

## Roadmap

- [x] Project initialization
- [x] TypeScript workspace
- [x] Core utilities
- [x] MedMock
- [x] FHIR Faker
- [x] HealthLint
- [ ] Interactive playground
- [ ] Additional programming languages

## Disclaimer

HealthKitOS is intended for software development and
testing purposes only.

Generated data is synthetic and must not be used for
clinical decision-making. HealthKitOS does not certify
clinical accuracy or regulatory compliance.

Clinical relationships, medication exclusions,
laboratory reference intervals, treatment responses
and immunization schedules are simplified, versioned
synthetic models.

Successful validation indicates consistency with the
implemented data contracts and generation rules.
It does not establish medical correctness, comprehensive
medication safety or suitability for clinical practice.

Generated names may coincidentally resemble real people.
Generated addresses and contact information must not be
used for actual correspondence or communication.

## License

MIT
