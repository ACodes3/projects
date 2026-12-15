# FHIR Faker portable specification and reference vectors

Version: 1.0.0. Target: HealthKitOS generated FHIR R4 subset (4.0.1).

## Purpose and normative scope

These vectors freeze the observable output of the TypeScript reference implementation after Phase 3.16. They are synthetic interoperability fixtures, not a medical knowledge base, a complete FHIR profile, an official HL7 conformance suite, or proof of destination-server acceptance. The algorithms below refer to the existing package contracts, not alternative implementations. No runtime package imports this harness.

## Specification map

Implement the following in dependency order. Existing Core and MedMock specifications define the random generator, calendar arithmetic, terminology and clinical source record. The FHIR layer does not generate independent clinical histories during conversion.

| Contract                                     | Specification                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| Seeded randomness, calendar and identifiers  | [mulberry32](mulberry32.md), [dates](dates.md), [identifiers](identifiers.md) |
| Clinical source                              | [clinical engine](clinical-engine.md)                                         |
| FHIR identity, references and source aliases | [FHIR identities](fhir-identities.md)                                         |
| Terminology and quantity units               | [FHIR terminology](../datasets/fhir-terminology.md)                           |
| Demographics and encounters                  | [Patient and Encounter](fhir-patient-encounter.md)                            |
| Conditions and allergies                     | [Condition and AllergyIntolerance](fhir-condition-allergy.md)                 |
| Treatment and dosage                         | [MedicationRequest](fhir-medication-request.md)                               |
| Measurements and BP                          | [Observations](fhir-observations.md)                                          |
| Laboratory results and specimen linkage      | [Laboratories](fhir-laboratories.md)                                          |
| Procedures and vaccinations                  | [Interventions](fhir-interventions.md)                                        |
| Family and social history                    | [History](fhir-history.md)                                                    |
| Clinical notes and attachment encoding       | [Documents](fhir-documents.md)                                                |
| Clinical and population graph assembly       | [Clinical assembly](fhir-clinical-assembly.md)                                |
| Bundle envelopes and reference policies      | [Bundles](fhir-bundles.md)                                                    |
| Structural and graph diagnostics             | [Validation](fhir-validation.md)                                              |
| Explicit negative testing                    | [Invalid fixtures](fhir-invalid-fixtures.md)                                  |
| JSON and NDJSON serialization                | [Exports](fhir-exports.md)                                                    |

## Cross-language reproducibility

1. Initialize a fresh generator with the specified unsigned seed, locale and explicit reference date. Preserve draw order. Do not substitute system time, host locale, random UUIDs or an unseeded random source.
2. Generate or convert the exact clinical source according to the recipe. A clinical result contains the original source, generated resources, patient, coverage and timeline; source metadata is not inserted into the FHIR resources as arbitrary fields.
3. Preserve source identifiers and derive secondary logical IDs using the length-prefixed identity algorithm. Resolve relative and synthetic absolute references to the same identities. Preserve registry insertion order, source alias order and one-to-many relationships.
4. Emit the modeled FHIR fields, units, statuses and chronology without inventing missing clinical data. Keep arrays ordered; omit absent optional properties. Preserve attachment base64 bytes and UTF-8 content.
5. For Bundles, use caller-controlled identity, timestamp, type and method; keep the resource order, full URLs and entry metadata specified by the workflow. A transaction POST uses absolute internal references; batch external references need explicit declarations; partial search results may report warnings. A document starts with a Composition and has a closed reachable graph.
6. Validate the original input before defect injection or export. Compare complete reports including code, severity, path, message, identity when present, and counters. Invalid fixtures are intentional outputs, never ordinary valid generation.
7. For semantic JSON comparisons, compare object keys and values independent of object member order, and compare arrays positionally. Strings must be equal, including Unicode; numbers are compared by their JSON numeric value. Do not normalize text or omit empty arrays. The explicit serialized strings are stronger byte-level vectors: UTF-8, no BOM, original insertion order, compact JSON or two-space pretty JSON, no terminal newline for JSON; LF-terminated mixed NDJSON and CRLF-terminated grouped NDJSON. Group keys are sorted; records retain their order. A byte-level port must reproduce the reference implementation's field insertion and JSON number/string encoding as well as its data.

## Fixed catalog

`../test-vectors/fhir-reference-vectors.json` is the authoritative expected-output snapshot for this version. Top-level fields are `version`, `fhirVersion`, and ordered `cases`. Each case has a unique `id`, `inputs`, and `expected` value. `fhir-reference-cases.mjs` provides the executable recipes, independent of the stored expectations. The companion declaration is only for TypeScript test tooling.

| Cases                                | Recipe and expected value                                                                                                                                                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clinical-en-*`, `clinical-sl-*` (8) | Seed 1, date 2026-12-09; all four profiles per locale; EN relative and SL absolute references. Full source and converted graph, coverage, timeline, identities, aliases and validation report.                                                  |
| `clinical-pediatric`                 | Seed 42, SL, healthy, age exactly 4, relative references; full clinical snapshot.                                                                                                                                                               |
| `clinical-seed42`                    | Seed 42, SL, default clinical request; full clinical snapshot.                                                                                                                                                                                  |
| `population`                         | Seed 42, SL, two healthy patients, absolute references; member snapshots, combined identity registry and alias order, flattened resource order and combined validation.                                                                         |
| `basic-reset`                        | Seed 42, SL, generate Patient, finished Encounter and heart-rate Observation (`HK-OBS-001`, value 80); reset and repeat. Both arrays and validation report.                                                                                     |
| `bundle-collection`                  | Basic graph, default collection reference mode.                                                                                                                                                                                                 |
| `bundle-transaction`                 | Basic graph, POST transaction.                                                                                                                                                                                                                  |
| `bundle-batch`                       | Encounter only, PUT, Patient declared as an existing target.                                                                                                                                                                                    |
| `bundle-searchset`                   | Observation only, explicit self URL, total 5; expected unresolved-target warnings.                                                                                                                                                              |
| `bundle-document`                    | Basic graph plus explicit synthetic Organization, fixed timestamp, persistent identifier and Composition; escaped section text.                                                                                                                 |
| `exports-unicode`                    | Basic graph with family name `Korošec 🩺` followed by LF and `Ž`; exact JSON, NDJSON and grouped strings; empty dataset exports.                                                                                                                |
| `negative-*` (6)                     | Missing ID, invalid date, broken reference, duplicate resource, invalid Bundle request, invalid full URL. Expected fixture, mutation manifest, baseline and failure report; default export rejection report and explicitly allowed JSON output. |

Every basic graph uses seed 42, SL, date 2026-12-09, a finished Encounter and an Observation with the stated code/value. Each Bundle case stores the entire envelope, its validation options and report, compact and pretty JSON, preserved NDJSON, entry-extracted NDJSON and grouped NDJSON. The executable recipes specify exact fixed IDs and document values. Each negative recipe starts from a fresh valid graph, then invokes one explicit defect. The negative catalog is representative, not a replacement for the complete 25-defect suite from Phase 3.15.

## Verification and maintenance

Run `pnpm check` from the workspace root. The reference-vector test checks the complete ordered recipe catalog and every fixed expected value. The separate Phase 3.17 smoke runner loads compiled package exports, repeats the entire catalog twice, and compares each run against the checked-in snapshots. Neither verification path writes or regenerates expectations.

Regeneration is a deliberate compatibility decision, never an automatic test repair:

```sh
pnpm build
node specs/test-vectors/generate-fhir-reference-vectors.mjs --write
pnpm format
pnpm check
```

Review changes to source inputs, resources, registry, reports and byte strings. A changed fixture can indicate a real regression. Update the vector version when intentionally changing the published reference contract and record the reason. Keep the existing identity vectors as an independent, smaller contract. These fixtures were generated from the reference implementation, so they establish regression reproducibility, not independent proof of clinical or standards correctness.
