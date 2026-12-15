# FHIR Faker end-to-end functional acceptance (Phase 3.18)

## Purpose and prerequisites

Run this gate against the built workspace, not a mock of the FHIR API. It uses the
package manifest's public entry point and the built MedMock package. No production
source, dependency or existing test is replaced. Phase 3.17 fixed vectors must be
installed before running this gate. From the HealthKitOS root:

```powershell
pnpm check
if ($LASTEXITCODE -ne 0) { throw 'Workspace quality gate failed.' }
node --max-old-space-size=8192 specs/acceptance/fhir-end-to-end.mjs
if ($LASTEXITCODE -ne 0) { throw 'FHIR end-to-end acceptance failed.' }
```

The expected workspace baseline is 582 tests in 55 files, assuming Phase 3.17 is
installed. The standalone acceptance gate adds no Vitest test count. The 8 GiB
heap ceiling is a runner option, not a runtime dependency or library setting.

## Acceptance matrix

| Gate                         | Required coverage                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Standard clinical generation | 160 patients: 2 locales, 4 profiles, seeds 1–20; both reference modes per profile and locale      |
| Extended age cases           | 8 patients: ages 0, 4, 11, 70 in each locale, long history                                        |
| Populations                  | 8 populations of 5 patients; unique patient identities and valid graph                            |
| Independent conversion       | Compare explicit MedMock conversion to direct FhirFaker generation; source and coverage unchanged |
| Export                       | Exact JSON and NDJSON round trips, type-grouped CRLF files, order and attachment sizes            |
| Bundles                      | Collection, transaction PUT and POST, batch with declared targets, searchset and document         |
| Negative fixtures            | 7 corruptions independently validated after explicit export and disk readback                     |
| Fixed vectors                | All 24 Phase 3.17 cases exactly compared, without rewriting the vector file                       |

The acceptance runner persists a separate seed-42 example, grouped NDJSON files,
all six representative Bundle variants, and labeled invalid fixtures with their
manifests. Each persisted artifact is read back as UTF-8 and compared. Invalid
fixtures must be rejected by default exporters, and explicitly opted-in exports
must retain the intended diagnostic code and path when independently revalidated.
Batch targets must be supplied rather than silently inferred. Search page warnings
are permitted when the validator marks the page valid.

## Pass and failure evidence

The output directory is `output/fhir-faker/phase-3.18`. The runner writes
`verification.json` with counters, coverage, `passed`, and a `failures` array.
A caught failure records the stage and message and sets a nonzero process exit
code. Only successful completion prints `FHIR end-to-end functional acceptance: PASS`.
Require both the marker and a zero exit code; do not infer success from partial
progress or an old output file. Process termination before report creation is a
failure. Counters include the separately persisted sample where applicable, but
patient matrix counters exclude the sample and fixed-vector cases. `resources`
and `references` count dataset validations, not repeated Bundle validations.

## Scope and limitations

This gate verifies the HealthKitOS generated R4 subset and its offline validators,
not all possible R4 resources or independent HL7 conformance. It does not submit
transactions to a live FHIR server, claim Bulk Data server compliance, or publish
packages. Official validator and server interoperability checks are separate
activities. The sample artifacts contain synthetic data only. Do not commit the
output directory or deliberately corrupted fixtures as valid clinical examples.
