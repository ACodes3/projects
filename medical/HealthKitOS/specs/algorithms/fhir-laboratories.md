# FHIR R4 laboratory panels and specimens

Contract version: 1.0.0. Target: FHIR R4 4.0.1. All inputs and outputs are synthetic test data.
This mapping consumes the existing MedMock clinical laboratory history; it does not generate or
clinically reinterpret results. No network calls, random draws, clock reads or input mutations
are required. The source MedMock clinical validator is authoritative for modeled clinical rules.

## Public API

- `mapLaboratoryPanel(panel: ClinicalLabPanel, patient: Patient, mode = 'relative')` returns
  `FhirLaboratoryPanelResult` with `report`, `specimen`, `observations` and `registry`.
- `mapClinicalLaboratories(record, mode = 'relative')` accepts the patient, encounters, conditions
  and laboratoryPanels subset of a `ClinicalPatientRecord`. Returns `FhirClinicalLaboratoryResult`
  with `resources: FhirLaboratoryResource[]` and a laboratory-only `FhirIdentityRegistry`.
- `FhirDiagnosticReport`, `FhirSpecimen`, `FhirLabReferenceRange`, `FhirLabObservation` and
  `FhirLaboratoryResource` are the generated R4 subset types. The laboratory observation type is a
  quantity-based subtype of the existing `FhirObservation`.
- `FHIR_DIAGNOSTIC_SERVICE_SYSTEM`, `FHIR_FASTING_STATUS_SYSTEM` and
  `FHIR_OBSERVATION_INTERPRETATION_SYSTEM` are public terminology identifiers.

No existing Observation mapper or fixture generator behavior is changed. Use the existing
MedMock clinical generation API to obtain a panel. Generic independent laboratory observations
remain available via the earlier Observation API, with no fabricated panel context.

## Supported source vocabulary

| Panel       | Specimen      | Analytes in source order                                                                                                                        |
| ----------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `cbc`       | `whole-blood` | rbc, hemoglobin, hematocrit, wbc, platelets, mcv, mch, mchc, rdw                                                                                |
| `metabolic` | `serum`       | glucose, creatinine, urea, sodium, potassium, chloride, bicarbonate, calcium, alt, ast, alkaline-phosphatase, bilirubin, albumin, total-protein |
| `lipids`    | `serum`       | total-cholesterol, hdl, ldl, triglycerides                                                                                                      |
| `glycemic`  | `whole-blood` | hba1c                                                                                                                                           |
| `thyroid`   | `serum`       | tsh, free-t4                                                                                                                                    |
| `iron`      | `serum`       | ferritin, serum-iron, tibc, transferrin-saturation                                                                                              |

The actual source catalog has six panel types and 34 analytes (9 + 14 + 4 + 1 + 2 + 4), correcting
the earlier roadmap count of 33. Thirteen source unit labels occur in these panels. The internal
compatibility table checks composition, labels, units and specimen types without copying the
MedMock reference threshold or sampling algorithms. If MedMock adds new source vocabulary, the
adapter contract and its tests must be updated deliberately. Plasma is a source model enum member
but no currently supported panel is modeled with plasma; unsupported combinations are rejected.

## Identity and ordering

For each source panel:

| Resource         | Logical ID                                   | Registry source keys   |
| ---------------- | -------------------------------------------- | ---------------------- |
| DiagnosticReport | original `panel.id`                          | `panel.id`             |
| Specimen         | `deriveFhirId('specimen', panel.id)`         | `panel.id`, derived ID |
| Observation      | `deriveFhirId('lab', panel.id, result.code)` | `panel.id`, derived ID |

Use the existing length-prefixed identity derivation; no truncation or random IDs. Each target
has one business identifier using the existing identifier system and the corresponding logical
ID, plus the synthetic meta tag. A specimen is derived per panel because the source does not
identify shared physical samples. This is an explicit modeling decision, not a claim that two
panels on one encounter used distinct clinical blood draws. Do not infer identity sharing from
matching collection timestamps or sample types.

Within a record, preserve panel array order. Emit report, specimen, then analyte observations in
source result order. `DiagnosticReport.result` references use the same result order. A panel maps
one-to-many; untyped lookup is ambiguous. `referenceForSource(panel.id, 'DiagnosticReport', mode)`
is the canonical target for future clinical note references. `referenceForSource(panel.id,
'Specimen', mode)` resolves the specimen. Derived observation IDs resolve individual analytes;
`targets(panel.id)` returns all resources for that panel. A one-analyte panel can have a unique
Observation target by type; multi-analyte panels must use derived IDs. Do not change the generic
registry ambiguity semantics. Both exact relative references and exact absolute references under
`https://healthkitos.invalid/fhir` use the existing reference constructors.

The returned registry contains laboratory resources only, not Patient, Encounter or Condition
resources. Dataset assembly must combine those resources and registries in a later phase.

## Mapping

### DiagnosticReport

- `status = final` from source; `category` uses `http://terminology.hl7.org/CodeSystem/v2-0074`
  with code `LAB`.
- `code` preserves the local lab-panel code, without an unverified standardized equivalence.
- `subject` and `encounter` reference the source patient and encounter.
- `effectiveDateTime = collectedAt`; `issued = reportedAt`, preserving exact UTC timestamps.
- `specimen` contains the derived specimen reference; `result` lists each analyte Observation.
- No performer, results interpreter, ServiceRequest, conclusion, report attachment or additional
  workflow event is assumed. The source `conditionIds` are checked by the record mapper, but are
  not represented by invented `reasonReference` fields on DiagnosticReport or Observation.
  They remain available in the original MedMock source and are not directly serialized in these
  laboratory resources. Future source-preserving document workflows may represent this context.

### Specimen

- `type` preserves the source specimen code using the HealthKitOS specimen code system.
- `subject` references the source patient; `collection.collectedDateTime = collectedAt`.
- `collection.fastingStatusCodeableConcept` uses `http://terminology.hl7.org/CodeSystem/v2-0916`:
  `F` for true, `NF` for false. This represents the modeled flag, without inferring duration or
  the identity of the person reporting it. R4 uses CodeableConcept or Duration, not Boolean.
- No status, receivedTime, quantity, container, collection method, collector, body site,
  processing or collection duration is invented. The panel has no source values for these fields.

### Laboratory Observation

- Status is final. Category `laboratory` uses the official Observation category code system.
- `code` preserves source analyte code and display under the local lab-analyte code system.
- `subject`, `encounter` and `specimen` link to the patient, encounter and derived specimen.
- `effectiveDateTime` is collection time; `issued` uses the panel's report publication time as
  the release time of its results. There is no independent analyte release time in the source.
- `valueQuantity = toFhirQuantity(result.value, result.unit)`. No numerical conversion, rounding,
  inferred measurement method or unverified LOINC/SNOMED coding is introduced. Existing UCUM
  mapping applies to all currently modeled unit labels.
- `referenceRange` contains one entry with the original low and high quantities, using the same
  units and UCUM codes, and text equal to the original population (`synthetic-adult` or
  `synthetic-pediatric`). These are model-specific intervals, not medical reference guidance.
- `interpretation` uses `http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation`:
  `low` -> `L`, `within-range` -> `N`, `high` -> `H`. The source interpretation must agree with
  its bounds. The two boundaries are inclusive. No severity or clinical conclusion is inferred.
- No `derivedFrom` analyte links are inferred solely from MedMock numerical correlations; the
  source has no independent assay or derivation provenance for these laboratory results.

## Input checks and validation boundaries

The single-panel mapper checks the synthetic flag, source IDs, patient identity, final status,
canonical timestamps, collection before/equal to reporting, birth/reference date limits,
boolean fasting, unique valid condition keys, exact modeled composition, specimen compatibility,
unique analytes, known display/unit, finite quantities, consistent units, strictly ordered bounds,
reference population based on age at collection and consistent interpretation. It does not
recompute clinical reference intervals or derived laboratory values. The full record converter
checks duplicate encounter/condition IDs, encounter ownership and collection/reporting within
its dates, source condition ownership and recorded date by collection, duplicate panel IDs and
all derived target identities. Empty laboratory subsets are allowed; reference mode is validated
in either case. Single-panel mapping checks the format of encounter/condition references but
cannot establish their existence without the clinical record. Use `validateClinicalPatient` for
full source clinical validation. Official R4 validation and profile conformance remain separate
work. No assertion of clinical correctness or production readiness is made.

## Regression and functional acceptance

The unit tests cover report/specimen/analyte resources, timestamps, exact terminology and
quantities, inclusive bounds, fasting, identity aliases and ambiguity, absolute references,
actual pediatric source panels, empty input, source immutability and malformed source rejection.
The integration test uses seeds 1–20 across both locales and all four profiles, verifies every
analyte, reference and note panel alias in both reference modes, and checks coverage of all six
panels, 34 analytes and 13 units. It has a test-specific 60-second timeout to accommodate
parallel execution without modifying global test settings or reducing sample sizes.

## Standards references

- https://hl7.org/fhir/R4/diagnosticreport.html
- https://hl7.org/fhir/R4/specimen-definitions.html
- https://hl7.org/fhir/R4/observation.html
- https://terminology.hl7.org/CodeSystem-v2-0074.html
- https://terminology.hl7.org/CodeSystem-v2-0916.html
- https://terminology.hl7.org/CodeSystem-v3-ObservationInterpretation.html
- https://hl7.org/fhir/R4/valueset-ucum-units.html
