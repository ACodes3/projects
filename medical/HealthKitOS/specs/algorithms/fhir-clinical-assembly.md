# FHIR R4 clinical and population assembly

Phase 3.12. This integrates the existing mapping engines; it does not replace MedMock's clinical
planner or introduce another medical model.

## Inputs and public entry points

- `convertClinicalPatient(source, { referenceMode? })`: complete `ClinicalPatientRecord` (including
  generated extensions), returns a typed `FhirClinicalPatientResult` retaining the input source.
- `convertClinicalPopulation(sources, { referenceMode? })`: ordered array of complete records,
  returns a typed `FhirClinicalPopulationResult`.
- `FhirFaker.clinicalPatient(options?)`: calls the instance's `MedMock.clinicalPatient` and converts it.
- `FhirFaker.clinicalPopulation(count, options?)`: calls the instance's MedMock once per patient,
  in order, and assembles their graphs. Options are uniform for the call and accept the existing
  clinical profile, age, history, condition, allergy, immunization, visit and administrative gender
  controls, plus `referenceMode`. Mixed profiles can be converted from an ordered input array.
- Reference mode defaults to `relative`; `absolute` uses the existing synthetic base. Other modes
  are rejected before random generation. A count of 0 returns an empty population, without
  validating unused clinical-generation options or advancing the stream. Count must be a safe
  integer between 0 and 1,000 inclusive; the upper bound limits this in-memory API, not a medical
  constraint or a promise of performance for every permitted input.

The converters do not use RNG or the clock. The factory uses its existing advancing seed stream,
not per-patient re-seeding, and reset restores that stream. Generation failure after consuming
random values does not roll back the RNG. Each clinical graph is separate from the independent
fixture ownership maps; do not pass its Patient into independent fixture methods. No global
registry or network is consulted. Separate calls may have overlapping identities, so use population
assembly to check uniqueness when combining graphs.

## Assembly and graph checks

1. Validate the entire source with `validateClinicalPatient`; reject invalid input before mapping.
2. Map Patient, Encounter, Condition, AllergyIntolerance, MedicationRequest in the listed order,
   maintaining source array order.
3. Append vital/physical Observations, laboratory resources (DiagnosticReport, Specimen, analyte
   Observation), Procedure/Immunization, FamilyMemberHistory/social-history Observation, and
   DocumentReference in existing mapper order. The existing document mapper computes its own
   dependent aliases; this phase does not change it.
4. Copy every target identity and associated source key from each local registry into a fresh
   complete registry. `sourceEntries()` returns detached alias arrays referencing immutable
   identities, not the internal maps. Preserve one-to-many and many-to-one target order. Duplicate
   target registration fails, rather than silently replacing resources.
5. Require registry size to equal resource count, every target to exist in this graph, every
   generated reference to resolve locally with matching type and selected reference mode, and
   every Patient reference to identify this graph's patient. No external, contained or versioned
   references are generated. Absolute URLs identify synthetic targets in the local registry;
   they are intentionally not live server endpoints. The R4 reference definition is at
   https://hl7.org/fhir/R4/references.html.
6. Build explicit source coverage and timeline sidecars. Do not treat either sidecar as an R4
   Resource or embed it into the emitted resources.

All 12 supported resource types are available, but not every patient has every type. A healthy
patient need not have conditions, treatment orders, allergies or invasive procedures. The
clinical resource union includes vital-sign, laboratory and social-history Observation variants.

## Coverage and chronology

Coverage rows are ordered: patient, encounters, conditions, allergies, medications, observations,
laboratoryPanels, procedures, immunizations, clinicalNotes, physicalProfile, familyHistory,
socialHistory, timeline. Each row has collection, sourceId, targets (ordered reference array),
and disposition. The primary source record must map to at least one target except:

- `empty-family-history`: recorded family history has zero entries; no negative risk assertion
  or fictitious relative is generated.
- `timeline-metadata`: the source timeline is represented by sidecar events, not a fictitious
  Timeline resource.

The unified registry preserves each original vital ID (both BP component IDs share a target),
measurement-set aliases, physical-profile alias, panel aliases (report, specimen and all analytes),
individual derived analyte/specimen aliases, family entry and social field aliases, all direct
resource source IDs and document IDs. An ambiguous lookup must be disambiguated by resource type
where sufficient; otherwise use `targets`. The source record remains the lossless source for
fields not modeled in FHIR; see each mapping specification for omissions. No claim is made that
all source fields have native R4 representations.

Timeline sidecar preserves every source event, date, kind, record ID, optional encounter ID and
order. `physical-profile` events link to the three measurements for that date only; panel and
reported laboratory events link to the DiagnosticReport. Other events link to the registry
source targets; empty family history can have zero targets. Every other event must resolve.
No within-day ordering, additional encounter or actor is inferred.

## Population assembly

Each source is independently validated and assembled before its registry is merged. This ensures
references cannot accidentally resolve through another patient in the population. Reject duplicate
source keys, including measurement sets, derived aliases, empty family history and timeline IDs,
across patient graphs. Reject duplicate target identities. Do not rewrite any source IDs or
references. Flat resources concatenate patient graphs in input order. Per-patient registries
remain separate and the population registry resolves all targets and aliases. The input array
and source objects are not changed. The `source` property references the input object, not a
clone; outputs, sidecars and registries are mutable by callers, so changes after conversion can
invalidate consistency. Results are not FHIR Bundles; serialize the resource array explicitly.

## Validation boundaries

The assembler checks source validity, identity uniqueness, coverage and closed generated graph
integrity. This is not a general FHIR validator and does not replace the official HL7 validator.
Bundles, generic resource/dataset validation, intentional invalid fixtures and serialization are
later phases. No new dependencies, Core or MedMock changes are required.
