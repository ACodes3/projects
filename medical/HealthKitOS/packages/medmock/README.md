# @healthkitos/medmock

Deterministic synthetic healthcare data generation.

Part of the HealthKitOS ecosystem.

## Overview

MedMock is a TypeScript library for generating synthetic
healthcare records, interconnected medical datasets and
longitudinal clinical patient histories.

It provides two complementary generation approaches:

| Approach                      | Public API                                                           | Intended purpose                                                                         |
| ----------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Individual fixtures           | `mock.patient()`, `mock.encounter()` and other individual generators | Component testing and configurable medical fixtures                                      |
| Fixture datasets              | `mock.scenario(options)`                                             | Database population, integration testing and bulk healthcare datasets                    |
| Longitudinal clinical records | `mock.clinicalPatient(options)`                                      | Coordinated medical histories, clinical application development and longitudinal testing |

All generation is deterministic when the seed, locale,
reference date, generation options, method call sequence
and library version remain unchanged.

All generated records are synthetic and intended exclusively
for healthcare software development and testing.

MedMock is not a clinical decision support system,
a prescribing engine, a diagnostic system or a medically
validated patient simulator.

## Features

### Patient Demographics

- Synthetic patient generation
- Reproducible seeded data
- Configurable patient age ranges
- Consistent birth dates and ages
- Bulk patient generation
- Configurable administrative gender
- Name-to-gender alignment in clinical patient generation
- Configurable patient record status in fixture generation
- Explicit patient reference dates
- Locale-aware synthetic address generation
- Optional addresses in individual patient fixtures
- Standalone address generation
- Unique patient identifiers within generated batches
- Synthetic email generation
- Non-dialable phone placeholders
- Optional contact information in individual patient fixtures
- Standalone contact generation
- Multilingual name datasets
- Extensible localization system
- Language-independent JSON datasets
- Offline generation
- TypeScript support

### Individual Medical Records

- Synthetic healthcare encounter generation
- Patient-linked medical records
- Configurable encounter types and statuses
- Chronologically consistent encounter dates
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

### Longitudinal Clinical Records

- Complete clinical patient generation through a single method
- Internally generated patient demographics and medical history
- Configurable clinical profiles
- Configurable longitudinal history duration
- Age-dependent clinical generation
- Explicit condition and allergy selection
- Versioned clinical generation rules
- Age-dependent physical measurements
- Consistent adult height across longitudinal measurements
- Modeled pediatric growth
- Longitudinal body weight tracking
- Calculated body mass index
- Acute, chronic and episodic medical conditions
- Condition-dependent symptoms
- Modeled medication indications
- Structured medication dosage information
- Medication treatment durations
- Medication review dates
- Medication-allergy exclusion rules
- Modeled vaccine-allergy exclusion rules
- Coordinated encounter scheduling
- Condition-dependent follow-up appointments
- Coordinated vital measurement sets
- Paired systolic and diastolic blood pressure
- Laboratory panels and individual analyte results
- Modeled laboratory reference intervals
- Correlated laboratory measurements
- Modeled laboratory treatment responses
- Diagnostic, therapeutic, surgical and preventive procedures
- Age-dependent immunization generation
- Synthetic family medical history
- Synthetic social history
- Smoking exposure and pack-year calculations
- SOAP clinical documentation
- Chronologically ordered patient timelines
- Cross-record identifier and reference consistency

### Developer Tools

- Complete synthetic healthcare dataset generation
- Configurable fixture scenario generation
- Dataset-wide identifier uniqueness
- Interconnected medical records
- Deterministic patient journeys
- Complete JSON dataset exports
- Relational CSV dataset exports
- Eighteen-table clinical CSV exports
- Configurable CSV delimiters
- Spreadsheet formula injection mitigation
- Filesystem-independent serialization
- Language-independent medical record schemas
- Complete fixture scenario dataset schema
- Automated structural contract validation
- Versioned medical record reference fixtures
- Semantic fixture dataset validation
- Clinical patient validation
- Dataset-wide reference integrity checks
- Chronological consistency validation
- Terminology catalog validation
- Physical measurement consistency validation
- Medication indication validation
- Allergy conflict detection
- Laboratory correlation validation
- Clinical note reference validation
- Timeline integrity validation
- Structured validation reports

## Development Setup

### Requirements

- Node.js 22 or newer
- pnpm

MedMock is currently a private HealthKitOS workspace
package.

It is not yet published to the public npm registry.

From the HealthKitOS repository root:

```sh
pnpm install
pnpm build
pnpm test
```

Run the complete workspace verification pipeline:

```sh
pnpm check
```

Additional development commands:

```sh
pnpm lint
pnpm typecheck
pnpm format
pnpm format:check
```

MedMock depends on the shared `@healthkitos/core`
workspace package.

Generation, validation and serialization do not require
external APIs, network access or filesystem access.

## Quick Start

Generate a complete longitudinal synthetic clinical
patient using the public MedMock API.

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();

console.log(record);
```

The returned record includes demographics, physical
measurements, medical conditions, allergies, medications,
encounters, vital signs, laboratory panels, procedures,
immunizations, family history, social history, clinical
notes and a chronological timeline.

No externally supplied patient state is required.

Individual collections may be empty when the generated
clinical history does not require the corresponding
medical records.

For example, a patient may have no recorded allergies
or may not require medication treatment.

### Running Directly from the Repository

After executing `pnpm build`, the compiled implementation
can be imported directly from the repository root.

```sh
node --input-type=module -e "import { MedMock } from './packages/medmock/dist/index.js'; const mock = new MedMock({ seed: 42, locale: 'sl', referenceDate: '2026-12-09' }); console.log(JSON.stringify(mock.clinicalPatient(), null, 2));"
```

This does not require a published npm package.

## Configuration

### Constructor Options

The `MedMock` constructor accepts a `MedMockOptions`
object.

```typescript
import { MedMock } from '@healthkitos/medmock';

import type { MedMockOptions } from '@healthkitos/medmock';

const options: MedMockOptions = {
  seed: 42,
  locale: 'en',
  referenceDate: '2026-12-09',
};

const mock = new MedMock(options);
```

| Option          | Type           | Default  | Description                                             |
| --------------- | -------------- | -------- | ------------------------------------------------------- |
| `seed`          | `number`       | Required | Unsigned 32-bit integer between 0 and 4,294,967,295     |
| `locale`        | `'en' \| 'sl'` | `'en'`   | Locale used for generated names and synthetic addresses |
| `referenceDate` | `string`       | Required | Valid calendar date in `YYYY-MM-DD` format              |

The reference date establishes the calendar context
for generated patient ages and medical records.

MedMock does not implicitly use the current system
date or time.

Invalid seeds, reference dates and unsupported locales
are rejected.

### Clinical Patient Options

The `clinicalPatient()` method accepts a
`ClinicalRecordOptions` object with an additional
optional administrative gender override.

Its public method signature is:

```typescript
clinicalPatient(
  options?: ClinicalRecordOptions &
    Pick<PatientOptions, 'administrativeGender'>
): GeneratedClinicalPatientRecord;
```

All clinical generation options are optional.

| Option                     | Type                               | Default                              | Description                                                                                                    |
| -------------------------- | ---------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `profile`                  | `ClinicalProfile`                  | `'general'`                          | Clinical generation profile                                                                                    |
| `minAge`                   | `number`                           | `0`                                  | Minimum requested patient age in completed years                                                               |
| `maxAge`                   | `number`                           | `100`                                | Maximum requested patient age in completed years; the default increases when the requested minimum exceeds 100 |
| `historyDays`              | `number`                           | `365`                                | Requested longitudinal history duration in days                                                                |
| `conditionCodes`           | `readonly ClinicalConditionCode[]` | Automatic selection                  | Explicit clinical conditions to generate                                                                       |
| `allergyCodes`             | `readonly string[]`                | Automatic selection                  | Explicit clinical allergies and intolerances to generate                                                       |
| `maxConditions`            | `number`                           | `3`, or the explicit condition count | Maximum number of generated conditions                                                                         |
| `includeImmunizations`     | `boolean`                          | `true`                               | Enable or disable immunization generation                                                                      |
| `routineVisitIntervalDays` | `number`                           | `180`                                | Interval between modeled routine visits                                                                        |
| `administrativeGender`     | `AdministrativeGender`             | Name-catalog alignment               | Explicit administrative gender override                                                                        |

### Configuration Constraints

- Age bounds must be integers between 0 and 120.
- Maximum age must not be less than minimum age.
- History duration must be an integer between 0 and 3,650 days.
- Routine visit intervals must be integers between 30 and 365 days.
- Maximum condition count must be between zero and the size of the clinical condition catalog.
- The current clinical condition catalog contains twelve definitions.
- Explicit condition codes must be recognized and unique.
- Explicit allergy codes must be recognized and unique.
- Explicit condition counts must not exceed `maxConditions`.
- Clinical profiles impose additional condition restrictions.
- Patient age must satisfy modeled condition and allergy eligibility.
- Requested inpatient conditions must fit within the requested history duration.
- `includeImmunizations` must be a boolean.
- Administrative gender overrides must use supported administrative gender values.

The generator may increase the effective minimum age
to satisfy the selected clinical profile or requested
conditions and allergies.

The `chronic-care` profile has a default minimum
eligible age of six years when conditions are selected
automatically.

The `acute-care` profile has a default minimum
eligible age of one year when conditions are selected
automatically.

Incompatible configurations are rejected.

Generation can also fail when an eligible patient
cannot be produced within the permitted generation
attempts.

### History Boundaries

The requested history duration determines the modeled
encounter history window.

The encounter history cannot begin before the
patient's birth.

The reference date is the endpoint of the generated
clinical record.

Allergy onset dates, historical smoking information
and other historical information may precede the
requested encounter history window.

A record generated with `historyDays: 365` represents
a modeled longitudinal encounter history with additional
historical information.

It is not necessarily a complete lifetime medical record.

### Administrative Gender

Supported administrative gender values:

- `male`
- `female`
- `other`
- `unknown`

Clinical patient generation aligns administrative
gender with the existing English and Slovenian
synthetic given-name catalogs by default.

An explicit override takes precedence over this
alignment.

```typescript
const record = mock.clinicalPatient({
  administrativeGender: 'female',
});
```

The override changes the administrative gender field.

It does not guarantee that the randomly selected given
name belongs to a particular name category.

Administrative gender is not a biological sex field
or a complete representation of a person's identity.

The name alignment behavior applies to the longitudinal
clinical generation API.

The original `patient()`, `patients()` and `scenario()`
fixture generation behavior remains unchanged.

### Clinical Addresses and Contacts

Clinical patient records always include synthetic
address and contact information.

The `includeAddress` and `includeContact` options
belong to individual patient and fixture scenario
generation.

They are not clinical patient generation options.

## Clinical Profiles

The exported `ClinicalProfile` type supports four
generation profiles.

| Profile        | Description                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `general`      | General-purpose clinical patient generation with automatically selected eligible conditions unless explicitly configured |
| `healthy`      | Clinical patient generation without diagnosed conditions                                                                 |
| `chronic-care` | Clinical patient generation with chronic or episodic conditions                                                          |
| `acute-care`   | Clinical patient generation with at least one acute condition                                                            |

The profiles describe synthetic generation behavior.

They are not clinical classifications of real patients.

### General Profile

```typescript
const record = mock.clinicalPatient({
  profile: 'general',
  minAge: 18,
  maxAge: 85,
  historyDays: 365,
});
```

The general profile is used when no profile is supplied.

### Healthy Profile

```typescript
const record = mock.clinicalPatient({
  profile: 'healthy',
  minAge: 18,
  maxAge: 40,
  historyDays: 365,
});
```

The healthy profile generates no diagnosed conditions.

It may still include allergies, family history,
preventive procedures, immunizations and routine
health assessments.

The healthy profile does not accept a non-empty
`conditionCodes` array.

### Chronic-Care Profile

```typescript
const record = mock.clinicalPatient({
  profile: 'chronic-care',
  minAge: 40,
  maxAge: 85,
  historyDays: 730,
  maxConditions: 3,
});
```

The chronic-care profile selects modeled non-acute
conditions.

The selected conditions may generate long-term
medication treatment, follow-up encounters,
laboratory monitoring and clinical notes.

Explicit acute conditions are not permitted in
this profile.

### Acute-Care Profile

```typescript
const record = mock.clinicalPatient({
  profile: 'acute-care',
  minAge: 18,
  maxAge: 65,
  historyDays: 365,
});
```

The acute-care profile includes at least one modeled
acute condition.

Depending on the selected condition, the generated
record may include acute illness encounters,
time-limited treatments, procedures, inpatient
encounters and recovery reviews.

### Elderly Patients

Elderly patient generation uses age constraints.

There is no separate `elderly` clinical profile.

```typescript
const record = mock.clinicalPatient({
  profile: 'chronic-care',
  minAge: 65,
  maxAge: 95,
  historyDays: 1095,
});
```

### Pediatric Patients

Pediatric generation also uses age constraints.

```typescript
const record = mock.clinicalPatient({
  profile: 'general',
  minAge: 0,
  maxAge: 5,
  historyDays: 1825,
});
```

Pediatric records use modeled age-dependent growth,
vital measurements, clinical eligibility and
immunization scheduling.

### Disabling Immunizations

```typescript
const record = mock.clinicalPatient({
  includeImmunizations: false,
});
```

The `immunizations` collection remains present
in the returned record.

It contains an empty array when immunization
generation is disabled.

### Explicit Condition Selection

```typescript
const record = mock.clinicalPatient({
  profile: 'chronic-care',
  minAge: 45,
  maxAge: 80,
  historyDays: 730,
  conditionCodes: ['HK-CON-001', 'HK-CON-002'],
});
```

This configuration requests modeled hypertension
and type 2 diabetes.

Explicit condition selection remains subject to
profile compatibility, age eligibility and
history duration constraints.

### Explicit Allergy Selection

```typescript
const record = mock.clinicalPatient({
  profile: 'chronic-care',
  minAge: 30,
  maxAge: 55,
  historyDays: 730,
  conditionCodes: ['HK-CON-004'],
  allergyCodes: ['HK-ALG-007', 'HK-CALG-001'],
});
```

This configuration requests a modeled migraine
history with recorded ibuprofen intolerance and
paracetamol allergy.

Medication generation excludes the medications
identified by the corresponding clinical allergy
catalog entries.

A requested condition may remain without medication
treatment when no eligible modeled regimen remains.

### Explicitly Empty Allergy History

```typescript
const record = mock.clinicalPatient({
  allergyCodes: [],
});
```

Omitting `allergyCodes` enables automatic allergy
generation.

Providing an empty array explicitly requests no
generated allergy records.

### Custom Routine Visit Interval

```typescript
const record = mock.clinicalPatient({
  historyDays: 730,
  routineVisitIntervalDays: 90,
});
```

Condition-specific follow-ups, acute illness visits,
procedures and immunization encounters may introduce
additional encounters independently of the routine
visit interval.

## Generated Clinical Record Schema

The `clinicalPatient()` method returns a
`GeneratedClinicalPatientRecord`.

This type extends the exported
`ClinicalPatientRecord` model with extended
social history information.

The current record contains seventeen top-level
properties: fourteen clinical data components
and three metadata properties.

### Clinical Data Components

| Property           | Type                     | Description                                                                       |
| ------------------ | ------------------------ | --------------------------------------------------------------------------------- |
| `patient`          | `SyntheticPatientRecord` | Patient demographics, address, contact information and reference date             |
| `physicalProfile`  | `PhysicalProfile`        | Baseline physical measurements and longitudinal snapshots                         |
| `conditions`       | `ClinicalCondition[]`    | Medical conditions, symptoms, disease course, severity and clinical status        |
| `allergies`        | `ClinicalAllergy[]`      | Allergy and intolerance history, reactions and modeled exclusions                 |
| `medications`      | `ClinicalMedication[]`   | Condition-linked treatments, structured doses, treatment periods and review dates |
| `encounters`       | `ClinicalEncounter[]`    | Completed healthcare encounters, reasons, associated conditions and outcomes      |
| `observations`     | `ClinicalVital[]`        | Timestamped vital measurements grouped into measurement sets                      |
| `laboratoryPanels` | `ClinicalLabPanel[]`     | Laboratory panels, analyte results, reference intervals and interpretations       |
| `procedures`       | `ClinicalProcedure[]`    | Diagnostic, therapeutic, surgical and preventive procedures                       |
| `immunizations`    | `ClinicalImmunization[]` | Modeled vaccine administration history                                            |
| `familyHistory`    | `ClinicalFamilyHistory`  | Family medical history and relative condition onset ages                          |
| `socialHistory`    | `GeneratedSocialHistory` | Smoking, alcohol consumption, activity, occupation and living arrangements        |
| `clinicalNotes`    | `ClinicalNote[]`         | Structured SOAP clinical documentation and associated record references           |
| `timeline`         | `ClinicalTimeline`       | Ordered chronological events referencing the generated medical records            |

### Record Metadata

| Property      | Type              | Description                                     |
| ------------- | ----------------- | ----------------------------------------------- |
| `ruleVersion` | `string`          | Version of the clinical generation rule catalog |
| `profile`     | `ClinicalProfile` | Clinical generation profile used for the record |
| `synthetic`   | `true`            | Explicit synthetic data marker                  |

The current clinical rule catalog version is `1.0.0`.

Rule versions identify the modeled generation rules.

They do not represent clinical guideline versions
or medical certifications.

### TypeScript Usage

```typescript
import { MedMock } from '@healthkitos/medmock';

import type {
  ClinicalPatientRecord,
  GeneratedClinicalPatientRecord,
  ClinicalRecordOptions,
} from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const options: ClinicalRecordOptions = {
  profile: 'general',
  historyDays: 365,
};

const generated: GeneratedClinicalPatientRecord = mock.clinicalPatient(options);

const record: ClinicalPatientRecord = generated;

console.log(record.patient);
console.log(generated.socialHistory.packYears);
```

All clinical model types are exported through
the package's public entry point.

The presence of an exported type does not imply
the existence of a separate generation method.

For example, `ClinicalDataset` and
`ClinicalScenarioOptions` are exported models.

The current public API generates individual
longitudinal clinical records through
`mock.clinicalPatient()`.

It does not provide a separate clinical scenario
generation method.

## Clinical Correlations

Clinical patient generation uses a coordinated
generation engine instead of independently
sampling unrelated medical fixtures.

### Patient Demographics

Each clinical record begins with synthetic patient
demographics.

The patient's birth date, age and reference date
are consistent with the configured age range.

Synthetic address and contact information are
included automatically.

The patient identifier is used throughout the
associated medical records.

### Physical Profile

The physical profile contains:

- A physical profile identifier
- A patient identifier
- Baseline physical measurements
- Chronological physical measurement snapshots
- A synthetic data marker

Each physical measurement snapshot contains:

| Property   | Description                      |
| ---------- | -------------------------------- |
| `date`     | Calendar date of the measurement |
| `heightCm` | Height in centimeters            |
| `weightKg` | Weight in kilograms              |
| `bmi`      | Calculated body mass index       |

The baseline describes physical measurements
at the patient's reference date.

Longitudinal adult height remains consistent
once the modeled growth curve reaches maturity.

Pediatric patients and patients whose histories
cross developmental age boundaries may have
changing height according to the modeled growth
curve.

Body weight changes according to a bounded
longitudinal trend.

BMI is calculated as:

```text
BMI = weightKg / (heightCm / 100)^2
```

BMI values are rounded to one decimal place.

Corresponding height, weight and BMI observations
use the measurements from the physical profile.

Clinical generation does not independently
randomize these measurements at each encounter.

The physical model is simplified and is not
a clinical growth assessment system.

### Clinical Conditions

Clinical conditions include the individual
medical condition fixture fields together with:

- Disease course
- Modeled phenotype
- Severity
- Symptoms
- Diagnosis encounter references

Supported disease courses:

- `acute`
- `chronic`
- `episodic`

Condition selection uses modeled age eligibility,
physical measurements, family history, smoking
history and other generation rules.

Conditions influence treatment selection,
encounter scheduling, laboratory monitoring,
vital measurement targets and clinical notes.

Acute conditions may have modeled resolution dates.

Chronic conditions may remain active throughout
the generated clinical history.

### Clinical Condition Catalog

| Code          | Condition                               |
| ------------- | --------------------------------------- |
| `HK-CON-001`  | Hypertension                            |
| `HK-CON-002`  | Type 2 diabetes mellitus                |
| `HK-CON-003`  | Asthma                                  |
| `HK-CON-004`  | Migraine                                |
| `HK-CON-005`  | Osteoarthritis                          |
| `HK-CON-006`  | Hypothyroidism                          |
| `HK-CON-007`  | Iron deficiency anemia                  |
| `HK-CON-008`  | Allergic rhinitis                       |
| `HK-CON-009`  | Gastroesophageal reflux disease         |
| `HK-CON-010`  | Acute upper respiratory tract infection |
| `HK-CCON-001` | Appendicitis                            |
| `HK-CCON-002` | Hyperlipidemia                          |

The clinical condition catalog extends the
individual condition fixture catalog.

All condition codes use the internal
`healthkitos-condition` code system.

These codes are not official ICD or SNOMED CT codes.

The catalog is maintained in:

```text
packages/medmock/src/datasets/clinical-rules.ts
```

### Clinical Allergies

Clinical allergy records include:

- Allergy or intolerance identifier
- Patient reference
- Substance code
- Substance display name
- Category
- Allergy or intolerance type
- Clinical status
- Criticality
- Reaction descriptions
- Modeled severity
- Onset and recorded dates
- Excluded medication codes
- Excluded vaccine codes
- Synthetic data marker

Automatic allergy generation is age-dependent.

A generated patient may have zero, one or multiple
allergy records.

The generation probabilities are synthetic and
are not intended to reproduce real population
allergy prevalence.

### Clinical Allergy Catalog

| Code          | Substance or modeled reaction         |
| ------------- | ------------------------------------- |
| `HK-ALG-001`  | Penicillin                            |
| `HK-ALG-002`  | Peanuts                               |
| `HK-ALG-003`  | Latex                                 |
| `HK-ALG-004`  | Pollen                                |
| `HK-ALG-005`  | Shellfish                             |
| `HK-ALG-006`  | Lactose                               |
| `HK-ALG-007`  | Ibuprofen                             |
| `HK-ALG-008`  | Bee venom                             |
| `HK-ALG-009`  | Eggs                                  |
| `HK-ALG-010`  | Tree nuts                             |
| `HK-CALG-001` | Paracetamol                           |
| `HK-CALG-002` | Cetirizine                            |
| `HK-CALG-003` | Budesonide                            |
| `HK-CALG-004` | Previous hepatitis B vaccine reaction |

The previous hepatitis B vaccine reaction is available
through explicit allergy selection.

It is not part of the ordinary automatically selected
allergy pool.

### Clinical Medication Treatment

Clinical medication records reference their associated
patients, conditions and originating encounters.

Medication selection uses modeled:

- Condition indications
- Patient age eligibility
- Patient weight eligibility
- Explicit allergy exclusions
- Condition exclusions
- Medication compatibility constraints
- Treatment duration rules

Clinical medication records contain a structured
`dose` object.

| Property                   | Description                           |
| -------------------------- | ------------------------------------- |
| `amount`                   | Numeric dose amount                   |
| `unit`                     | Dose measurement unit                 |
| `route`                    | Modeled administration route          |
| `frequency`                | Modeled administration frequency      |
| `maxAdministrationsPerDay` | Maximum modeled daily administrations |
| `formulation`              | Medication formulation                |
| `administration`           | Synthetic administration instructions |

Additional treatment information includes:

| Property               | Description                                                                     |
| ---------------------- | ------------------------------------------------------------------------------- |
| `authoredDate`         | Medication initiation date                                                      |
| `endDate`              | Completion date when applicable                                                 |
| `intendedDurationDays` | Intended course duration, or `null` for treatment without a fixed course length |
| `indication`           | Associated modeled condition                                                    |
| `reviewDate`           | Recorded treatment review date, or `null`                                       |
| `status`               | Active or completed treatment status                                            |

Clinical medication doses are synthetic fixtures.

They must not be interpreted as prescribing
recommendations.

### Medication-Allergy Exclusions

Clinical medication generation considers the
`excludedMedicationCodes` recorded in the
patient's allergy history.

The modeled exclusion mechanism conservatively
avoids medications excluded by the recorded
allergy history.

A treatment may be omitted when no eligible
modeled alternative is available.

The clinical validator also checks generated
medications against recorded allergy exclusions.

For example:

```typescript
const record = mock.clinicalPatient();

const excludedCodes = new Set(
  record.allergies.flatMap((allergy) => allergy.excludedMedicationCodes),
);

const conflicts = record.medications.filter((medication) => excludedCodes.has(medication.code));

console.log(conflicts);
```

A consistent generated clinical record should
contain no conflicts under the implemented
catalog exclusion rules.

These exclusions do not represent a complete
drug interaction database, contraindication
database or clinical allergy assessment system.

### Clinical Encounters

Clinical encounters contain:

- Encounter identifier
- Patient identifier
- Encounter type
- Completed encounter status
- Start and end dates
- Primary encounter reason
- Additional encounter reasons
- Conditions addressed during the encounter
- Active conditions
- Presenting symptoms
- Modeled outcome

Supported clinical encounter reasons:

- `routine-review`
- `new-diagnosis`
- `condition-follow-up`
- `acute-illness`
- `recovery-review`
- `vaccination`

Clinical encounter scheduling coordinates
diagnosis appointments, routine visits,
treatment follow-ups, laboratory monitoring,
acute illness episodes and immunizations.

Overlapping modeled encounters are consolidated
by the clinical planning engine.

### Clinical Vital Observations

Clinical observations are timestamped vital
measurements linked to healthcare encounters.

Each coordinated measurement set is identified
by `measurementSetId`.

A complete generated vital measurement set contains
the following nine measurements:

| Code          | Measurement              | Unit        |
| ------------- | ------------------------ | ----------- |
| `HK-OBS-001`  | Heart rate               | bpm         |
| `HK-OBS-002`  | Systolic blood pressure  | mmHg        |
| `HK-OBS-003`  | Diastolic blood pressure | mmHg        |
| `HK-OBS-004`  | Body temperature         | °C          |
| `HK-OBS-005`  | Oxygen saturation        | %           |
| `HK-OBS-006`  | Respiratory rate         | breaths/min |
| `HK-OBS-007`  | Body weight              | kg          |
| `HK-OBS-008`  | Body height              | cm          |
| `HK-CVIT-001` | Body mass index          | kg/m²       |

Measurements within the same set share an encounter
reference and measurement timestamp.

Systolic and diastolic blood pressure are
generated as coordinated measurements.

Vital generation uses modeled relationships
with patient age, physical measurements,
smoking history and relevant conditions.

Laboratory analytes are stored separately in
`laboratoryPanels`.

### Clinical Laboratory Panels

Laboratory panels reference the associated patient,
encounter and relevant medical conditions.

Supported laboratory panel codes:

| Code        | Description               |
| ----------- | ------------------------- |
| `cbc`       | Complete blood count      |
| `metabolic` | Metabolic panel           |
| `lipids`    | Lipid panel               |
| `glycemic`  | Glycemic assessment panel |
| `thyroid`   | Thyroid panel             |
| `iron`      | Iron assessment panel     |

Each panel includes:

- Laboratory panel identifier
- Patient identifier
- Encounter identifier
- Associated condition identifiers
- Panel code
- Specimen collection timestamp
- Report timestamp
- Specimen type
- Fasting status
- Final result status
- Individual analyte results
- Synthetic data marker

Each individual laboratory result includes:

| Property               | Description                                       |
| ---------------------- | ------------------------------------------------- |
| `code`                 | Internal analyte code                             |
| `display`              | Analyte display name                              |
| `value`                | Numeric measurement                               |
| `unit`                 | Measurement unit                                  |
| `reference.low`        | Lower modeled reference limit                     |
| `reference.high`       | Upper modeled reference limit                     |
| `reference.unit`       | Reference interval unit                           |
| `reference.population` | Synthetic adult or pediatric reference population |
| `interpretation`       | Low, within-range or high interpretation          |

Supported result interpretations:

- `low`
- `within-range`
- `high`

Supported reference populations:

- `synthetic-adult`
- `synthetic-pediatric`

Laboratory interpretations are calculated from
the corresponding modeled reference intervals.

Laboratory reference intervals are simplified
synthetic definitions.

They do not replace laboratory-specific or
patient-specific clinical reference intervals.

### Longitudinal Laboratory Responses

Laboratory generation considers the modeled
condition history, treatment history and
follow-up timing.

For supported conditions, the engine produces
condition-dependent laboratory patterns and
modeled treatment responses.

Examples include:

- Thyroid laboratory changes associated with modeled hypothyroidism treatment
- Lipid laboratory changes associated with modeled hyperlipidemia treatment
- Glycemic laboratory changes associated with modeled diabetes treatment
- Blood count and iron-related changes associated with modeled iron deficiency anemia

Related analytes within supported panels are
generated using modeled mathematical correlations.

Treatment response generation includes variability.

It does not guarantee that measurements always
normalize or improve monotonically.

These responses are synthetic and are not
validated pharmacological or physiological
predictions.

### Clinical Procedures

Clinical procedure records include:

- Procedure identifier
- Patient reference
- Encounter reference
- Associated condition references
- Procedure code
- Procedure category
- Display name
- Performance timestamp
- Completion status
- Modeled outcome
- Body site
- Anesthesia classification
- Recorded complications
- Synthetic data marker

Supported procedure categories:

- `diagnostic`
- `therapeutic`
- `surgical`
- `preventive`

Supported procedure codes:

| Code                          | Description               |
| ----------------------------- | ------------------------- |
| `blood-draw`                  | Blood specimen collection |
| `bp-assessment`               | Blood pressure assessment |
| `spirometry`                  | Spirometry assessment     |
| `foot-exam`                   | Foot examination          |
| `joint-assessment`            | Joint assessment          |
| `physiotherapy-assessment`    | Physiotherapy assessment  |
| `neurological-exam`           | Neurological examination  |
| `abdominal-exam`              | Abdominal examination     |
| `nasal-exam`                  | Nasal examination         |
| `respiratory-exam`            | Respiratory examination   |
| `immunization-administration` | Vaccine administration    |
| `appendectomy`                | Appendectomy              |

Procedures are selected according to the
implemented encounter and condition rules.

Procedure outcomes are simplified synthetic
descriptions.

Generated procedures do not constitute medical
procedure instructions.

### Clinical Immunizations

Clinical immunizations use modeled age-dependent
eligibility and scheduling rules.

Supported vaccine codes:

| Code                    | Description                                                 |
| ----------------------- | ----------------------------------------------------------- |
| `influenza-inactivated` | Inactivated seasonal influenza vaccine                      |
| `hepatitis-b`           | Hepatitis B vaccine                                         |
| `mmr`                   | Measles, mumps and rubella vaccine                          |
| `dtap`                  | Diphtheria, tetanus and acellular pertussis vaccine         |
| `tdap`                  | Tetanus, diphtheria and acellular pertussis booster vaccine |
| `ipv`                   | Inactivated poliovirus vaccine                              |

Generated immunization records include:

- Vaccine identifier
- Patient reference
- Encounter reference
- Vaccine code
- Vaccine display name
- Administration timestamp
- Age in completed years at administration
- Age in completed months at administration
- Dose number
- Administration route
- Injection site
- Completion status

Vaccine generation considers modeled age eligibility,
clinical scheduling constraints and explicit vaccine
allergy exclusions.

The implemented immunization schedule is a synthetic
schedule.

It is not an official national immunization
schedule or an individualized vaccination
recommendation.

### Family Medical History

Family history contains a patient-linked family
history record and a collection of relative
medical history entries.

Supported relationship values:

- `mother`
- `father`
- `sibling`
- `maternal-grandparent`
- `paternal-grandparent`

Each entry contains:

- Relative relationship
- Clinical condition code
- Condition display name
- Modeled age at condition onset

Family history can influence synthetic condition
selection.

It does not calculate medically validated genetic
or familial disease risk.

An empty family history entry collection is permitted.

### Social History

Social history describes modeled patient lifestyle
and living circumstances.

| Property                     | Description                            |
| ---------------------------- | -------------------------------------- |
| `id`                         | Social history identifier              |
| `patientId`                  | Patient identifier                     |
| `recordedDate`               | Social history recording date          |
| `smokingStatus`              | Never, former or current smoker        |
| `cigarettesPerDay`           | Current daily cigarette consumption    |
| `historicalCigarettesPerDay` | Historical daily cigarette consumption |
| `smokingYears`               | Modeled smoking exposure duration      |
| `packYears`                  | Calculated smoking exposure            |
| `smokingStartedDate`         | Smoking initiation date, or `null`     |
| `smokingStoppedDate`         | Smoking cessation date, or `null`      |
| `alcoholUnitsPerWeek`        | Modeled weekly alcohol consumption     |
| `activityMinutesPerWeek`     | Modeled weekly physical activity       |
| `occupation`                 | Synthetic occupation description       |
| `livingArrangement`          | Modeled living arrangement             |
| `synthetic`                  | Synthetic data marker                  |

Supported smoking statuses:

- `never`
- `former`
- `current`

Supported living arrangements:

- `with-family`
- `alone`
- `shared-household`
- `assisted-living`

The extended `GeneratedSocialHistory` model adds
historical cigarette consumption and calculated
pack-years to the base `ClinicalSocialHistory`
model.

Pack-years are calculated using modeled historical
daily cigarette consumption and smoking duration.

```text
Pack-years = (historical cigarettes per day / 20) × exposure years
```

Smoking duration and pack-years are calculated
from the modeled smoking date interval and rounded
independently.

The displayed rounded smoking duration may therefore
not reproduce the exact pack-year calculation in
every case.

Former smokers have zero current daily cigarette
consumption while retaining historical exposure
information.

Social history generation is age-dependent.

The generated values are synthetic and are not
representative population statistics.

### SOAP Clinical Notes

Each generated clinical encounter has an associated
clinical note.

Notes are structured according to the SOAP format.

| Section    | Property     | Description                                                                                 |
| ---------- | ------------ | ------------------------------------------------------------------------------------------- |
| Subjective | `subjective` | Encounter reasons and presenting symptoms                                                   |
| Objective  | `objective`  | Recorded vital signs, laboratory results, procedures and immunizations                      |
| Assessment | `assessment` | Modeled condition status, laboratory findings and encounter outcome                         |
| Plan       | `plan`       | Treatment decisions, medication summaries, review information and modeled follow-up actions |

Clinical notes also contain:

- Note identifier
- Patient identifier
- Encounter identifier
- Author timestamp
- Modeled author role
- Condition identifiers
- Medication identifiers
- Observation identifiers
- Laboratory panel identifiers
- Procedure identifiers
- Immunization identifiers
- Synthetic data marker

Supported author roles:

- `physician`
- `nurse`

Clinical note generation references the records
associated with the encounter.

Laboratory assessment wording distinguishes singular
and plural results.

```text
1 laboratory result outside the modeled reference intervals.
```

```text
2 laboratory results outside the modeled reference intervals.
```

Medication summaries distinguish future or same-day
scheduled reviews from past review dates.

When an ongoing maintenance medication has a recorded
review date preceding the note date, its summary uses
wording such as:

```text
Ongoing maintenance therapy; review completed on 2026-05-02.
```

This statement reflects the modeled review history.

It is not evidence that a real medical review occurred.

Clinical notes are generated from deterministic
templates.

They are not generated by an external AI service.

### Clinical Timeline

The timeline contains chronological events
referencing generated medical records.

The `ClinicalTimeline` model contains:

- Timeline identifier
- Patient identifier
- Timeline start date
- Timeline end date
- Ordered timeline events
- Synthetic data marker

Each timeline event includes:

| Property      | Description                                   |
| ------------- | --------------------------------------------- |
| `date`        | Calendar date associated with the event       |
| `kind`        | Internal clinical timeline event kind         |
| `recordId`    | Identifier of the associated generated record |
| `encounterId` | Encounter reference when applicable           |

Timeline events represent modeled occurrences such as:

- Encounter start and completion
- Condition onset, documentation and resolution
- Allergy onset, documentation and resolution
- Medication initiation and completion
- Vital measurements
- Laboratory collection and reporting
- Procedures
- Immunizations
- Clinical note authorship
- Family history recording
- Social history recording
- Physical profile recording

Events are sorted by calendar date, deterministic
event-kind ordering and record identifiers.

Timeline ordering is not a timestamp-level reconstruction
of every event occurring within the same calendar day.

Timestamped clinical entities retain their own
individual measurement, performance, collection,
reporting or authorship timestamps.

## Clinical Patient Validation

MedMock provides the public
`validateClinicalPatient()` function for validating
longitudinal clinical patient records.

### Usage

```typescript
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();

const report = validateClinicalPatient(record);

console.log(report.valid);
console.log(report.issues);

if (!report.valid) {
  throw new Error(JSON.stringify(report.issues));
}
```

The validator accepts an unknown input value and
returns a structured `ClinicalValidationReport`.

Its public function signature is:

```typescript
validateClinicalPatient(
  input: unknown
): ClinicalValidationReport;
```

### Validation Rules

Clinical patient validation checks:

- Required clinical record sections
- Nested field structure and supported value types
- Synthetic record markers
- Patient age consistency
- Calendar date validity
- Identifier uniqueness
- Patient ownership consistency
- Encounter reference integrity
- Condition reference integrity
- Chronological consistency
- Encounter overlap
- Physical measurement consistency
- BMI calculations
- Modeled longitudinal growth and weight bounds
- Baseline physical measurement consistency
- Condition catalog consistency
- Clinical profile compatibility
- Medication indication consistency
- Modeled treatment eligibility
- Medication treatment duration consistency
- Recorded allergy exclusions
- Medication compatibility constraints represented in the model
- Vital measurement set completeness
- Systolic and diastolic blood pressure relationships
- Physical profile and vital measurement agreement
- Laboratory panel completeness
- Laboratory reference interval consistency
- Laboratory measurement unit consistency
- Laboratory result interpretation consistency
- Modeled laboratory correlations
- Procedure catalog and age eligibility
- Vaccine age and schedule eligibility
- Modeled vaccine allergy exclusions
- Clinical note reference integrity
- Encounter note and observation completeness
- Smoking exposure consistency
- Timeline completeness
- Timeline event ordering and references

### Validation Reports

The exported `ClinicalValidationReport` type
contains:

```typescript
interface ClinicalValidationReport {
  valid: boolean;
  issues: ClinicalValidationIssue[];
}
```

A successful validation report is:

```json
{
  "valid": true,
  "issues": []
}
```

Each validation issue contains:

| Property     | Description                             |
| ------------ | --------------------------------------- |
| `code`       | Machine-readable validation issue code  |
| `collection` | Associated clinical CSV collection name |
| `recordId`   | Associated record identifier            |
| `field`      | Field associated with the issue         |
| `message`    | Human-readable issue description        |

The validator collects structured issues for
detected inconsistencies.

Malformed record structures are rejected before
dependent semantic checks are performed.

### Validation Issue Codes

The exported `ClinicalValidationIssueCode` type
defines the following issue categories:

| Code                             | Description                                                         |
| -------------------------------- | ------------------------------------------------------------------- |
| `INVALID_STRUCTURE`              | Missing or incorrectly typed record structure                       |
| `DUPLICATE_ID`                   | Duplicate identifier                                                |
| `MISSING_REFERENCE`              | Missing related record                                              |
| `PATIENT_MISMATCH`               | Incorrect patient ownership                                         |
| `INVALID_DATE`                   | Invalid calendar date                                               |
| `INVALID_CHRONOLOGY`             | Inconsistent record chronology                                      |
| `AGE_MISMATCH`                   | Inconsistent patient age                                            |
| `INVALID_VALUE`                  | Invalid modeled field value                                         |
| `CATALOG_MISMATCH`               | Inconsistent catalog metadata                                       |
| `PHYSICAL_MISMATCH`              | Inconsistent physical measurements                                  |
| `MEDICATION_INDICATION_MISMATCH` | Inconsistent modeled medication indication or treatment eligibility |
| `ALLERGY_CONFLICT`               | Conflict with recorded modeled allergy exclusions                   |
| `VACCINE_AGE_MISMATCH`           | Inconsistent vaccine eligibility or administration age              |
| `VITAL_PAIR_MISMATCH`            | Inconsistent vital measurement set                                  |
| `LAB_CORRELATION_MISMATCH`       | Inconsistent modeled laboratory correlation                         |
| `NOTE_REFERENCE_MISMATCH`        | Inconsistent clinical note references                               |
| `TIMELINE_MISMATCH`              | Inconsistent timeline                                               |
| `RECORD_COMPLETENESS`            | Missing required related records                                    |
| `OVERLAPPING_ENCOUNTER`          | Overlapping encounter intervals                                     |

These are the issue codes defined by the public
clinical validation model.

Individual validator checks may report a more
general issue category, such as `INVALID_STRUCTURE`,
instead of a more specific date or value issue.

### Reproducibility

Clinical validation is deterministic.

It does not consume random values or modify the
input clinical record.

Equivalent records produce equivalent validation
reports.

### Validation Limitations

Successful validation establishes consistency
with the implemented synthetic generation rules.

It does not establish:

- Medical correctness
- Clinical diagnostic accuracy
- Comprehensive medication safety
- Comprehensive drug interaction detection
- Suitability for an individual patient
- Compliance with clinical guidelines
- Compliance with national immunization schedules
- Regulatory compliance
- Population-level medical realism

Clinical validation is intended for synthetic
healthcare software testing only.

## Clinical Patient Exports

MedMock provides JSON and relational CSV
serialization for longitudinal clinical patient
records.

The clinical exporters are separate from the
original fixture dataset exporters.

| Clinical export function      | Return type         |
| ----------------------------- | ------------------- |
| `exportClinicalPatientJSON()` | `string`            |
| `exportClinicalPatientCSV()`  | `ClinicalCSVExport` |

Both functions accept a `ClinicalPatientRecord`,
including records returned by `clinicalPatient()`.

Export functions serialize the supplied record.

They do not automatically generate a patient
or run clinical validation.

Validate the record separately before exporting
when validation is required.

### Clinical JSON Export

```typescript
import { MedMock, validateClinicalPatient, exportClinicalPatientJSON } from '@healthkitos/medmock';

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

console.log(json);
```

The JSON exporter serializes the complete clinical
record, preserving its nested structure.

Its public function signature is:

```typescript
exportClinicalPatientJSON(
  record: ClinicalPatientRecord,
  options?: JSONExportOptions
): string;
```

JSON export configuration:

| Option   | Type      | Default |
| -------- | --------- | ------- |
| `pretty` | `boolean` | `true`  |

The default output uses two-space indentation.

### Compact Clinical JSON

```typescript
const json = exportClinicalPatientJSON(record, {
  pretty: false,
});
```

Compact JSON contains the same serialized
record structure without indentation.

### Clinical CSV Export

```typescript
import { MedMock, exportClinicalPatientCSV } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'en',
  referenceDate: '2026-12-09',
});

const record = mock.clinicalPatient();

const csv = exportClinicalPatientCSV(record);

console.log(csv.patients);
console.log(csv.encounters);
console.log(csv.medications);
console.log(csv.laboratoryResults);
console.log(csv.timelineEvents);
```

The CSV exporter returns an object containing
eighteen CSV strings.

Its public function signature is:

```typescript
exportClinicalPatientCSV(
  record: ClinicalPatientRecord,
  options?: CSVExportOptions
): ClinicalCSVExport;
```

### Exported Clinical CSV Tables

| Table name             | Contents                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `patients`             | Demographics, flattened address and contact fields, clinical profile and rule metadata |
| `physicalProfiles`     | Physical profile identifiers and baseline measurements                                 |
| `physicalSnapshots`    | Longitudinal height, weight and BMI measurements                                       |
| `encounters`           | Healthcare encounters, reasons, linked conditions and outcomes                         |
| `conditions`           | Diagnoses, condition metadata, symptoms and disease chronology                         |
| `allergies`            | Allergies, intolerances, reactions and exclusion codes                                 |
| `medications`          | Treatments, condition references, flattened dosage fields and treatment dates          |
| `observations`         | Individual vital measurements and measurement set references                           |
| `laboratoryPanels`     | Laboratory panel metadata and associated references                                    |
| `laboratoryResults`    | Individual analyte results, units, flattened reference limits and interpretations      |
| `procedures`           | Clinical procedure records                                                             |
| `immunizations`        | Vaccine administration records                                                         |
| `familyHistory`        | Family history record metadata                                                         |
| `familyHistoryEntries` | Individual family condition history entries                                            |
| `socialHistory`        | Patient lifestyle and smoking exposure information                                     |
| `clinicalNotes`        | SOAP note contents and medical record references                                       |
| `timelines`            | Timeline identifiers and date boundaries                                               |
| `timelineEvents`       | Ordered individual timeline events                                                     |

Every exported table is available as a property
of the returned `ClinicalCSVExport` object.

### Accessing All Clinical CSV Tables

```typescript
const csv = exportClinicalPatientCSV(record);

console.log(csv.patients);
console.log(csv.physicalProfiles);
console.log(csv.physicalSnapshots);
console.log(csv.encounters);
console.log(csv.conditions);
console.log(csv.allergies);
console.log(csv.medications);
console.log(csv.observations);
console.log(csv.laboratoryPanels);
console.log(csv.laboratoryResults);
console.log(csv.procedures);
console.log(csv.immunizations);
console.log(csv.familyHistory);
console.log(csv.familyHistoryEntries);
console.log(csv.socialHistory);
console.log(csv.clinicalNotes);
console.log(csv.timelines);
console.log(csv.timelineEvents);
```

### Relational CSV Structure

The clinical exporter separates nested record
collections into related tables.

Examples of relationships include:

| Parent table       | Related table          | Relationship field  |
| ------------------ | ---------------------- | ------------------- |
| `patients`         | `encounters`           | `patientId`         |
| `physicalProfiles` | `physicalSnapshots`    | `physicalProfileId` |
| `encounters`       | `observations`         | `encounterId`       |
| `conditions`       | `medications`          | `conditionId`       |
| `laboratoryPanels` | `laboratoryResults`    | `panelId`           |
| `familyHistory`    | `familyHistoryEntries` | `familyHistoryId`   |
| `timelines`        | `timelineEvents`       | `timelineId`        |

Patient ownership is preserved through patient
identifiers.

Laboratory reference intervals and medication
dosage objects are flattened into individual
columns.

Family history entries include `entryNumber`.

Timeline events include `sequence`, preserving
the order of the original timeline.

Array-valued fields, including reference lists
and symptoms, are serialized as JSON strings
within CSV cells.

### Clinical CSV Configuration

| Option            | Type                 | Default | Description                                             |
| ----------------- | -------------------- | ------- | ------------------------------------------------------- |
| `delimiter`       | `',' \| ';' \| '\t'` | `','`   | CSV field delimiter                                     |
| `spreadsheetSafe` | `boolean`            | `true`  | Mitigate spreadsheet formula injection in string fields |

Semicolon-separated clinical CSV:

```typescript
const csv = exportClinicalPatientCSV(record, {
  delimiter: ';',
});
```

Tab-separated clinical CSV:

```typescript
const csv = exportClinicalPatientCSV(record, {
  delimiter: '\t',
});
```

Disable spreadsheet formula protection for
trusted machine-to-machine imports:

```typescript
const csv = exportClinicalPatientCSV(record, {
  spreadsheetSafe: false,
});
```

### Clinical CSV Behavior

- Stable table names
- Stable column ordering
- Header rows for empty collections
- CRLF record separators
- Trailing CRLF record terminators
- Proper delimiter escaping
- Proper quotation mark escaping
- Support for multiline clinical note contents
- UTF-8 compatible text
- Flattened address and contact fields
- Flattened medication dosage fields
- Flattened laboratory reference intervals
- Separate relational child tables
- JSON-encoded array-valued fields
- Empty cells for `null` and undefined values
- Spreadsheet formula injection mitigation enabled by default

An empty clinical collection produces a CSV
table containing its header row.

An empty collection is not necessarily a
generation or validation error.

### Spreadsheet Protection

Potentially formula-like string values are
prefixed with an apostrophe when spreadsheet
protection is enabled.

This reduces spreadsheet formula injection
risks but is not a comprehensive spreadsheet
security guarantee.

Applications importing CSV files should continue
to enforce their own input security policies.

### Writing Complete Clinical Records to Files

The exporters are filesystem-independent.

Node.js filesystem operations can be used to
write the returned strings to files.

```typescript
import { mkdirSync, writeFileSync } from 'node:fs';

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

const directory = 'output/clinical-patient';

mkdirSync(directory, {
  recursive: true,
});

writeFileSync(`${directory}/validation.json`, JSON.stringify(validation, null, 2), 'utf8');

if (!validation.valid) {
  throw new Error(JSON.stringify(validation.issues));
}

writeFileSync(`${directory}/patient.json`, exportClinicalPatientJSON(record), 'utf8');

const csv = exportClinicalPatientCSV(record);

for (const [name, content] of Object.entries(csv)) {
  writeFileSync(`${directory}/${name}.csv`, content, 'utf8');
}
```

The example writes the following files:

```text
output/clinical-patient/
  patient.json
  validation.json
  patients.csv
  physicalProfiles.csv
  physicalSnapshots.csv
  encounters.csv
  conditions.csv
  allergies.csv
  medications.csv
  observations.csv
  laboratoryPanels.csv
  laboratoryResults.csv
  procedures.csv
  immunizations.csv
  familyHistory.csv
  familyHistoryEntries.csv
  socialHistory.csv
  clinicalNotes.csv
  timelines.csv
  timelineEvents.csv
```

File generation is performed by the calling
application.

MedMock does not automatically write generated
records to disk.

### Export Reproducibility

Exporting records does not advance the seeded
random generator.

The exporters do not modify the source record.

Equivalent records exported with equivalent
options produce equivalent serialized output.

### Clinical Export Limitations

CSV does not preserve native nested JSON types.

Some array-valued fields are encoded as JSON
strings inside CSV cells.

Optional and nullable fields become empty CSV
cells.

Spreadsheet protection may modify the textual
representation of formula-like string values.

Use JSON when preserving the complete nested
record structure is required.

## Public API Reference

### MedMock Instance Methods

| Method                           | Return type                      | Purpose                                           |
| -------------------------------- | -------------------------------- | ------------------------------------------------- |
| `patient(options?)`              | `Patient`                        | Generate an individual patient fixture            |
| `patients(count, options?)`      | `Patient[]`                      | Generate a batch of patient fixtures              |
| `address()`                      | `Address`                        | Generate a standalone synthetic address           |
| `contact()`                      | `Contact`                        | Generate standalone synthetic contact information |
| `encounter(patient, options?)`   | `Encounter`                      | Generate a patient-linked encounter fixture       |
| `condition(patient, options?)`   | `Condition`                      | Generate a patient-linked condition fixture       |
| `allergy(patient, options?)`     | `Allergy`                        | Generate a patient-linked allergy fixture         |
| `medication(patient, options?)`  | `Medication`                     | Generate a patient-linked medication fixture      |
| `observation(patient, options?)` | `Observation`                    | Generate a patient-linked observation fixture     |
| `scenario(options)`              | `ScenarioDataset`                | Generate an interconnected fixture dataset        |
| `clinicalPatient(options?)`      | `GeneratedClinicalPatientRecord` | Generate a longitudinal clinical patient record   |
| `reset()`                        | `void`                           | Restore the initial random generator state        |

### Public Validation and Export Functions

| Function                                      | Input                   | Return type                |
| --------------------------------------------- | ----------------------- | -------------------------- |
| `validateDataset(dataset)`                    | `ScenarioDataset`       | `DatasetValidationReport`  |
| `exportJSON(dataset, options?)`               | `ScenarioDataset`       | `string`                   |
| `exportCSV(dataset, options?)`                | `ScenarioDataset`       | `CSVExport`                |
| `validateClinicalPatient(input)`              | `unknown`               | `ClinicalValidationReport` |
| `exportClinicalPatientJSON(record, options?)` | `ClinicalPatientRecord` | `string`                   |
| `exportClinicalPatientCSV(record, options?)`  | `ClinicalPatientRecord` | `ClinicalCSVExport`        |

Validation and export functions are named package
exports.

They are not methods on the `MedMock` instance.

### Exported Constants

The public package entry point exports:

- `SUPPORTED_LOCALES`
- `ADMINISTRATIVE_GENDERS`
- `ENCOUNTER_TYPES`
- `ENCOUNTER_STATUSES`
- `CONDITION_STATUSES`
- `ALLERGY_TYPES`
- `ALLERGY_CATEGORIES`
- `ALLERGY_STATUSES`
- `ALLERGY_CRITICALITIES`
- `MEDICATION_STATUSES`
- `OBSERVATION_CATEGORIES`
- `OBSERVATION_STATUSES`
- `MAX_SCENARIO_RECORDS`

Example:

```typescript
import {
  SUPPORTED_LOCALES,
  ADMINISTRATIVE_GENDERS,
  MAX_SCENARIO_RECORDS,
} from '@healthkitos/medmock';

console.log(SUPPORTED_LOCALES);
console.log(ADMINISTRATIVE_GENDERS);
console.log(MAX_SCENARIO_RECORDS);
```

### Exported TypeScript Models

The package exports its individual patient and
medical record models, generation option types,
clinical model types, validation report types
and export option types.

Common imports include:

```typescript
import type {
  MedMockOptions,
  Locale,
  AdministrativeGender,
  Patient,
  PatientOptions,
  Address,
  CountryCode,
  Contact,
  ContactPoint,
  ContactSystem,
  ContactUse,
  Encounter,
  EncounterOptions,
  EncounterType,
  EncounterStatus,
  Condition,
  ConditionDefinition,
  ConditionOptions,
  ConditionStatus,
  Allergy,
  AllergyDefinition,
  AllergyOptions,
  AllergyType,
  AllergyCategory,
  AllergyStatus,
  AllergyCriticality,
  Medication,
  MedicationDefinition,
  MedicationOptions,
  MedicationStatus,
  Observation,
  ObservationDefinition,
  ObservationOptions,
  ObservationCategory,
  ObservationStatus,
  ScenarioDataset,
  ScenarioOptions,
  JSONExportOptions,
  CSVExport,
  CSVExportOptions,
  ValidationIssue,
  ValidationIssueCode,
  DatasetValidationReport,
  ClinicalProfile,
  ClinicalRecordOptions,
  ClinicalScenarioOptions,
  ClinicalPatientRecord,
  GeneratedClinicalPatientRecord,
  ClinicalDataset,
  ClinicalValidationIssue,
  ClinicalValidationIssueCode,
  ClinicalValidationReport,
  ClinicalCSVExport,
  GeneratedSocialHistory,
} from '@healthkitos/medmock';
```

Additional clinical model types are exported
through the public clinical model exports.

Internal generation helpers, clinical planning
functions and catalog implementation modules
are not documented as public package entry points.

## Usage

The original individual fixture API remains
available alongside longitudinal clinical
patient generation.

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

The following individual generator examples assume
that a `MedMock` instance named `mock` has been
initialized.

Unless stated otherwise, the limitations documented
for individual generators apply to those fixture
generators rather than to `clinicalPatient()`.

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

Supported `PatientOptions`:

| Option                 | Default                 |
| ---------------------- | ----------------------- |
| `minAge`               | `0`                     |
| `maxAge`               | `100`                   |
| `administrativeGender` | Seeded random selection |
| `active`               | `true`                  |
| `includeAddress`       | `false`                 |
| `includeContact`       | `false`                 |

### Administrative Gender

Supported values:

- `male`
- `female`
- `other`
- `unknown`

When no override is provided to the individual
`patient()` generator, a value is selected using
the seeded random generator.

The selection is intended for software testing
and is not representative of population statistics.

Names are generated independently of administrative
gender in individual patient fixtures.

Clinical patient generation provides the separate
name-catalog alignment behavior described in the
clinical configuration section.

### Active Status

Individual patient records are active by default.

Set `active` to `false` to generate inactive
patient fixtures.

```typescript
const patient = mock.patient({
  active: false,
});
```

### Reference Date

Each generated patient record includes the reference
date used to calculate its age.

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

- Addresses are optional in individual patient records.
- Disabled by default for individual patient fixtures.
- Always included in clinical patient records.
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

- Contact information is optional in individual patient fixtures.
- Disabled by default for individual patient fixtures.
- Always included in clinical patient records.
- Supports synthetic email addresses.
- Supports non-dialable phone placeholders.
- Uses the reserved `healthkitos.invalid` domain.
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

```text
specs/schemas/patient.schema.json
specs/schemas/address.schema.json
specs/schemas/contact.schema.json
```

Generated individual patient records are tested
against these schemas during development.

The complete longitudinal clinical record uses
the exported clinical TypeScript models and
the clinical patient validator.

The individual patient schema is not a complete
schema for the longitudinal clinical record.

## Reference Fixtures

Versioned reference fixtures are maintained in:

```text
specs/test-vectors/medmock-patient.json
```

These fixtures establish reproducible generation
behavior across compatible implementations.

Changes to generation algorithms or dataset ordering
may affect reproducibility and must be documented.

JSON Schema validation checks record structure.

It does not establish clinical accuracy, semantic
consistency or regulatory compliance.

## Bulk Patient Generation

Generate multiple synthetic patient fixtures
in a single call.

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
- Throws `RangeError` for invalid counts.
- Throws an error if identifier collision retries are exhausted.

A zero-count call does not validate patient options
or advance the random generator.

Identifier uniqueness across separate batches
or MedMock instances is not guaranteed.

All generated records are synthetic.

### Generating Multiple Clinical Patients

Multiple longitudinal clinical patient records
can be generated through repeated calls to
`clinicalPatient()`.

```typescript
import { MedMock } from '@healthkitos/medmock';

import type { GeneratedClinicalPatientRecord } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const records: GeneratedClinicalPatientRecord[] = [];

for (let index = 0; index < 20; index++) {
  records.push(
    mock.clinicalPatient({
      profile: 'general',
      historyDays: 365,
    }),
  );
}

console.log(records);
```

Each call advances the seeded random generator.

The caller is responsible for cross-record
identifier uniqueness checks when combining
independently generated clinical records.

There is no dedicated bulk clinical generation
method in the current public API.

## Supported Locales

| Locale | Language  | Status    |
| ------ | --------- | --------- |
| `en`   | English   | Supported |
| `sl`   | Slovenian | Supported |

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

The same locale configuration is supported by
longitudinal clinical patient generation.

```typescript
const record = mock.clinicalPatient();

console.log(record.patient);
```

Locale selection affects synthetic names
and address generation.

Clinical condition labels, medication descriptions,
laboratory labels and SOAP note templates currently
use English.

Selecting the Slovenian locale does not translate
the entire clinical record into Slovenian.

### Discovering Supported Locales

```typescript
import { SUPPORTED_LOCALES } from '@healthkitos/medmock';

console.log(SUPPORTED_LOCALES);

// ['en', 'sl']
```

Unsupported locale identifiers are rejected with
a `RangeError`.

### Locale Datasets

Locale datasets are stored as language-independent
UTF-8 JSON files.

Each dataset contains:

- Given names
- Family names
- Synthetic address generation data

The localization architecture allows additional
languages to be introduced through additional
datasets and locale registration.

Future HealthKitOS programming language
implementations can reuse the same datasets.

Additional locales are planned.

## Reproducibility

MedMock uses the deterministic random generation
engine provided by `@healthkitos/core`.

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

### Clinical Reproducibility

```typescript
import { MedMock } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  locale: 'sl',
  referenceDate: '2026-12-09',
});

const first = mock.clinicalPatient();

mock.reset();

const repeated = mock.clinicalPatient();

console.log(JSON.stringify(first) === JSON.stringify(repeated));
```

Expected output:

```text
true
```

This equality assumes the same library implementation
and unchanged generation options.

### Independent Seed Generation

```typescript
import { MedMock } from '@healthkitos/medmock';

for (let seed = 1; seed <= 20; seed++) {
  const mock = new MedMock({
    seed,
    locale: 'sl',
    referenceDate: '2026-12-09',
  });

  const record = mock.clinicalPatient();

  console.log(seed, record.patient.givenName, record.patient.familyName);
}
```

Creating a separate instance for each seed
makes each generated record independent of
the previous instance's random generator state.

## Encounter Generation

MedMock generates synthetic healthcare encounter
fixtures linked to existing synthetic patients.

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

| Type         | Description                |
| ------------ | -------------------------- |
| `outpatient` | Outpatient visit           |
| `inpatient`  | Hospital admission         |
| `emergency`  | Emergency department visit |

### Supported Statuses

| Status        | Behavior                     |
| ------------- | ---------------------------- |
| `finished`    | Includes start and end dates |
| `in-progress` | Historical start date        |
| `planned`     | Future scheduled start date  |
| `cancelled`   | Historical scheduled date    |

The default status is `finished`.

When no type is supplied, MedMock selects one
using the seeded random generator.

### Chronological Consistency

- Encounters reference an existing synthetic patient.
- Encounters cannot precede the patient's birth.
- Finished encounters cannot end after the reference date.
- Planned encounters occur after the reference date.
- Unfinished encounters omit the end date.

### Limitations

Individual encounter generation uses simplified
rules intended for reproducible software testing.

Generated records are not clinically validated
or complete FHIR Encounter resources.

Use `clinicalPatient()` for coordinated encounter
histories.

## Condition Generation

MedMock generates synthetic medical condition
fixtures linked to patients and optionally to
healthcare encounters.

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

| Status     | Description                      |
| ---------- | -------------------------------- |
| `active`   | Active condition                 |
| `inactive` | Inactive condition               |
| `resolved` | Condition with a resolution date |

The default clinical status is `active`.

### Condition Catalog

The individual condition generator uses a shared
JSON catalog containing ten synthetic condition
definitions.

All condition codes use the internal
`healthkitos-condition` code system.

These codes are not official ICD or SNOMED CT codes.

The extended clinical condition catalog is used
by longitudinal clinical patient generation.

### Chronological Consistency

- Conditions cannot precede the patient's birth.
- Onset dates cannot follow recorded dates.
- Recorded dates cannot follow the reference date.
- Encounter-linked conditions reference the same patient.
- Recorded dates fall within the applicable encounter period.
- Resolved conditions include a resolution date.
- Planned and cancelled encounters cannot be linked.

### Limitations

Individual condition generation is intended
for software testing.

Individual condition fixtures are not selected
according to clinical eligibility, disease prevalence,
patient demographics or medical guidelines.

The longitudinal clinical generator uses a separate
modeled condition eligibility system.

Generated conditions must not be used for clinical
decision-making.

## Allergy and Intolerance Generation

MedMock generates synthetic allergy and intolerance
fixtures linked to existing synthetic patients.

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

- `allergy`
- `intolerance`

### Supported Categories

- `food`
- `medication`
- `environment`

### Supported Clinical Statuses

- `active`
- `inactive`
- `resolved`

The default clinical status is `active`.

### Supported Criticality Values

- `low`
- `high`
- `unable-to-assess`

The default criticality is `unable-to-assess`.

### Allergy Catalog

The individual allergy generator uses a shared
JSON catalog containing ten synthetic allergy
and intolerance definitions.

All codes use the internal
`healthkitos-allergy` code system.

Catalog entries are simplified synthetic fixtures,
not official clinical terminology definitions.

The longitudinal clinical generator uses an
extended clinical allergy catalog.

### Chronological Consistency

- Allergy onset cannot precede patient birth.
- Onset cannot follow the recorded date.
- Recorded dates cannot follow the reference date.
- Resolved records include a resolution date.
- Resolution cannot precede the recorded date.

### Limitations

Generated allergy records are intended for
software development and testing only.

Individual allergy fixture selection does not
reflect medical prevalence, clinical eligibility
or patient risk.

Criticality values are not medical assessments.

Generated records must not be used for clinical
decision-making.

## Medication Generation

MedMock generates synthetic medication fixtures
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

The individual medication generator supports limited
catalog-based exclusion of medications using
supplied active allergy codes.

This feature is intended for synthetic scenario
generation and software testing only.

It is not a clinical medication safety checker.

### Supported Statuses

- `active`
- `completed`
- `stopped`
- `cancelled`
- `on-hold`

The default status is `active`.

Completed and stopped records include an end date.

### Medication Catalog

The individual medication fixture catalog
contains ten synthetic medication definitions.

All codes use the internal
`healthkitos-medication` code system.

The longitudinal clinical generator uses a
separate modeled medication regimen system.

### Chronological Consistency

- Medication records cannot precede patient birth.
- Authored dates cannot follow the reference date.
- Encounter-linked authored dates fall within the applicable encounter period.
- Condition-linked authored dates cannot precede condition documentation.
- Related records must reference the same patient.
- Medication end dates cannot precede authored dates.

### Limitations

Individual medication selection is not based
on clinical eligibility or prescribing guidelines.

A condition reference does not imply that
the selected individual medication fixture is
an appropriate treatment.

The individual medication generator does not
generate dosage instructions.

Structured dosage and modeled indication matching
are provided by longitudinal clinical generation.

Neither generation approach produces medically
validated prescribing recommendations.

Generated medication records must not be used
for clinical decision-making.

## Observation Generation

MedMock generates synthetic numeric observation
fixtures, including vital signs and laboratory
measurements.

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

| Code         | Measurement              | Unit        |
| ------------ | ------------------------ | ----------- |
| `HK-OBS-001` | Heart rate               | bpm         |
| `HK-OBS-002` | Systolic blood pressure  | mmHg        |
| `HK-OBS-003` | Diastolic blood pressure | mmHg        |
| `HK-OBS-004` | Body temperature         | °C          |
| `HK-OBS-005` | Oxygen saturation        | %           |
| `HK-OBS-006` | Respiratory rate         | breaths/min |
| `HK-OBS-007` | Body weight              | kg          |
| `HK-OBS-008` | Body height              | cm          |
| `HK-OBS-009` | Blood glucose            | mmol/L      |

### Supported Statuses

- `preliminary`
- `final`
- `amended`

The default status is `final`.

### Numeric Precision

Generated measurements use deterministic integer
sampling and decimal scaling.

### Chronological Consistency

- Observations cannot precede patient birth.
- Observations cannot follow the reference date.
- Encounter-linked observations reference the same patient.
- Effective dates fall within the applicable encounter period.

### Limitations

Individual observation measurement ranges are
synthetic test ranges rather than clinical
reference intervals.

Individual fixture observation values are not
adjusted for patient demographics or medical
conditions.

Individual blood pressure components are
generated independently.

Longitudinal clinical generation provides coordinated
measurement sets, physical profile tracking and
modeled condition-dependent laboratory panels.

Generated observations are intended for software
testing and must not be used for clinical
decision-making.

## Scenario Generation

MedMock generates interconnected synthetic
healthcare fixture datasets.

Scenario generation is separate from longitudinal
clinical patient generation.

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

The `ScenarioDataset` model contains:

- `patients`
- `encounters`
- `conditions`
- `allergies`
- `medications`
- `observations`
- `synthetic`

The first six properties are record collections.

The `synthetic` property is the dataset-level
synthetic data marker.

### Configuration

| Option                     | Default  |
| -------------------------- | -------- |
| `patientCount`             | Required |
| `encountersPerPatient`     | `1`      |
| `conditionsPerPatient`     | `1`      |
| `allergiesPerPatient`      | `1`      |
| `medicationsPerPatient`    | `1`      |
| `observationsPerEncounter` | `3`      |
| `includeAddress`           | `false`  |
| `includeContact`           | `false`  |

### Behavior

- Deterministic scenario generation.
- Configurable record counts.
- Unique identifiers within each returned dataset.
- Consistent patient and encounter references.
- Limited allergy catalog filtering.
- Optional patient addresses and contact details.
- Support for empty and patient-only datasets.
- Maximum 100,000 top-level records per scenario.

The scenario record limit is exported as
`MAX_SCENARIO_RECORDS`.

### Limitations

Scenario generation is performed in memory.

Identifier uniqueness across separate datasets
is not guaranteed.

Fixture scenario records are structurally
interconnected but are not coordinated by
the longitudinal clinical generation engine.

Scenario medication condition references do
not establish medically appropriate indications.

Scenario observations do not share the longitudinal
clinical physical profile and laboratory
correlation models.

Scenarios are intended for software testing,
not clinical decision-making.

Use `clinicalPatient()` when coordinated longitudinal
clinical histories are required.

## Dataset Exports

MedMock supports JSON and CSV exports for
synthetic fixture scenario datasets.

Export functions return strings without requiring
filesystem access or external services.

The original `exportJSON()` and `exportCSV()`
functions accept a `ScenarioDataset`.

Use the dedicated clinical patient exporters
for longitudinal clinical records.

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

The original `CSVExport` type contains exactly
six CSV tables.

| Table name     | Contents                         |
| -------------- | -------------------------------- |
| `patients`     | Patient demographics             |
| `encounters`   | Healthcare encounters            |
| `conditions`   | Medical condition fixtures       |
| `allergies`    | Allergy and intolerance fixtures |
| `medications`  | Medication fixtures              |
| `observations` | Numeric observation fixtures     |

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

import { MedMock, exportJSON, exportCSV } from '@healthkitos/medmock';

const mock = new MedMock({
  seed: 42,
  referenceDate: '2026-01-01',
});

const dataset = mock.scenario({
  patientCount: 1000,
});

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

Fixture CSV exports do not preserve native
nested types.

Addresses and contacts are stored as JSON strings
in fixture scenario CSV exports.

The clinical CSV exporter instead flattens
individual address and contact fields.

Use JSON when preserving complete record
structures is required.

## Medical Record Contracts

MedMock provides language-independent JSON Schema
contracts using JSON Schema Draft 2020-12.

### Available Schemas

| Schema           | Repository path                         |
| ---------------- | --------------------------------------- |
| Patient          | `specs/schemas/patient.schema.json`     |
| Address          | `specs/schemas/address.schema.json`     |
| Contact          | `specs/schemas/contact.schema.json`     |
| Encounter        | `specs/schemas/encounter.schema.json`   |
| Condition        | `specs/schemas/condition.schema.json`   |
| Allergy          | `specs/schemas/allergy.schema.json`     |
| Medication       | `specs/schemas/medication.schema.json`  |
| Observation      | `specs/schemas/observation.schema.json` |
| Scenario dataset | `specs/schemas/scenario.schema.json`    |

The scenario schema references the individual
medical record schemas.

These JSON Schema contracts describe the original
fixture generation models.

They are not complete JSON Schema contracts for
the extended longitudinal clinical record model.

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
clinical correctness, chronological consistency
or cross-record reference integrity.

### Medical Reference Fixtures

Versioned reference fixtures are maintained in:

```text
specs/test-vectors/medmock-patient.json
specs/test-vectors/medmock-medical-records.json
```

Reference fixtures establish reproducible
generation behavior across compatible
implementations.

Changes to generation algorithms or catalog
ordering may affect reproducibility and must
be documented.

Generated records are intended for software
development and testing, not clinical use.

### Clinical Engine Contracts

The longitudinal clinical generation engine
is documented in:

```text
specs/algorithms/clinical-engine.md
```

Clinical TypeScript models are maintained in:

```text
packages/medmock/src/models/clinical.ts
```

Clinical generation rules are maintained in:

```text
packages/medmock/src/datasets/clinical-rules.ts
```

Runtime structural and semantic clinical validation
is implemented through `validateClinicalPatient()`.

The clinical model version and rule catalog are
separate from the original individual fixture
reference contracts.

## Semantic Dataset Validation

MedMock provides semantic validation for
interconnected synthetic fixture datasets.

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

- `valid`
- `issues`

Each issue contains:

- `code`
- `collection`
- `recordId`
- `field`
- `message`

The validator collects multiple issues without
modifying the source dataset.

### Structural and Semantic Validation

JSON Schema validation checks record structure.

Semantic validation checks relationships and
consistency between records.

The original semantic dataset validator expects
a structurally valid `ScenarioDataset`.

The separate clinical patient validator accepts
unknown input and checks clinical record structure
before performing dependent semantic checks.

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

## End-to-End Clinical Verification

Clinical patient generation is covered by automated
clinical planning and clinical patient integration
tests.

The integration tests exercise the public
generation, validation and serialization APIs.

Clinical verification includes:

- Multiple deterministic seeds
- General clinical generation
- Chronic-care generation
- Elderly patient generation using age bounds
- Pediatric patient generation
- Pediatric growth consistency
- Deterministic regeneration after reset
- JSON serialization consistency
- CSV table completeness
- CSV row structure and escaping
- Invalid structure detection
- Broken reference detection
- Physical inconsistency detection
- Medication indication mismatch detection
- Recorded allergy conflict detection
- Laboratory metadata validation
- Laboratory correlation validation
- Immunization age validation
- Clinical note reference validation
- Timeline ordering validation
- Multi-seed allergy generation
- Medication-allergy exclusion regression checks
- Clinical note review date regression checks
- Singular and plural laboratory assessment wording
- Clinical name-catalog alignment

The clinical test suites are maintained in:

```text
packages/medmock/tests/clinical-plan.test.ts
packages/medmock/tests/clinical-patient.test.ts
```

Run the full automated test suite from the
repository root:

```sh
pnpm test
```

Run the clinical test suites directly:

```sh
pnpm exec vitest run packages/medmock/tests/clinical-plan.test.ts packages/medmock/tests/clinical-patient.test.ts
```

Run all workspace quality checks:

```sh
pnpm check
```

### Public API Verification Example

```typescript
import {
  MedMock,
  validateClinicalPatient,
  exportClinicalPatientJSON,
  exportClinicalPatientCSV,
} from '@healthkitos/medmock';

let patientsWithAllergies = 0;
let patientsWithMedicationAllergies = 0;
let medicationCount = 0;
let noteCount = 0;

for (let seed = 1; seed <= 20; seed++) {
  const mock = new MedMock({
    seed,
    locale: 'sl',
    referenceDate: '2026-12-09',
  });

  const record = mock.clinicalPatient();

  const report = validateClinicalPatient(record);

  if (!report.valid) {
    throw new Error(`Seed ${seed}: ${JSON.stringify(report.issues)}`);
  }

  if (record.allergies.length > 0) {
    patientsWithAllergies++;
  }

  if (record.allergies.some((allergy) => allergy.category === 'medication')) {
    patientsWithMedicationAllergies++;
  }

  const excludedCodes = new Set(
    record.allergies.flatMap((allergy) => allergy.excludedMedicationCodes),
  );

  for (const medication of record.medications) {
    medicationCount++;

    if (excludedCodes.has(medication.code)) {
      throw new Error(`Seed ${seed}: medication-allergy conflict`);
    }
  }

  for (const note of record.clinicalNotes) {
    noteCount++;

    const noteDate = note.authoredAt.slice(0, 10);

    const reviews = note.plan.matchAll(/Review scheduled for (\d{4}-\d{2}-\d{2})/g);

    for (const match of reviews) {
      const reviewDate = match[1];

      if (reviewDate !== undefined && reviewDate < noteDate) {
        throw new Error(`Seed ${seed}: stale medication review date`);
      }
    }

    const assessments = note.assessment.matchAll(/\b(\d+) laboratory (result|results) outside/g);

    for (const match of assessments) {
      const count = Number(match[1]);

      const expected = count === 1 ? 'result' : 'results';

      if (match[2] !== expected) {
        throw new Error(`Seed ${seed}: incorrect assessment grammar`);
      }
    }
  }

  const json = exportClinicalPatientJSON(record);
  const csv = exportClinicalPatientCSV(record);

  if (
    json.length === 0 ||
    Object.keys(csv).length !== 18 ||
    Object.values(csv).some((table) => table.length === 0)
  ) {
    throw new Error(`Seed ${seed}: incomplete export`);
  }
}

if (patientsWithAllergies < 2) {
  throw new Error('Insufficient generated allergy coverage.');
}

if (patientsWithMedicationAllergies === 0) {
  throw new Error('Insufficient medication allergy coverage.');
}

console.log({
  generatedPatients: 20,
  patientsWithAllergies,
  patientsWithMedicationAllergies,
  medicationCount,
  noteCount,
  passed: true,
});
```

This example checks generated records directly
through the public API without constructing
patient state manually.

Passing these checks demonstrates the implemented
synthetic consistency rules for the selected seeds.

It does not establish comprehensive clinical
accuracy or medical safety.

## Roadmap

### Patient Generation

- [x] Basic patient demographics
- [x] Administrative gender
- [x] Active and inactive records
- [x] Explicit reference dates
- [x] Configurable age ranges
- [x] Bulk patient generation
- [x] Batch identifier uniqueness
- [x] Patient contact details
- [x] Patient addresses
- [x] Language-independent patient schemas
- [x] Shared patient reference test vectors
- [x] Clinical patient name-to-gender alignment
- [ ] Extended patient demographics beyond the current models

### Localization

- [x] English locale
- [x] Slovenian locale
- [x] Locale registry
- [x] Language-independent JSON datasets
- [ ] Additional locales
- [ ] Custom locale datasets
- [ ] Localized clinical terminology and clinical notes

### Medical Records

- [x] Encounters
- [x] Conditions
- [x] Allergies
- [x] Medications
- [x] Observations

### Longitudinal Clinical Generation

- [x] Clinical patient models
- [x] Clinical generation rule catalog
- [x] Configurable clinical profiles
- [x] Configurable history duration
- [x] Clinical patient generation API
- [x] Physical profile generation
- [x] Longitudinal physical measurement consistency
- [x] Modeled pediatric growth
- [x] Condition-dependent treatment generation
- [x] Structured medication dosage information
- [x] Modeled medication-allergy exclusions
- [x] Coordinated encounters
- [x] Coordinated vital measurement sets
- [x] Laboratory panel generation
- [x] Modeled laboratory reference intervals
- [x] Laboratory analyte correlations
- [x] Modeled treatment responses
- [x] Procedure generation
- [x] Immunization generation
- [x] Family medical history
- [x] Social history
- [x] Smoking exposure calculations
- [x] SOAP clinical notes
- [x] Medication review date wording
- [x] Clinical assessment grammar
- [x] Chronological clinical timelines

### Developer Tools

- [x] Scenario-based generation
- [x] JSON exports
- [x] CSV exports
- [x] Language-independent patient schemas
- [x] Shared patient reference test vectors
- [x] Semantic dataset validation
- [x] Clinical patient validation
- [x] Complete clinical JSON export
- [x] Eighteen-table clinical CSV export
- [x] Clinical generation integration tests
- [x] Multi-seed allergy regression verification
- [x] Deterministic clinical generation verification
- [ ] Interactive playground
- [ ] First npm release

## FHIR interoperability

MedMock records remain the native synthetic clinical model; they are not FHIR resources.
The downstream [FHIR Faker package](../fhir-faker/README.md) converts complete validated
MedMock clinical records through `convertClinicalPatient` and `convertClinicalPopulation`.
It preserves source identities and exposes resource graphs, coverage metadata and registry
aliases. For Bundles, FHIR validation and JSON/NDJSON exports, see the
[FHIR Faker integration guide](../fhir-faker/docs/USAGE.md).
This feature-branch integration does not add a dependency from MedMock to FHIR Faker.

## Known Limitations

MedMock intentionally uses bounded synthetic
medical models.

The current implementation has the following
limitations:

- The clinical condition catalog is finite.
- Medication regimens are simplified synthetic definitions.
- Medication exclusions cover only modeled catalog rules.
- Comprehensive drug interaction checking is not implemented.
- Disease selection is not calibrated to epidemiological population statistics.
- Physical weight progression uses a simplified longitudinal trend.
- Pediatric growth uses a simplified synthetic growth model.
- Laboratory reference intervals are generalized.
- Laboratory treatment responses are simplified.
- Laboratory collection and reporting timestamps use modeled scheduling.
- Immunization schedules are synthetic rather than national guideline schedules.
- Clinical documentation uses deterministic templates.
- Clinical labels and SOAP notes are currently generated in English.
- Clinical notes do not model every possible symptom progression.
- Timeline ordering uses calendar dates rather than full timestamp-level event ordering.
- Generated histories do not necessarily represent complete lifetime medical histories.
- Internal HealthKitOS terminology codes are not standardized clinical terminology mappings.
- Generated records are not complete FHIR resources.
- Generation is performed in memory.
- Identifier uniqueness across independently generated records is not guaranteed.
- JSON and CSV exports are not healthcare interoperability certifications.
- CSV serialization does not preserve native nested data types.
- Spreadsheet formula protection is not a comprehensive spreadsheet security guarantee.
- The original fixture generators do not provide the longitudinal clinical correlations available through `clinicalPatient()`.
- The original fixture JSON Schema contracts do not describe the complete extended clinical patient record.
- Exported clinical dataset model types do not currently have a dedicated bulk clinical generation API.

These limitations define the scope of the current
synthetic generation implementation.

They do not imply that a generated patient record
must contain every available clinical component
as a non-empty collection.

## Privacy

MedMock generates synthetic records locally.

- No real patient records are required.
- No external API services are required.
- No API keys are required.
- No AI services are required.
- No network access is required for generation.
- No filesystem access is required for generation.
- No filesystem access is required for validation.
- No filesystem access is required for serialization.

Locale datasets contain independent sample names,
not actual patient records.

Generated names may coincidentally match real
individuals.

Generated addresses and contact information are
synthetic placeholders.

Applications remain responsible for appropriate
handling, storage and security of any real
healthcare data processed alongside synthetic
MedMock records.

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

Modeled diagnoses, medication doses, treatment
instructions, medication exclusions, laboratory
reference intervals, treatment responses,
immunization schedules and clinical notes are
synthetic test data.

They must not be used to diagnose, prescribe,
treat, monitor or make healthcare decisions
for real patients.

Successful validation indicates consistency
with the implemented synthetic record structure
and generation rules.

It does not establish medical correctness,
comprehensive medication safety or compliance
with clinical practice guidelines.

MedMock is not a clinical decision support
system, a medical device or a substitute
for professional healthcare judgment.

## Status

The initial MedMock implementation provides
individual healthcare fixture generation,
fixture scenario generation, longitudinal
clinical patient generation, semantic validation
and JSON/CSV serialization.

The package remains in early development at
version `0.0.1`.

It is a private HealthKitOS workspace package
and has not yet been published to the public
npm registry.

Public release preparation and additional
HealthKitOS integrations remain separate
development activities.

## License

MIT
