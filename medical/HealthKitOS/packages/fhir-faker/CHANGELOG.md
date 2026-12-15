# FHIR Faker development changelog

## 0.0.1 — Unreleased feature branch

These entries describe implementation milestones, not published npm releases. All packages remain
private workspace packages. Main-branch merge and standalone repository synchronization are Phase
3.20; the broader HealthKitOS release remains separate.

| Phase   | Change                                                                              |
| ------- | ----------------------------------------------------------------------------------- |
| 3.0–3.1 | Feature branch and R4 architecture contracts                                        |
| 3.2     | Package foundation, versioned terminology and quantities                            |
| 3.3     | Logical IDs, synthetic full URLs and source registry                                |
| 3.4     | Patient and Encounter fixtures and conversion                                       |
| 3.5     | Condition and AllergyIntolerance                                                    |
| 3.6     | MedicationRequest and modeled dosage                                                |
| 3.7     | Observation, combined BP and physical measurements                                  |
| 3.8     | Laboratory analytes, DiagnosticReport and Specimen                                  |
| 3.9     | Procedures and immunizations                                                        |
| 3.10    | Family and social history                                                           |
| 3.11    | SOAP DocumentReference attachments and minimal supporting contracts                 |
| 3.12    | Complete clinical patient and population assembly                                   |
| 3.13    | Collection, transaction, batch, searchset and document Bundles                      |
| 3.14    | Offline resource, dataset and Bundle validation; lint compatibility corrections     |
| 3.15    | 25 controlled defects and diagnostic manifests                                      |
| 3.16    | JSON and NDJSON exports; Vitest assertion compatibility correction                  |
| 3.17    | 24 fixed reference cases and 25 regression tests                                    |
| 3.18    | Standalone end-to-end acceptance and persisted file checks                          |
| 3.19    | Current README status, complete API inventory, architecture and usage documentation |

### Compatibility and verification

- Target is FHIR R4 4.0.1 generated subset; no full R4 conformance claim.
- Phase 3.19 changes documentation and adds a standalone documentation verification runner;
  existing production source, fixtures and tests are preserved.
- Last confirmed local workspace result: 557 passing tests in 54 files after Phase 3.16.
- Expected workspace result with Phase 3.17: 582 passing tests in 55 files.
- Retained Phase 3.18 acceptance passed; local Phase 3.17–3.19 acceptance is not established by
  these entries.
- No new runtime dependency or published version is introduced in Phase 3.19.
