# Controlled invalid FHIR fixture generation

## Scope and separation

Phase 3.15 provides an explicit, deterministic negative-fixture API for the HealthKitOS FHIR R4 generated subset. It does not modify FhirFaker, MedMock, clinical mappers, Bundle constructors or the Phase 3.14 validator. It tests the validator's existing contract, not full external HL7 conformance. The input must pass the appropriate baseline validator before injection.

Public functions:

- `createInvalidFHIRResource(input, defect, options?)`
- `createInvalidFHIRDataset(input, defect, options?)`
- `createInvalidFHIRBundle(input, defect, options?)`
- `FHIR_DEFECT_CODES`: immutable ordered list of supported defect identifiers.

Each input is accepted as `unknown` so malformed input can be rejected using the same validators. `FhirDefectOptions.target` is an original resource identity, never an index. `existingTargets` has exactly the semantics of the existing Bundle validator (explicit destination identities, not verified server state); it is forbidden in resource and dataset calls.

## Algorithm

1. Check the requested defect and option keys. Reject an invalid explicit identity. Reject existing-target context outside Bundle scope.
2. Validate the original input using the resource, dataset or Bundle API. Reject errors. A valid searchset may have warnings. Reject a Bundle in the resource API.
3. Recursively copy validated JSON, preserving array order and property order without calling `toJSON`. Original resources, nested children and source arrays are not mutated.
4. Enumerate eligible resource objects in input order. For an explicit target, restrict selection to the exact original `resourceType/id`. For search-total and document-identifier defects select the Bundle root identity. There is no random selection or clock access.
5. Choose the first candidate with the required resource type and fields. Derive the mutation path and expected diagnostic independently of the actual validator report. If no eligible candidate exists, throw. For a dangling reference, pick the first unused `missing-test-target-N` ID for the original target type, accounting for both local resources and declared existing batch targets. Retain the original relative or absolute representation.
6. Apply precisely one logical mutation: add, replace, remove, or append. Removing a dataset target splices the array; the expected diagnostic path reflects the dependent resource's new array index. Duplicate-resource appends a copy, not a shared object.
7. Validate the modified fixture. Require an invalid report and at least one error with the exact predicted code and path. A missing diagnostic is an implementation failure, not an accepted negative fixture.
8. Return `fixture`, `manifest`, `baseline`, and `validation`. The manifest's before and after values are independent JSON copies. Omit before for additions/appends and after for deletions. The fixture is typed as `FhirFixtureJson`, not a valid resource type.

A single mutation can cause multiple structural or graph errors; all actual issues are retained. The primary contract is the selected code and exact JSON path, not an exclusive error count. Subsequent mutation of returned fixture or report objects is the caller's responsibility. The API does not repair input, retry random defects, or permit stacking mutations on a previously invalid fixture.

## Defect catalog

R = independent resource, D = dataset, B = Bundle. R/D/B eligibility also depends on the specified resource type and available fields.

| Defect                          | Scope | Target and mutation                                                      | Expected diagnostic                                 |
| ------------------------------- | ----- | ------------------------------------------------------------------------ | --------------------------------------------------- |
| `missing-id`                    | R/D/B | Remove resource id                                                       | `REQUIRED`, `.id`                                   |
| `invalid-id`                    | R/D/B | Replace id with a slash-containing ID                                    | `INVALID_ID`, `.id`                                 |
| `unknown-field`                 | R/D/B | Add unsupported `healthkitosInvalidField`                                | `UNSUPPORTED_FIELD`, added field                    |
| `missing-patient-name`          | R/D/B | Remove Patient name                                                      | `REQUIRED`, `.name`                                 |
| `invalid-birth-date`            | R/D/B | Set impossible Patient date `2026-02-30`                                 | `INVALID_DATE`, `.birthDate`                        |
| `invalid-status`                | R/D/B | Replace an existing modeled status                                       | `INVALID_CODE`, `.status`                           |
| `invalid-observation-code`      | R/D/B | Replace Observation concept with unrecognized code                       | `INVALID_CODE`, `.code`                             |
| `invalid-quantity`              | R/D/B | Replace Observation quantity unit                                        | `INVALID_QUANTITY`, `.valueQuantity`                |
| `conflicting-observation-value` | R/D/B | Add string choice to quantity Observation                                | `INVALID_CHOICE`, resource path                     |
| `reversed-encounter-period`     | R/D/B | Reverse date order of finished Encounter                                 | `CHRONOLOGY`, `.period`                             |
| `reversed-lab-range`            | R/D/B | Raise interval low above high                                            | `LAB_RANGE`, `.referenceRange`                      |
| `invalid-vaccine-dose`          | R/D/B | Set doseNumberPositiveInt to zero                                        | `TYPE`, `.protocolApplied[0].doseNumberPositiveInt` |
| `corrupt-soap-attachment`       | R/D/B | Replace first attachment data with invalid Base64                        | `ATTACHMENT`, `.content[0].attachment`              |
| `broken-reference`              | D/B   | Change typed subject/patient/encounter reference to absent ID            | `UNRESOLVED_REFERENCE`, reference field             |
| `mismatched-reference-type`     | R/D/B | Make declared type disagree with reference string                        | `INVALID_REFERENCE`, reference field                |
| `wrong-reference-target`        | R/D/B | Replace a typed clinical reference with Organization                     | `REFERENCE_TYPE`, reference field                   |
| `cross-patient-reference`       | D     | Replace encounter-linked Patient subject with another in-dataset Patient | `PATIENT_MISMATCH`, `.encounter`                    |
| `duplicate-resource`            | D     | Append duplicate logical identity                                        | `DUPLICATE_ID`, appended `.id`                      |
| `missing-target`                | D     | Remove a referenced Patient                                              | `UNRESOLVED_REFERENCE`, dependent reference path    |
| `invalid-bundle-full-url`       | B     | Append history suffix to entry fullUrl                                   | `BUNDLE_FULL_URL`, entry `.fullUrl`                 |
| `missing-bundle-request`        | B     | Remove write entry request                                               | `BUNDLE_REQUEST`, entry `.request`                  |
| `invalid-bundle-request`        | B     | Replace write entry URL with an invalid request URL                      | `BUNDLE_REQUEST`, entry `.request.url`              |
| `invalid-search-total`          | B     | Searchset with matches: set total to zero                                | `BUNDLE_SEARCH`, `$.total`                          |
| `missing-document-identifier`   | B     | Remove document Bundle identifier                                        | `REQUIRED`, `$.identifier`                          |
| `invalid-document-narrative`    | R/D/B | Replace Composition XHTML with invalid generated-format narrative        | `NARRATIVE`, `.text`                                |

Resource paths are `$`, `$[index]`, or `$.entry[index].resource` depending on scope. Bundle-entry metadata paths omit `.resource`. The mutation path can differ from the diagnostic path: for example the laboratory low value is changed but the validator diagnoses the interval as a whole; the missing-target mutation removes a Patient but the validator diagnoses the dependent reference. Both paths are recorded.

## Reference policies

- A single resource validator does not resolve its reference targets, so dangling-reference and removed-target fixtures require a graph scope.
- Searchset pages may intentionally omit targets, so `broken-reference` is not available for searchset Bundles. Structural reference corruption remains available. Search warnings alone are never accepted as proof of a negative fixture.
- The batch baseline and final validation receive the identical explicitly supplied `existingTargets` context.
- Cross-patient fixtures keep both patients present so all subject identities remain resolvable; the defect is the relationship mismatch, not a missing identity.
- Relative and synthetic absolute references remain deterministic. No HTTP requests, external lookups or destination mutations are performed.

## Acceptance and limitations

All 25 defect recipes must be tested against independently specified diagnostic codes, including the complete generated clinical and Bundle subsets. Test target selection, invalid baseline rejection, unsupported targets/scopes, source deep-copy isolation, deterministic results, stable diagnostic paths, unused reference IDs, preserved batch context, safe handling of invalid JSON accessors, and normal generation/reset regressions.

Smoke verification exercises the standard 160-patient seed/locale/profile population, eight extended age-specific histories, eight additional five-patient populations, and a separate two-patient catalog workload. Every injected fixture is independently revalidated; selected repeated injections verify deterministic reports. The smoke script keeps aggregate counters and a small set of explicit examples rather than accumulating all mutated graphs in memory.

The fixture engine is a deterministic contract test of the existing generated-subset validator. It is not a general fuzzing engine, arbitrary JSON patch language, clinical safety evaluator, or substitute for official HL7 validation. There is no automatic injection in valid generation. Only explicitly requested synthetic test cases are corrupted.
