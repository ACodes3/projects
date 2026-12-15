# FHIR Faker architecture

## Data and utility flow

```text
Core (seeded randomness, identifiers, calendar)
  -> MedMock (synthetic clinical model)
    -> FHIR Faker (mapping, graph assembly, interoperability fixtures)
```

Arrows show upstream-to-downstream use. FHIR Faker depends on Core and MedMock; neither depends on FHIR Faker. Generation uses MedMock
as its clinical authority. Mapping does not draw random numbers. Explicit reference dates and
seeded streams make the same sequence of calls reproducible. Different call order or options may
change results. No network, external terminology server, database or live clinical system is needed.

## Layers

| Layer               | Responsibility                                                                     |
| ------------------- | ---------------------------------------------------------------------------------- |
| `models/`, `types/` | Typed options and deliberately narrow R4 data contracts                            |
| `terminology/`      | Versioned local concepts, explicit LOINC vital mappings and known UCUM units       |
| `references/`       | Logical IDs, synthetic full URLs, typed links and source-alias registry            |
| `mappers/`          | Source-preserving conversion, one-to-many mappings and complete graph assembly     |
| `fhir-faker.ts`     | Independent fixture state, clinical generation and seeded population orchestration |
| `bundles/`          | Workflow-dependent envelopes, request/search metadata and document narratives      |
| `validation/`       | JSON structure, supported resource fields, graph and modeled clinical consistency  |
| `fixtures/`         | Explicit negative mutations with baseline and diagnostic evidence                  |
| `exporters/`        | Validated in-memory JSON, mixed NDJSON and grouped NDJSON                          |
| `index.ts`          | Sole supported public entry point                                                  |

## Resource coverage

| Resource                                               | Generation or construction path                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Patient, Encounter                                     | Independent methods and clinical mapping                                                   |
| Condition, AllergyIntolerance, MedicationRequest       | Independent methods and clinical mapping                                                   |
| Observation                                            | Independent measurements, combined BP, physical snapshots, lab analytes and social history |
| DiagnosticReport, Specimen                             | Laboratory panel conversion                                                                |
| Procedure, Immunization                                | Modeled intervention conversion                                                            |
| FamilyMemberHistory                                    | Source-reported family history                                                             |
| DocumentReference                                      | Source SOAP notes with text and JSON attachments                                           |
| Composition                                            | Explicit caller-supplied authorship and narrative                                          |
| Organization, Practitioner, PractitionerRole, Location | Minimal caller-supplied supporting resources                                               |
| Bundle                                                 | Five supported workflow constructors                                                       |

Medication and MedicationStatement appear in the reserved identity vocabulary, but are not
implemented resource generation or validation profiles. The 12 clinical resource types are emitted
as applicable, not forced into each patient. Supporting resources are not fabricated to fill gaps.

## Identity, ownership and data flow

A complete clinical source is first validated by MedMock. Individual mappers preserve source IDs
or derive deterministic IDs for split/combined records. The registry tracks one-to-many aliases,
including combined blood pressure, laboratories and timeline links. Graph assembly verifies unique
identities, same-patient ownership and closed links. The original source is retained by reference;
conversion does not mutate it. The returned graph is not frozen. A population combines isolated
patient graphs and rejects identity collisions. Clinical registries are separate from independent
fixture tracking. Relative references use `Type/id`; absolute references use the synthetic base.

Bundles copy data and normalize typed references for the chosen workflow. Embedded SOAP bytes
remain unchanged. Collection and document graphs are closed; PUT transactions use relative links,
POST transactions use absolute source full URLs. Batch writes are independent and external targets
must be declared. Searchsets allow absent page targets and report warnings. No server state is
verified. Documents require explicit authorship, a persistent identifier, timestamp, a leading
Composition and a reachable single-patient graph. Plain-text narrative is escaped.

Validation is read-only. Negative fixtures start from a valid baseline, copy JSON, inject one
logical mutation and confirm the predicted error and path. Exports validate input, preserve the
original envelope by default and return strings or a map of strings, not files. Explicit entry
extraction discards Bundle metadata without rewriting references.

## Specification index

- [Bundles](../../../specs/algorithms/fhir-bundles.md)
- [Clinical assembly](../../../specs/algorithms/fhir-clinical-assembly.md)
- [Condition allergy](../../../specs/algorithms/fhir-condition-allergy.md)
- [Documents](../../../specs/algorithms/fhir-documents.md)
- [Exports](../../../specs/algorithms/fhir-exports.md)
- [History](../../../specs/algorithms/fhir-history.md)
- [Identities](../../../specs/algorithms/fhir-identities.md)
- [Interventions](../../../specs/algorithms/fhir-interventions.md)
- [Invalid fixtures](../../../specs/algorithms/fhir-invalid-fixtures.md)
- [Laboratories](../../../specs/algorithms/fhir-laboratories.md)
- [Medication request](../../../specs/algorithms/fhir-medication-request.md)
- [Observations](../../../specs/algorithms/fhir-observations.md)
- [Patient encounter](../../../specs/algorithms/fhir-patient-encounter.md)
- [Reference vectors](../../../specs/algorithms/fhir-reference-vectors.md)
- [Validation](../../../specs/algorithms/fhir-validation.md)
- [Terminology dataset](../../../specs/datasets/fhir-terminology.md)
- [Fixed reference vectors](../../../specs/test-vectors/fhir-reference-vectors.json)
- [End-to-end acceptance](../../../specs/acceptance/fhir-end-to-end.md)
- [Documentation verification runner](../../../specs/acceptance/fhir-documentation.mjs)
- [MedMock clinical engine](../../../specs/algorithms/clinical-engine.md)
- [Core package](../../core/README.md)
- [MedMock package](../../medmock/README.md)

## Boundaries

The package implements the HealthKitOS-generated R4 subset, not every allowed R4 field, extension,
profile or terminology. Local medical codes are not asserted to be SNOMED CT, ICD or standardized
medication mappings. No clinical safety claim, server transaction verification, Bulk Data protocol,
regulatory compliance or official HL7 certification is implied. Synthetic names and addresses may
coincidentally resemble real ones; never use fixtures for real-world correspondence or patient care.
