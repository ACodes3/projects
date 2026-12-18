# HealthLint data completeness validation

Version: 1.0.0. Phase 4.6. Runtime package version: 0.0.1.

## 1. Scope and public API

Completeness checks the presence of selected information in Phase 4.3's frozen
prepared input. It does not repair input, infer absent facts, or replace the
structural, identity, reference, temporal, clinical, terminology or profile
validation layers. All processing is synchronous, local, deterministic, and
independent of a clock, network, filesystem or new dependencies.

`HEALTHLINT_COMPLETENESS_RULES` is a frozen readonly array of five frozen rule
definitions and frozen format lists. `createHealthLint(additionalRules?)`
registers the six existing structural rules, these five rules in the order
below, then supplied custom rules. `new HealthLint()` is still empty;
`new HealthLint(HEALTHLINT_STRUCTURAL_RULES)` preserves the Phase 4.5 baseline.
Select catalogs explicitly when a narrower analysis is desired. The standard
factory is intentionally cumulative, so its counts and findings may differ from
older versions. Rule severity/enabled overrides and error containment are
unchanged. All five rules default to `error`, category `completeness`.

| ID                                    | Applicable format |
| ------------------------------------- | ----------------- |
| `completeness.generic-fields`         | generic           |
| `completeness.medmock-records`        | medmock           |
| `completeness.medmock-clinical`       | medmock           |
| `completeness.fhir-required-elements` | fhir-r4           |
| `completeness.fhir-bundle`            | fhir-r4           |

## 2. Absence, diagnostics and traversal

A required value is absent if its own key is missing, its value is null, or its
string value is empty after trimming ECMAScript whitespace. Zero and false are
present. Other supplied values, including wrong types, empty arrays or empty
objects, are present for this test unless a documented nonempty-array rule
applies. This distinction prevents a type error from automatically being treated
as missing data. Some explicit nulls may produce both structural and completeness
findings; the categories address different requirements. No claim is made that
all malformed types are covered by the current structural catalog.

Explicitly nullable keys must exist and may contain null, but blank strings are
reported. Empty clinical histories are valid with respect to presence, not an
assertion of negative history or clinical adequacy. No missing value is imputed.

Rules visit only recognized root/wrapper/entity/resource positions, preserving
source array order and fixed field order. Diagnostic paths use RFC 6901 escaping.
For absent fields the path identifies the expected key; for absent FHIR choice
groups, the final segment is the documented logical group name `medication[x]`
or `occurrence[x]`, not an existing JSON field. The nearest prepared record
ancestor, if any, supplies `recordIndex`; wrapper-level findings may have no
record index. Only absence/type descriptions appear as opt-in evidence; no
raw values are copied. The engine's complete/valid flags describe the checks
that actually ran; optional scoring is defined in `healthlint-scoring.md`.

Input validation and automatic format classification are unchanged. A record
whose identifying markers were removed may require explicit `format: 'medmock'`
or `format: 'fhir-r4'`. Explicit generic format does not invoke specialized rules.

## 3. Generic field contracts

The `completeness.generic-fields` rule checks each prepared object record for
caller-specified `options.requiredFields`, an array of distinct nonblank strings.
Names are exact, case-sensitive, top-level own keys, not dotted paths or JSON
Pointers. No names are guessed. Invalid options, unknown option keys, nonarray
lists, duplicate names or nonstring/blank names fail the rule atomically via the
existing engine; the report is incomplete. An omitted or empty list executes a
no-op check. Empty datasets are accepted; this rule does not require records or
nonempty containers. Nonobject record members remain a structural concern.

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const report = createHealthLint().analyze([{ id: 'A', value: 0 }, { id: 'B' }], {
  rules: {
    'completeness.generic-fields': {
      options: { requiredFields: ['id', 'value'] },
    },
  },
});
// one issue at /1/value
```

CSV cells remain strings; no conversions or null inference occur. The JSON
Pointer record index is retained for CSV and NDJSON as with existing adapters.

## 4. MedMock records and scenario wrappers

A recognized independent patient must have id, givenName, familyName, birthDate,
age, administrativeGender, referenceDate, active and synthetic. Address and
contact are optional on independent patients. If supplied as objects, address
requires line (nonempty array if an array), city, postalCode, country, countryCode
and synthetic; contact requires email, phone and synthetic, and supplied
contact-point objects require system, value, use and synthetic.

Scenario collections use their declared context, not guesses about a member's
missing markers. The wrapper must have synthetic. The six required collection
arrays and their shapes are already checked by the structural catalog.
Independent coded entities are recognized by the four MedMock codeSystem values;
independent encounters by patientId and startDate keys. Unrecognized independent
entities are not assigned a hypothetical contract. Entity IDs are checked for
presence only, not syntax or uniqueness.

All five entity types require id, patientId, synthetic and the following fields:

| Collection   | Additional fields                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| encounters   | type, status, startDate; endDate if finished                                                                              |
| conditions   | code, codeSystem, display, clinicalStatus, onsetDate, recordedDate; resolvedDate if resolved                              |
| allergies    | code, codeSystem, display, type, category, clinicalStatus, criticality, onsetDate, recordedDate; resolvedDate if resolved |
| medications  | code, codeSystem, display, status, authoredDate; endDate if completed or stopped                                          |
| observations | code, codeSystem, display, category, status, value, unit, effectiveDate                                                   |

Clinical-dataset wrappers require synthetic; structural rules already check the
records array. Clinical records are checked by the separate clinical rule below.

## 5. MedMock complete clinical records

For recognized clinical records (including every object member of a clinical
dataset), require synthetic, ruleVersion, profile, physicalProfile, conditions,
allergies, medications, encounters, observations, laboratoryPanels, procedures,
immunizations, clinicalNotes, familyHistory, socialHistory and timeline. The
structural catalog already requires the patient object. Within that object the
independent patient fields plus address and contact are required. No optional
history is assumed to contain events merely because the field exists.

The first five clinical entity collections reuse the base entity requirements
from section 4. Additional required fields are:

| Collection       | Additional fields                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| conditions       | course, phenotype, severity, symptoms                                                                                                                                                                  |
| allergies        | reactions, severity, excludedMedicationCodes, excludedVaccineCodes                                                                                                                                     |
| medications      | conditionId, encounterId, dose, indication, nullable intendedDurationDays and reviewDate                                                                                                               |
| encounters       | reason, reasons, reasonConditionIds, activeConditionIds, symptoms, outcome                                                                                                                             |
| observations     | encounterId, measurementSetId, measuredAt                                                                                                                                                              |
| laboratoryPanels | id, patientId, synthetic, encounterId, conditionIds, code, collectedAt, reportedAt, specimen, fasting, status, results (nonempty if array)                                                             |
| procedures       | id, patientId, synthetic, encounterId, conditionIds, code, category, display, performedAt, status, outcome, bodySite, anesthesia, complications                                                        |
| immunizations    | id, patientId, synthetic, encounterId, code, display, administeredAt, ageAtAdministration, ageMonthsAtAdministration, doseNumber, route, site, status                                                  |
| clinicalNotes    | id, patientId, synthetic, encounterId, authoredAt, authorRole, subjective, objective, assessment, plan, conditionIds, medicationIds, observationIds, laboratoryPanelIds, procedureIds, immunizationIds |

Nested required fields:

- Dose: amount, unit, route, frequency, maxAdministrationsPerDay, formulation,
  administration.
- Lab result: code, display, value, unit, reference, interpretation. Reference:
  low, high, unit, population.
- Physical profile: id, patientId, synthetic, baseline, snapshots. Each baseline
  or snapshot: date, heightCm, weightKg, bmi.
- Family history: id, patientId, synthetic, recordedDate, entries. Each entry:
  relationship, conditionCode, conditionDisplay, onsetAge. Empty entries allowed.
- Social history: id, patientId, synthetic, recordedDate, smokingStatus,
  cigarettesPerDay, smokingYears, alcoholUnitsPerWeek, activityMinutesPerWeek,
  occupation, livingArrangement; smokingStartedDate and smokingStoppedDate are
  required nullable keys. Optional generated historical intensity and pack-years
  are not required for compatibility with the base clinical model.
- Timeline: id, patientId, synthetic, startDate, endDate, events. Each event:
  date, kind, recordId. EncounterId remains optional.

The rules do not infer conditions, require treatment, diagnose illness, require a
positive dose, validate dates, determine clinical eligibility, enforce event
coverage or decide whether a given patient should have received a procedure.
Those checks are separate. A missing or wrongly typed nested container is not
traversed, avoiding a cascade of child findings for an absent parent.

## 6. Selected FHIR R4 information requirements

Walk actual resource positions: root resource, root array member, contained
resource and Bundle entry resource (including nested Bundles). No recursion
through arbitrary objects merely because they contain a resourceType-like key.
Resource type marker validity belongs to the structural rule. Unknown resource
types receive no inferred required-element contract. These checks cover selected
R4 elements within the project's known resource types, not an official HL7
validator or a general StructureDefinition/profile interpreter.

| Resource type       | Selected required elements                                               |
| ------------------- | ------------------------------------------------------------------------ |
| Encounter           | status, class                                                            |
| Condition           | subject                                                                  |
| AllergyIntolerance  | patient                                                                  |
| MedicationRequest   | status, intent, subject, medication choice                               |
| Observation         | status, code                                                             |
| DiagnosticReport    | status, code                                                             |
| Procedure           | status, subject                                                          |
| Immunization        | status, vaccineCode, patient, occurrence choice                          |
| FamilyMemberHistory | status, patient, relationship                                            |
| DocumentReference   | status, nonempty content array; attachment on each object content member |
| Composition         | status, type (complex), date, title, nonempty author array               |
| MedicationStatement | status, subject, medication choice                                       |

Medication choice is at least one present medicationCodeableConcept or
medicationReference. Immunization occurrence choice is at least one present
occurrenceDateTime or occurrenceString. Multiple choices are not rejected here;
choice exclusivity and content validity are outside completeness scope. A
primitive may be represented by an underscore companion object containing an
extension array with at least one object with a nonblank URL. Only selected
primitive fields use this allowance. This is a conservative presence test; it
does not validate extension content or establish that a specific extension
satisfies a profile. No id, name, gender, birthDate or synthetic metadata is
required on arbitrary Patient resources. Observation.value and subject are not
universally required and are not imposed. No absence is inferred from a search
page or unknown resource type.

## 7. Bundle completeness

An absent Bundle.type is reported (the structural rule reports supplied blank or
invalid types). Transaction and batch entries require request; their response
Bundle types require response. Supplied request objects require method and url;
supplied response objects require status. Selected primitive companion extension
representations are supported as above. Request-only GET entries and response-only
entries are accepted when the applicable fields are present. Empty Bundle entry
arrays and absent optional entries are permitted. No requirement for fullUrl,
resource body, total, linked targets or document closure is added here. HTTP
method validity, request URL validity, complete Bundle invariants and all FHIR
profiles remain outside the scope of these completeness rules.

## 8. Verification and regression boundaries

47 new unit tests verify catalog order, generic options, absence states, escaping,
CSV/NDJSON, nested MedMock contracts, conditional dates, nullable data, FHIR
choice presence, primitive companions, resource paths, Bundle requests/responses,
evidence, severity overrides, immutability and deterministic reports. The existing
44 structural tests select their original structural-only catalog; existing
structural assertions remain intact and combined catalog order is separately
verified. The functional smoke test runs actual generated MedMock and FHIR data
and previous structural regression cases, plus deliberately missing information.
Use `pnpm check` locally and the supplied standalone smoke script after compiling.
No new dependency, lockfile, workspace configuration or adapter changes are needed.

### Document Bundle identifiers (Phase 4.13.4)

`completeness.fhir-bundle` requires document Bundles to supply an identifier
with nonblank system and value (R4 bdl-9). Other Bundle types do not acquire this
requirement. This is a selected invariant, not complete document conformance;
no new timestamp, Composition ordering or document closure check is introduced.
