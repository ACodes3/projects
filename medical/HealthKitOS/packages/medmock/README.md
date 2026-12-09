# @healthkitos/medmock

Deterministic synthetic healthcare data generation.

Part of the HealthKitOS ecosystem.

## Features

- Synthetic patient generation
- Reproducible seeded data
- Configurable patient age ranges
- Consistent birth dates and ages
- Bulk patient generation
- Configurable administrative gender
- Configurable patient record status
- Explicit patient reference dates
- Locale-aware synthetic address generation
- Optional patient addresses
- Standalone address generation
- Unique patient identifiers within generated batches
- Synthetic email generation
- Non-dialable phone placeholders
- Optional patient contact information
- Standalone contact generation
- Multilingual name datasets
- Extensible localization system
- Language-independent JSON datasets
- Offline generation
- TypeScript support
- Synthetic healthcare encounter generation
- Patient-linked medical records
- Configurable encounter types and statuses
- Chronologically consistent encounter dates
- Synthetic medical condition generation
- Shared condition terminology catalog
- Configurable condition codes and statuses
- Patient and encounter-linked conditions
- Chronologically consistent condition dates
- Synthetic medical condition generation
- Shared condition terminology catalog
- Configurable condition codes and statuses
- Patient and encounter-linked conditions
- Chronologically consistent condition dates
- Synthetic allergy and intolerance generation
- Shared allergy terminology catalog
- Configurable allergy categories and types
- Configurable allergy statuses and criticality
- Chronologically consistent allergy records
- Synthetic medication generation
- Shared medication terminology catalog
- Configurable medication statuses
- Patient, encounter and condition-linked medications
- Limited allergy catalog filtering
- Chronologically consistent medication dates
- Synthetic vital sign generation
- Synthetic laboratory observations
- Configurable measurement values
- Deterministic decimal precision
- Patient and encounter-linked observations
- Shared observation terminology catalog
- Complete synthetic healthcare dataset generation
- Configurable scenario generation
- Dataset-wide identifier uniqueness
- Interconnected medical records
- Deterministic patient journeys
- Complete JSON dataset exports
- Relational CSV dataset exports
- Configurable CSV delimiters
- Spreadsheet formula injection mitigation
- Filesystem-independent serialization
- Language-independent medical record schemas
- Complete scenario dataset schema
- Automated structural contract validation
- Versioned medical record reference fixtures
- Semantic dataset validation
- Dataset-wide reference integrity checks
- Chronological consistency validation
- Terminology catalog validation
- Structured validation reports

## Usage

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'en',
  referenceDate: '2026-01-01',
});

const patient = mock.patient({
  minAge: 18,
  maxAge: 65,
});

console.log(patient);

mock.reset();
```

## Patient Demographics

MedMock generates synthetic patient records with:

- Patient identifier
- Given name
- Family name
- Birth date
- Age
- Administrative gender
- Reference date
- Active status
- Synthetic data marker

### Configurable Demographics

```typescript
const patient = mock.patient({
  minAge: 18,
  maxAge: 65,
  administrativeGender: 'female',
  active: true,
});
```

### Administrative Gender

Supported values:

- male
- female
- other
- unknown

When no override is provided, a value is selected
using the seeded random generator.

The selection is intended for software testing
and is not representative of population statistics.

Names are generated independently of administrative
gender.

### Active Status

Patient records are active by default.

Set active to false to generate inactive records.

### Reference Date

Each generated record includes the reference date
used to calculate its age.

### Reproducibility

Changes to generation algorithms, random draw order
or datasets may affect generated sequences between
library versions.

## Synthetic Addresses

MedMock supports deterministic, locale-aware
synthetic address generation.

### Standalone Addresses

```typescript
const address = mock.address();

console.log(address);
```

### Patient Addresses

```typescript
const patient = mock.patient({
  includeAddress: true,
});
```

### Bulk Generation with Addresses

```typescript
const patients = mock.patients(1000, {
  minAge: 18,
  maxAge: 65,
  includeAddress: true,
});
```

### Behavior

- Addresses are optional in patient records.
- Disabled by default.
- Supports English and Slovenian formatting.
- Uses fictional street and city labels.
- Uses non-deliverable placeholder postal codes.
- Supports deterministic generation.
- Does not require external geographic services.

Generated addresses are intended for testing
and must not be used for postal correspondence.

They are not suitable for testing successful
real-world postal address validation.

## Synthetic Contact Information

MedMock generates deterministic synthetic contact
information without requiring real email addresses
or telephone numbers.

### Standalone Contact Generation

```typescript
const contact = mock.contact();

console.log(contact);
```

### Patient Contact Information

```typescript
const patient = mock.patient({
  includeContact: true,
});
```

### Complete Patient Demographics

```typescript
const patient = mock.patient({
  minAge: 18,
  maxAge: 65,
  administrativeGender: 'female',
  includeAddress: true,
  includeContact: true,
});

console.log(patient);
```

### Bulk Generation with Contact Information

```typescript
const patients = mock.patients(1000, {
  includeAddress: true,
  includeContact: true,
});
```

### Behavior

- Contact information is optional.
- Disabled by default.
- Supports synthetic email addresses.
- Supports non-dialable phone placeholders.
- Uses the reserved healthkitos.invalid domain.
- Supports deterministic generation.
- Requires no external services.

### Privacy and Limitations

Generated contact information must not be used
for actual communication.

Phone placeholders are not E.164 compliant.

Contact information is not guaranteed to be unique.

Contact formatting is currently independent
of the selected locale.

## Data Contracts

HealthKitOS provides language-independent JSON Schema
contracts using JSON Schema Draft 2020-12.

Schemas are maintained in the repository:

    specs/schemas/patient.schema.json
    specs/schemas/address.schema.json
    specs/schemas/contact.schema.json

Generated patient records are tested against these
schemas during development.

## Reference Fixtures

Versioned reference fixtures are maintained in:

    specs/test-vectors/medmock-patient.json

These fixtures establish reproducible generation
behavior across compatible implementations.

Changes to generation algorithms or dataset ordering
may affect reproducibility and must be documented.

JSON Schema validation checks record structure.
It does not establish clinical accuracy, semantic
consistency, or regulatory compliance.

## Bulk Patient Generation

Generate multiple synthetic patients in a single call.

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  referenceDate: '2026-01-01',
});

const patients = mock.patients(1000, {
  minAge: 18,
  maxAge: 65,
});

console.log(patients);
```

### Behavior

- Supports between 0 and 100,000 patients per call.
- Produces deterministic results.
- Ensures unique patient identifiers within each returned batch.
- Respects the supplied patient generation options.
- Returns an empty array when the count is zero.
- Throws RangeError for invalid counts.
- Throws an error if identifier collision retries are exhausted.

A zero-count call does not validate patient options
or advance the random generator.

Identifier uniqueness across separate batches
or MedMock instances is not guaranteed.

All generated records are synthetic.

## Supported Locales

| Locale | Language  | Status    |
| ------ | --------- | --------- |
| en     | English   | Supported |
| sl     | Slovenian | Supported |

English is the default locale.

### Localized Patient Generation

Generate synthetic patients using Slovenian names.

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-01-01',
});

const patient = mock.patient();

console.log(patient);
```

### Discovering Supported Locales

```typescript
import { SUPPORTED_LOCALES } from '@healthkitos/medmock';

console.log(SUPPORTED_LOCALES);

// ['en', 'sl']
```

Unsupported locale identifiers are rejected with
a RangeError.

### Locale Datasets

Locale datasets are stored as language-independent
UTF-8 JSON files.

Each dataset contains:

- Given names
- Family names

The localization architecture allows additional
languages to be introduced without changing
the patient generation engine.

Future HealthKitOS programming language
implementations can reuse the same datasets.

Additional locales are planned.

## Reproducibility

MedMock uses the deterministic random generation
engine provided by @healthkitos/core.

Reproducing the same records requires:

- The same seed
- The same locale
- The same reference date
- The same generation options
- The same sequence of method calls
- Compatible algorithm and dataset versions

The reset method restores the original random
generator state.

MedMock does not implicitly depend on the
current system time.

## Encounter Generation

MedMock generates synthetic healthcare encounters
linked to existing synthetic patients.

### Usage

```typescript
const patient = mock.patient();

const encounter = mock.encounter(patient, {
  type: 'inpatient',
  status: 'finished',
});

console.log(encounter);
```

### Supported Encounter Types

| Type       | Description                |
| ---------- | -------------------------- |
| outpatient | Outpatient visit           |
| inpatient  | Hospital admission         |
| emergency  | Emergency department visit |

### Supported Statuses

| Status      | Behavior                     |
| ----------- | ---------------------------- |
| finished    | Includes start and end dates |
| in-progress | Historical start date        |
| planned     | Future scheduled start date  |
| cancelled   | Historical scheduled date    |

The default status is finished.

When no type is supplied, MedMock selects one
using the seeded random generator.

### Chronological Consistency

- Encounters reference an existing synthetic patient.
- Encounters cannot precede the patient's birth.
- Finished encounters cannot end after the reference date.
- Planned encounters occur after the reference date.
- Unfinished encounters omit the end date.

### Limitations

Encounter generation uses simplified rules intended
for reproducible software testing.

Generated records are not clinically validated
or complete FHIR Encounter resources.

## Condition Generation

MedMock generates synthetic medical conditions
linked to patients and optionally to healthcare
encounters.

### Basic Usage

```typescript
const patient = mock.patient();

const condition = mock.condition(patient);

console.log(condition);
```

### Explicit Condition Selection

```typescript
const condition = mock.condition(patient, {
  code: 'HK-CON-001',
  clinicalStatus: 'active',
});
```

### Encounter-Linked Conditions

```typescript
const encounter = mock.encounter(patient, {
  type: 'inpatient',
  status: 'finished',
});

const condition = mock.condition(patient, {
  encounter,
  code: 'HK-CON-003',
  clinicalStatus: 'resolved',
});
```

### Supported Clinical Statuses

| Status   | Description                      |
| -------- | -------------------------------- |
| active   | Active condition                 |
| inactive | Inactive condition               |
| resolved | Condition with a resolution date |

The default clinical status is active.

### Condition Catalog

MedMock includes a shared JSON catalog containing
ten synthetic condition definitions.

All condition codes use the internal
healthkitos-condition code system.

These codes are not official ICD or SNOMED CT codes.

### Chronological Consistency

- Conditions cannot precede the patient's birth.
- Onset dates cannot follow recorded dates.
- Recorded dates cannot follow the reference date.
- Encounter-linked conditions reference the same patient.
- Recorded dates fall within the applicable encounter period.
- Resolved conditions include a resolution date.
- Planned and cancelled encounters cannot be linked.

### Limitations

Condition generation is intended for software testing.

Generated conditions are not selected according to
clinical eligibility, disease prevalence, patient
demographics, or medical guidelines.

Generated conditions must not be used for clinical
decision-making.

## Allergy and Intolerance Generation

MedMock generates synthetic allergy and intolerance
records linked to existing synthetic patients.

### Basic Usage

```typescript
const patient = mock.patient();

const allergy = mock.allergy(patient);

console.log(allergy);
```

### Explicit Substance Selection

```typescript
const allergy = mock.allergy(patient, {
  code: 'HK-ALG-001',
  clinicalStatus: 'active',
  criticality: 'high',
});
```

### Category and Type Filtering

```typescript
const allergy = mock.allergy(patient, {
  category: 'food',
  type: 'intolerance',
});
```

### Supported Types

- allergy
- intolerance

### Supported Categories

- food
- medication
- environment

### Supported Clinical Statuses

- active
- inactive
- resolved

The default clinical status is active.

### Supported Criticality Values

- low
- high
- unable-to-assess

The default criticality is unable-to-assess.

### Allergy Catalog

MedMock includes a shared JSON catalog containing
ten synthetic allergy and intolerance definitions.

All codes use the internal healthkitos-allergy
code system.

Catalog entries are simplified synthetic fixtures,
not official clinical terminology definitions.

### Chronological Consistency

- Allergy onset cannot precede patient birth.
- Onset cannot follow the recorded date.
- Recorded dates cannot follow the reference date.
- Resolved records include a resolution date.
- Resolution cannot precede the recorded date.

### Limitations

Generated allergy records are intended for
software development and testing only.

Allergy selection does not reflect medical
prevalence, clinical eligibility, or patient risk.

Criticality values are not medical assessments.

Generated records must not be used for clinical
decision-making.

## Medication Generation

MedMock generates synthetic medication records
linked to patients and optionally to healthcare
encounters and conditions.

### Basic Usage

```typescript
const patient = mock.patient();

const medication = mock.medication(patient);

console.log(medication);
```

### Explicit Medication Selection

```typescript
const medication = mock.medication(patient, {
  code: 'HK-MED-001',
  status: 'active',
});
```

### Linked Medical Records

```typescript
const encounter = mock.encounter(patient);

const condition = mock.condition(patient, {
  encounter,
});

const medication = mock.medication(patient, {
  encounter,
  condition,
});
```

### Allergy Fixture Filtering

```typescript
const allergy = mock.allergy(patient, {
  code: 'HK-ALG-001',
  clinicalStatus: 'active',
});

const medication = mock.medication(patient, {
  allergies: [allergy],
});
```

MedMock supports limited catalog-based exclusion
of medications using supplied active allergy codes.

This feature is intended for synthetic scenario
generation and software testing only.

It is not a clinical medication safety checker.

### Supported Statuses

- active
- completed
- stopped
- cancelled
- on-hold

The default status is active.

Completed and stopped records include an end date.

### Medication Catalog

MedMock includes ten synthetic medication definitions.

All codes use the internal healthkitos-medication
code system.

### Chronological Consistency

- Medication records cannot precede patient birth.
- Authored dates cannot follow the reference date.
- Encounter-linked authored dates fall within the
  applicable encounter period.
- Condition-linked authored dates cannot precede
  condition documentation.
- Related records must reference the same patient.
- Medication end dates cannot precede authored dates.

### Limitations

Medication selection is not based on clinical
eligibility or prescribing guidelines.

A condition reference does not imply that the
selected medication is an appropriate treatment.

MedMock does not generate dosage instructions.

Generated medication records must not be used
for clinical decision-making.

## Observation Generation

MedMock generates synthetic numeric observations,
including vital signs and laboratory measurements.

### Basic Usage

```typescript
const patient = mock.patient();

const observation = mock.observation(patient);

console.log(observation);
```

### Explicit Observation Selection

```typescript
const observation = mock.observation(patient, {
  code: 'HK-OBS-001',
});
```

### Category Filtering

```typescript
const observation = mock.observation(patient, {
  category: 'laboratory',
});
```

### Encounter-Linked Observations

```typescript
const encounter = mock.encounter(patient);

const observation = mock.observation(patient, {
  encounter,
  code: 'HK-OBS-004',
});
```

### Custom Measurement Values

```typescript
const observation = mock.observation(patient, {
  code: 'HK-OBS-001',
  value: 85,
});
```

Explicit values require an observation code.

Custom values may intentionally fall outside
catalog ranges for validation testing.

### Supported Observations

| Code       | Measurement              | Unit        |
| ---------- | ------------------------ | ----------- |
| HK-OBS-001 | Heart rate               | bpm         |
| HK-OBS-002 | Systolic blood pressure  | mmHg        |
| HK-OBS-003 | Diastolic blood pressure | mmHg        |
| HK-OBS-004 | Body temperature         | °C          |
| HK-OBS-005 | Oxygen saturation        | %           |
| HK-OBS-006 | Respiratory rate         | breaths/min |
| HK-OBS-007 | Body weight              | kg          |
| HK-OBS-008 | Body height              | cm          |
| HK-OBS-009 | Blood glucose            | mmol/L      |

### Supported Statuses

- preliminary
- final
- amended

The default status is final.

### Numeric Precision

Generated measurements use deterministic integer
sampling and decimal scaling.

### Chronological Consistency

- Observations cannot precede patient birth.
- Observations cannot follow the reference date.
- Encounter-linked observations reference the
  same patient.
- Effective dates fall within the applicable
  encounter period.

### Limitations

Generated measurement ranges are synthetic test
ranges rather than clinical reference intervals.

Values are not adjusted for patient demographics
or medical conditions.

Blood pressure components are generated independently.

Generated observations are intended for software
testing and must not be used for clinical
decision-making.

## Scenario Generation

MedMock generates complete interconnected
synthetic healthcare datasets.

### Usage

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-01-01',
});

const dataset = mock.scenario({
  patientCount: 1000,
  encountersPerPatient: 3,
  conditionsPerPatient: 2,
  allergiesPerPatient: 1,
  medicationsPerPatient: 2,
  observationsPerEncounter: 5,
  includeAddress: true,
  includeContact: true,
});

console.log(dataset);
```

### Dataset Collections

- Patients
- Encounters
- Conditions
- Allergies
- Medications
- Observations

### Configuration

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

### Behavior

- Deterministic scenario generation.
- Configurable record counts.
- Unique identifiers within each returned dataset.
- Consistent patient and encounter references.
- Limited allergy catalog filtering.
- Optional patient addresses and contact details.
- Support for empty and patient-only datasets.
- Maximum 100,000 top-level records per scenario.

### Limitations

Scenario generation is performed in memory.

Identifier uniqueness across separate datasets
is not guaranteed.

Generated medical records are not clinically
coordinated or validated.

Scenarios are intended for software testing,
not clinical decision-making.

## Dataset Exports

MedMock supports JSON and CSV exports for complete
synthetic healthcare datasets.

Export functions return strings without requiring
filesystem access or external services.

### JSON Export

```typescript
import { MedMock, exportJSON } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  referenceDate: '2026-01-01',
});

const dataset = mock.scenario({
  patientCount: 1000,
});

const json = exportJSON(dataset);

console.log(json);
```

### Compact JSON

```typescript
const json = exportJSON(dataset, {
  pretty: false,
});
```

### CSV Export

```typescript
import { exportCSV } from '@healthkitos/medmock';

const csv = exportCSV(dataset);

console.log(csv.patients);
console.log(csv.encounters);
console.log(csv.conditions);
console.log(csv.allergies);
console.log(csv.medications);
console.log(csv.observations);
```

### Custom Delimiters

```typescript
const csv = exportCSV(dataset, {
  delimiter: ';',
});
```

Supported delimiters include commas,
semicolons and tabs.

### CSV Behavior

- Stable column ordering.
- Header rows for empty collections.
- CRLF record separators.
- Proper delimiter and quote escaping.
- UTF-8 compatible text.
- JSON-encoded nested objects.
- Spreadsheet formula protection enabled by default.

### Writing Files in Node.js

```typescript
import { writeFileSync } from 'node:fs';

import { exportJSON, exportCSV } from '@healthkitos/medmock';

writeFileSync('dataset.json', exportJSON(dataset), 'utf8');

const csv = exportCSV(dataset);

for (const [name, content] of Object.entries(csv)) {
  writeFileSync(`${name}.csv`, content, 'utf8');
}
```

### Spreadsheet Protection

CSV exports prefix potentially formula-like
string values with an apostrophe by default.

This reduces spreadsheet formula injection risks
but is not a universal security guarantee.

For trusted machine-to-machine imports:

```typescript
const csv = exportCSV(dataset, {
  spreadsheetSafe: false,
});
```

### Reproducibility

Exporting records does not advance the random
generator or modify the original dataset.

### Limitations

CSV exports do not preserve native nested types.

Addresses and contacts are stored as JSON strings.

Use JSON when preserving complete record
structures is required.

## Medical Record Contracts

MedMock provides language-independent JSON Schema
contracts using JSON Schema Draft 2020-12.

### Available Schemas

- Patient
- Address
- Contact
- Encounter
- Condition
- Allergy
- Medication
- Observation
- Scenario dataset

All schemas are maintained in:

    specs/schemas/

The scenario schema references the individual
medical record schemas.

### Structural Validation

Schemas validate:

- Required properties
- Supported identifiers
- Supported statuses and terminology codes
- Synthetic markers
- Numeric observation values
- Status-dependent optional properties
- Dataset collection structure

JSON Schema validation does not establish
clinical correctness, chronological consistency,
or cross-record reference integrity.

### Medical Reference Fixtures

Versioned reference fixtures are maintained in:

    specs/test-vectors/medmock-patient.json
    specs/test-vectors/medmock-medical-records.json

Reference fixtures establish reproducible
generation behavior across compatible
implementations.

Changes to generation algorithms or catalog
ordering may affect reproducibility and must
be documented.

Generated records are intended for software
development and testing, not clinical use.

## Semantic Dataset Validation

MedMock provides semantic validation for
interconnected synthetic healthcare datasets.

### Usage

```typescript
import { MedMock, validateDataset } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  referenceDate: '2026-01-01',
});

const dataset = mock.scenario({
  patientCount: 1000,
});

const report = validateDataset(dataset);

console.log(report.valid);
console.log(report.issues);
```

### Validation Rules

- Dataset-wide identifier uniqueness.
- Patient reference integrity.
- Encounter reference integrity.
- Condition reference integrity.
- Cross-patient reference detection.
- Calendar date validity.
- Chronological consistency.
- Patient age consistency.
- Status-dependent date requirements.
- Terminology catalog consistency.
- Finite observation values.
- Limited allergy fixture conflict detection.

### Validation Reports

Validation returns a report containing:

- valid
- issues

Each issue contains:

- code
- collection
- recordId
- field
- message

The validator collects multiple issues without
modifying the source dataset.

### Structural and Semantic Validation

JSON Schema validation checks record structure.

Semantic validation checks relationships and
consistency between records.

Semantic validation expects a structurally
valid ScenarioDataset.

### Reproducibility

Validation does not consume random values.

Equivalent datasets produce equivalent reports.

### Limitations

Validation does not establish clinical accuracy,
medication safety or regulatory compliance.

Allergy conflict detection is limited to explicit
internal catalog exclusion rules.

Generated data and validation reports are intended
for software development and testing only.

## Roadmap

### Patient Generation

- [x] Basic patient demographics
- [x] Administrative gender
- [x] Active and inactive records
- [x] Explicit reference dates
- [x] Configurable age ranges
- [x] Bulk patient generation
- [x] Batch identifier uniqueness
- [ ] Extended patient demographics
- [x] Patient contact details
- [x] Patient addresses
- [x] Language-independent patient schemas
- [x] Shared patient reference test vectors

### Localization

- [x] English locale
- [x] Slovenian locale
- [x] Locale registry
- [x] Language-independent JSON datasets
- [ ] Additional locales
- [ ] Custom locale datasets

### Medical Records

- [x] Encounters
- [x] Conditions
- [x] Allergies
- [x] Medications
- [x] Observations

### Developer Tools

- [x] Scenario-based generation
- [x] JSON exports
- [x] CSV exports
- [ ] Language-independent patient schemas
- [ ] Shared patient reference test vectors
- [ ] Interactive playground
- [ ] First npm release

## Privacy

MedMock generates synthetic records locally.

- No real patient records are required.
- No external API services are required.
- No API keys are required.
- No AI services are required.

Locale datasets contain independent sample names,
not actual patient records.

## Disclaimer

All generated records are synthetic and intended
for software development and testing only.

Names may coincidentally match real individuals.

Generated identifiers are not guaranteed globally
unique and must not be used as real patient
identifiers.

Generated records must not be used for clinical
decision-making.

MedMock does not certify clinical accuracy
or regulatory compliance.

## Status

Early development. Not yet published to npm.

## License

MIT
