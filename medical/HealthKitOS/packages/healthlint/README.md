# @healthkitos/healthlint

Offline healthcare data quality utilities. Private workspace package, version 0.0.1, MIT.

HealthLint currently provides diagnostic construction and input preparation for JSON, CSV,
NDJSON and in-memory records. Rule execution, quality scoring and clinical validation
are not yet implemented.

## Local development

From the HealthKitOS root, run `pnpm install --lockfile-only --offline`, then
`pnpm install --offline --frozen-lockfile` and `pnpm check`. Format only the files
you deliberately change; do not run workspace-wide formatting.
The existing development tools must already be cached locally. No new dependencies,
GitHub Actions, CI/CD pipelines, paid services or runtime network requests are required.

## Diagnostic API

```typescript
import { createHealthLintIssue, countHealthLintIssues } from '@healthkitos/healthlint';

const issue = createHealthLintIssue({
  ruleId: 'identity.duplicate',
  severity: 'error',
  category: 'identity',
  message: 'Duplicate identity.',
  path: '/records/0/id',
  recordIndex: 0,
});

const counts = countHealthLintIssues([issue]);
// { errors: 1, warnings: 0, information: 0 }
```

`isHealthLintSeverity`, `isHealthLintCategory`, `isHealthLintRuleId` and
`isHealthLintPath` validate diagnostic vocabulary and syntax. `createHealthLintIssue`
creates a new diagnostic without changing the supplied object. Evidence is omitted
unless `includeEvidence: true` is passed as the second argument. Evidence is not
cloned or sanitized when enabled. Supply only trusted JSON-compatible evidence.
Messages, identifiers and suggestions can themselves contain sensitive data;
this helper is not a de-identification tool.

The report, configuration and rule result types are exported as contracts for later
implementation phases. No analysis or scoring behavior is implied by these types.

See [the diagnostic specification](../../specs/algorithms/healthlint-diagnostics.md).

## Input preparation

```typescript
import { prepareHealthLintInput } from '@healthkitos/healthlint';

const input = prepareHealthLintInput('id,age\n001,42', {
  encoding: 'csv',
});
// input.format === 'generic'
// input.records[0]?.value: { id: '001', age: '42' }
// input.records[0]?.path === '/0'; line === 2
```

`prepareHealthLintInput` returns a deeply frozen JSON-compatible snapshot, resolved
format, encoding, input shape and record locations. It recognizes FHIR resources,
Bundles, MedMock patients, clinical records, clinical datasets and scenarios by
structural markers, without claiming their clinical validity. Explicit format
selection overrides automatic classification for object/JSON/NDJSON inputs.
CSV uses generic analysis only; it retains cell strings, including leading zeroes.
Semantic mapping must be supplied by a caller before specialized analysis.

Options: `format` (`auto`, `generic`, `medmock`, `fhir-r4`), `encoding` (`json`,
`csv`, `ndjson`), `csvDelimiter` (comma, semicolon or tab) and `maxDepth`
(default 128, allowed 1–256). A `HealthLintInputError` reports a stable code,
JSON Pointer path and optional physical line number without echoing input values.
JSON numbers use JavaScript number semantics; this is not a byte-preserving parser.

See the [input specification](../../specs/algorithms/healthlint-inputs.md).
