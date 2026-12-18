# HealthLint public API

Version 0.0.1 · TypeScript · ESM · Node.js 22 or newer. Import from
`@healthkitos/healthlint` inside the workspace. No external runtime dependencies.

## Engine

| API                                             | Contract                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `createHealthLint(additionalRules?, defaults?)` | Registers 46 built-ins followed by custom rules.                                                 |
| `new HealthLint(rules?, defaults?)`             | Explicit registry; empty by default.                                                             |
| `registerRule(rule)`                            | Registers a trusted synchronous rule; returns the engine. Duplicate IDs are rejected.            |
| `listRules()`                                   | Frozen ordered metadata snapshot; no callbacks or effective policy.                              |
| `analyze(source, options?)`                     | Synchronous analysis returning `HealthLintReport`; invalid input or global configuration throws. |
| `prepareHealthLintInput(source, options?)`      | Frozen normalized input snapshot with record paths and available source locations.               |

## Options

| Option            | Meaning                                                                       |
| ----------------- | ----------------------------------------------------------------------------- |
| `format`          | `auto` (default), `generic`, `medmock`, `fhir-r4`.                            |
| `encoding`        | `json`, `csv`, `ndjson`; omit for automatic handling.                         |
| `csvDelimiter`    | Comma, semicolon or tab.                                                      |
| `maxDepth`        | Default 128; allowed 1–256.                                                   |
| `medmockCsv`      | Explicit `schema`, `collection` and optional `spreadsheetSafe` decoding flag. |
| `referenceDate`   | Explicit reference date; no inferred current date.                            |
| `rules`           | Rule ID map with optional `enabled`, `severity`, `options`.                   |
| `includeEvidence` | Default false; opt-in expected/actual evidence.                               |
| `calculateScore`  | Default false; enables rule-level metrics.                                    |
| `severityWeights` | Partial error/warning/info penalty fractions in [0, 1].                       |

Only the last five options belong to reusable `HealthLintConfiguration`.
`HealthLintOptions` also includes input options. Per-call fields override defaults;
rule options objects replace rather than recursively merge. A supplied weight
object replaces inherited weights; missing weights use built-in defaults.

## Reports and errors

`HealthLintReport` contains `version`, `format`, optional `medmockCsv`, `valid`,
`complete`, `score`, `summary`, `issues`, `ruleResults` and `metrics`.
Complete means at least one successful rule and no failed rules. Valid means
complete with no error findings. Summary includes records, errors, warnings,
information and executed/skipped/failed rule counts. Rule results contain ID,
status, issue count and optional reason. Issues carry rule ID, category, severity,
message and JSON Pointer path, with optional record index, record ID, resource
type, CSV location, suggestion and evidence.

`HealthLintInputError` exposes `code`, `path` and optional `line`. Codes:
`INVALID_OPTIONS`, `INVALID_JSON`, `INVALID_NDJSON`, `INVALID_CSV`, `INVALID_VALUE`,
`INVALID_ROOT`, `UNKNOWN_ENCODING`, `AMBIGUOUS_FORMAT`, `FORMAT_MISMATCH`,
`DEPTH_LIMIT`. Rule callback failures instead appear in `ruleResults`; they do not
commit partial findings or expose exception messages.

## Custom rules and diagnostics

`HealthLintRule` defines `id`, `description`, `category`, `severity`, `formats`,
`evaluate(context)` and optional `validateOptions(options)`. Context contains
frozen `input`, `options`, `includeEvidence` and optional `referenceDate`.
Callbacks must be synchronous and trusted. Findings must match the owning rule
ID and category; effective severity comes from the rule definition or override.

`createHealthLintIssue(issue, options?)` constructs a diagnostic;
`countHealthLintIssues(issues)` counts errors, warnings and information.
`isHealthLintCategory`, `isHealthLintSeverity`, `isHealthLintRuleId` and
`isHealthLintPath` validate diagnostic vocabulary and syntax.
`HEALTHLINT_VERSION`, `HEALTHLINT_DIAGNOSTIC_VERSION`, `HEALTHLINT_CATEGORIES`
and `HEALTHLINT_SEVERITIES` expose version and vocabulary constants. The category
vocabulary also includes `fhir`, available to custom rules; no built-in rule uses it.

## Built-in catalog

The following IDs are in registration order. Each group has a corresponding
exported rule array and detailed algorithm specification.

### Structure

`HEALTHLINT_STRUCTURAL_RULES` · [Specification](../../../specs/algorithms/healthlint-structure.md)

| Rule ID                         | Default severity | Formats                   |
| ------------------------------- | ---------------- | ------------------------- |
| `structure.record-object`       | error            | generic, medmock, fhir-r4 |
| `structure.medmock-collections` | error            | medmock                   |
| `structure.medmock-fields`      | error            | medmock                   |
| `structure.fhir-resource-type`  | error            | fhir-r4                   |
| `structure.fhir-containers`     | error            | fhir-r4                   |
| `structure.fhir-bundle`         | error            | fhir-r4                   |

### Completeness

`HEALTHLINT_COMPLETENESS_RULES` · [Specification](../../../specs/algorithms/healthlint-completeness.md)

| Rule ID                               | Default severity | Formats |
| ------------------------------------- | ---------------- | ------- |
| `completeness.generic-fields`         | error            | generic |
| `completeness.medmock-records`        | error            | medmock |
| `completeness.medmock-clinical`       | error            | medmock |
| `completeness.fhir-required-elements` | error            | fhir-r4 |
| `completeness.fhir-bundle`            | error            | fhir-r4 |

### Identity

`HEALTHLINT_IDENTITY_RULES` · [Specification](../../../specs/algorithms/healthlint-identity.md)

| Rule ID                        | Default severity | Formats |
| ------------------------------ | ---------------- | ------- |
| `identity.generic-keys`        | error            | generic |
| `identity.medmock-id`          | error            | medmock |
| `identity.medmock-duplicate`   | error            | medmock |
| `identity.fhir-logical-id`     | error            | fhir-r4 |
| `identity.fhir-duplicate`      | error            | fhir-r4 |
| `identity.fhir-bundle-fullurl` | error            | fhir-r4 |

### Reference

`HEALTHLINT_REFERENCE_RULES` · [Specification](../../../specs/algorithms/healthlint-reference.md)

| Rule ID                       | Default severity | Formats |
| ----------------------------- | ---------------- | ------- |
| `reference.generic-keys`      | error            | generic |
| `reference.medmock-targets`   | error            | medmock |
| `reference.medmock-ownership` | error            | medmock |
| `reference.fhir-targets`      | error            | fhir-r4 |
| `reference.fhir-contained`    | error            | fhir-r4 |
| `reference.fhir-type`         | error            | fhir-r4 |
| `reference.fhir-bundle`       | error            | fhir-r4 |

### Temporal

`HEALTHLINT_TEMPORAL_RULES` · [Specification](../../../specs/algorithms/healthlint-temporal.md)

| Rule ID                   | Default severity | Formats |
| ------------------------- | ---------------- | ------- |
| `temporal.generic-fields` | error            | generic |
| `temporal.generic-order`  | error            | generic |
| `temporal.medmock-values` | error            | medmock |
| `temporal.medmock-order`  | error            | medmock |
| `temporal.medmock-bounds` | error            | medmock |
| `temporal.fhir-values`    | error            | fhir-r4 |
| `temporal.fhir-periods`   | error            | fhir-r4 |

### Clinical

`HEALTHLINT_CLINICAL_RULES` · [Specification](../../../specs/algorithms/healthlint-clinical.md)

| Rule ID                           | Default severity | Formats |
| --------------------------------- | ---------------- | ------- |
| `clinical.medmock-demographics`   | error            | medmock |
| `clinical.medmock-physical`       | error            | medmock |
| `clinical.medmock-laboratory`     | error            | medmock |
| `clinical.medmock-dosage`         | error            | medmock |
| `clinical.medmock-social-history` | error            | medmock |
| `clinical.fhir-observation`       | error            | fhir-r4 |
| `clinical.fhir-condition`         | error            | fhir-r4 |

### Terminology

`HEALTHLINT_TERMINOLOGY_RULES` · [Specification](../../../specs/algorithms/healthlint-terminology.md)

| Rule ID                            | Default severity | Formats |
| ---------------------------------- | ---------------- | ------- |
| `terminology.generic-values`       | error            | generic |
| `terminology.medmock-codes`        | error            | medmock |
| `terminology.medmock-measurements` | error            | medmock |
| `terminology.medmock-laboratory`   | error            | medmock |
| `terminology.fhir-coding`          | error            | fhir-r4 |
| `terminology.fhir-concepts`        | error            | fhir-r4 |
| `terminology.fhir-quantities`      | error            | fhir-r4 |
| `terminology.fhir-measurements`    | error            | fhir-r4 |

## Report exporters

All return strings and accept a typed report without mutating it.

| API                        | Options and output                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `exportHealthLintJSON`     | `pretty` defaults to true; full report including evidence.                           |
| `exportHealthLintCSV`      | `delimiter` defaults to comma; `spreadsheetSafe` defaults to true; diagnostics only. |
| `exportHealthLintMarkdown` | Summary, category metrics, diagnostics and rule execution.                           |
| `exportHealthLintText`     | Plain-text equivalent of the human-readable report.                                  |

Option types are `HealthLintJsonExportOptions` and `HealthLintCsvExportOptions`.
Non-JSON exports omit explicit evidence fields but do not anonymize data.
See [reporting](../../../specs/algorithms/healthlint-reporting.md) and
[scoring](../../../specs/algorithms/healthlint-scoring.md) for precise contracts.
