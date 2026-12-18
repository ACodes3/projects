# HealthLint algorithm specification index

Phase 4.17 baseline: 46 built-in rules, seven categories, offline synchronous execution.
The current factory is cumulative; historical phase-specific factory counts in individual
specifications describe their original milestones, not the current registry.

## Processing contracts

- [Input preparation](healthlint-inputs.md): encoding, detection, normalized records and typed CSV.
- [Diagnostics](healthlint-diagnostics.md): issue contract and locations.
- [Rule engine](healthlint-rule-engine.md): execution, ordering and failure isolation.
- [Configuration](healthlint-configuration.md): reusable policy and custom rules.
- [Scoring](healthlint-scoring.md): optional rule-level weighted metrics.
- [Reporting](healthlint-reporting.md): deterministic string exports.

## Rule categories in registration order

| Category     | Rules | Specification                              |
| ------------ | ----: | ------------------------------------------ |
| Structure    |     6 | [Structure](healthlint-structure.md)       |
| Completeness |     5 | [Completeness](healthlint-completeness.md) |
| Identity     |     6 | [Identity](healthlint-identity.md)         |
| Reference    |     7 | [Reference](healthlint-reference.md)       |
| Temporal     |     7 | [Temporal](healthlint-temporal.md)         |
| Clinical     |     7 | [Clinical](healthlint-clinical.md)         |
| Terminology  |     8 | [Terminology](healthlint-terminology.md)   |

See [FHIR integration](healthlint-fhir-integration.md) for compatibility boundaries.
The engine is not an official FHIR validator or a clinical safety certification tool.

## Executable reference vectors

The fixed JSON-compatible vector table in
[`algorithm-vectors.test.ts`](../../packages/healthlint/tests/algorithm-vectors.test.ts)
is the executable reference for this baseline. Expected values are literals, not
computed from the report under test. Each vector checks exact ordered diagnostic
triples (rule ID, pointer, severity), validity, completeness, score, execution
counts, object/JSON parity, JSON report round-trip, CSV row count and input immutability.

| Vector                | Executed rules | Score | Valid |
| --------------------- | -------------: | ----: | ----- |
| Minimal Patient       |             21 |   100 | yes   |
| Invalid logical ID    |             21 | 95.24 | no    |
| Invalid calendar date |             21 | 95.24 | no    |
| Partial date          |             21 |   100 | yes   |
| Duplicate generic key |              7 | 85.71 | no    |
| Missing generic field |              7 | 85.71 | no    |
| Severity override     |             21 | 97.62 | yes   |
| Disabled rule         |             20 |   100 | yes   |
| Scoring disabled      |             21 |  null | yes   |

Reference date is 2026-12-09. Default weights are error 1, warning 0.5 and info 0.
For example, one error among 21 executed rules gives round(100 × 20/21, 2) = 95.24.
These vectors supplement rather than replace the category-specific suites, scoring,
configuration, export and MedMock/FHIR integration tests. They do not cover every rule
or constitute a cross-language conformance suite. Any intentional change to a vector
requires reviewing the corresponding specification and expected behavior.
