# HealthLint end-to-end acceptance

Baseline: Phase 4.17, commit `ae1ac80`. Phase 4.18 adds acceptance tests only; no production changes.

## Public workflow

The permanent `packages/healthlint/tests/end-to-end.test.ts` suite exercises the public generators and HealthLint API together. Seed 42 and reference date 2026-12-09 fix the synthetic examples. Both English and Slovenian locales are covered.

| Workflow                                             | Expected outcome                                               |
| ---------------------------------------------------- | -------------------------------------------------------------- |
| MedMock clinical patient, JSON and typed patient CSV | Complete, valid, score 100, no findings                        |
| FHIR clinical graph, JSON and NDJSON, closed targets | Equivalent complete reports, score 100                         |
| Generic CSV duplicate key                            | Error at `/1/id`, score 85.71                                  |
| Same duplicate with warning override                 | Valid, score 92.86; original policy restored on next call      |
| Custom rule throws                                   | Incomplete, invalid, null overall and affected category scores |
| Malformed JSON                                       | Input error; subsequent valid analysis succeeds                |

All report exporters are checked for repeatability and report immutability; JSON is checked for lossless report round-trip. Generated source objects are checked for immutability. Typed CSV is a single-table projection, not a full clinical graph.

## Local acceptance gate

Run `pnpm check`, then the Phase 4.18 smoke and the seven retained regression scripts from Phase 4.17. Every command must exit successfully. The earlier FHIR compatibility differences remain documented in [FHIR integration](healthlint-fhir-integration.md); they are not new acceptance failures. See the [algorithm index](healthlint-index.md) for rule scope and reference vectors.

Scores measure configured rule checks, not clinical safety, full FHIR conformance or record-level coverage. Exports are not anonymization. This gate does not establish published-package installation compatibility or controlled performance benchmarks.
