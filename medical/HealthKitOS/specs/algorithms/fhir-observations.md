# FHIR R4 Observation mapping

## Scope and reproducibility

This version targets HL7 FHIR 4.0.1 Observation. It reuses the established terminology dataset,
UCUM lookup, reference conventions, and deterministic logical IDs. The generated types describe
quantity observations and blood-pressure panels, not the complete R4 Observation model. Mapping
uses no random values, wall clock, network, or mutation of the source. It is not clinical advice,
medical measurement validation, or a full FHIR/profile validator.

## Resource fields

| Source                    | Target                                                                            |
| ------------------------- | --------------------------------------------------------------------------------- |
| id                        | id and original business identifier (except grouped pressure ID)                  |
| synthetic                 | meta.tag                                                                          |
| status                    | status (preliminary, final, amended)                                              |
| category                  | category with HL7 observation-category coding                                     |
| code, codeSystem, display | code with original HealthKitOS coding; verified LOINC first for vital signs       |
| patientId                 | subject reference to Patient                                                      |
| encounterId               | encounter reference when present                                                  |
| effectiveDate             | effectiveDateTime with date-only precision for independent fixtures               |
| measuredAt                | effectiveDateTime with original UTC timestamp for clinical records                |
| value, unit               | valueQuantity with unchanged numeric value and source unit; existing UCUM mapping |

Laboratory fixtures such as HK-OBS-009 (blood glucose) use local terminology and the existing unit
mapping. No specimen, testing method, fasting state, reference interval or analyte-specific LOINC
code is assumed. The coordinated lab panel/specimen conversion belongs to Phase 3.8.

## Blood pressure

FHIR R4 requires a blood-pressure panel to include systolic and diastolic components. The panel
code is LOINC 85354-9, with component codes 8480-6 and 8462-4. No top-level valueQuantity is set.
Each available component retains the original local coding and numeric value in mmHg, with UCUM
mm[Hg]. The ordering is systolic, then diastolic.

`mapBloodPressure(systolic, diastolic, patient, mode?)` requires a clinical pair from the same
measurement set, patient, encounter, effective date, timestamp and status, with distinct source
IDs and systolic greater than diastolic. Both source identifiers are preserved. The resource ID
is exactly `deriveFhirId('bp', measurementSetId)` as established in the identity specification.
No pair is inferred by proximity, array index, or date alone.

`mapObservation(source, patient, mode?)` accepts an independent pressure reading and emits a panel
using its original source ID. The other component contains `dataAbsentReason` with the HL7
`unknown` code, no numeric value. This does not claim that a clinical test was or was not performed.
A clinical pressure record passed individually is rejected: use the pair or grouped API instead.

## Complete clinical measurement sets

`mapClinicalObservations(record, mode?)` consumes the patient, encounters, observations, and
physicalProfile from an existing MedMock clinical record. It returns `{ resources, registry }`.
The registry initially contains Observation identities only; a full dataset converter can register
its other resources into that same registry. The result is not a standalone complete FHIR dataset.

Groups use the original measurementSetId, first-appearance order, and canonical vital-code order
within each group. Each complete modeled set contains nine source measurements and maps to eight
FHIR resources: seven quantities and one two-component blood-pressure panel. All source observation
IDs resolve to exactly one Observation. The measurement set ID is a one-to-many alias to its eight
resources. The physicalProfile ID is a one-to-many alias to height, weight, and BMI resources for
all represented sets. Use `targets()` for one-to-many aliases, not `referenceForSource()`.

Physical snapshots and baseline are cross-checked against source clinical height, weight and BMI.
They do not cause duplicate resources. BMI is preserved as supplied, not recalculated, with
`derivedFrom` referencing height and weight from the same set. A physical snapshot without a
clinical measurement set is rejected rather than promoted into an invented encounter observation.
The current MedMock generated clinical record contains matching snapshots for its measurement sets.
Distinct source sets are not collapsed merely because they share a date.

Missing/duplicate measurements, incompatible set metadata, duplicate encounter identities,
unknown encounters, measurements outside the associated encounter period, mismatched snapshots,
invalid units, malformed dates and invalid source ownership are rejected. Clinical measurements
must be positive and timestamps must match the source's UTC millisecond format and effective date.
Independent fixtures allow explicit finite test quantities as MedMock does. The standalone mappers
cannot establish actual existence or chronology of an encounter without the full source graph.
Call the MedMock clinical validator for comprehensive source checks. Note observation IDs can
resolve through the returned registry, but FHIR clinical document generation is deferred.

## Public API

`FhirFaker.observation(patient, options?)` uses existing MedMock ObservationOptions with the
encounter replaced by a FHIR Encounter registered for the patient in this generator. It consumes
the existing deterministic MedMock random sequence. Reset clears all stored identities. Independent
fixtures do not imply a clinically coordinated history; BMI is available from the clinical mapper,
not from the basic MedMock fixture catalog.

Exports: `FhirObservation`, `FhirObservationComponent`, `FhirObservationOptions`,
`FhirClinicalObservationResult`, `mapObservation`, `mapBloodPressure`, `mapClinicalObservations`,
`FHIR_OBSERVATION_CATEGORY_SYSTEM`, `FHIR_DATA_ABSENT_REASON_SYSTEM`.

## References

- https://hl7.org/fhir/R4/observation.html
- https://hl7.org/fhir/R4/observation-vitalsigns.html
- https://hl7.org/fhir/R4/bp.html
- https://hl7.org/fhir/R4/codesystem-data-absent-reason.html
- https://hl7.org/fhir/R4/observation-example-bmi-using-related.json.html
- [Terminology mapping](../datasets/fhir-terminology.md)
- [Resource identities](./fhir-identities.md)
