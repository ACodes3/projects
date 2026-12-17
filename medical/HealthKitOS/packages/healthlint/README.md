# @healthkitos/healthlint

Offline healthcare data quality utilities. Private workspace package, version 0.0.1, MIT.

Phase 4.2 implements the diagnostic foundation only. It does not yet analyze datasets,
execute rules, calculate scores or validate clinical records.

## Local development

From the HealthKitOS root, run `pnpm install --lockfile-only --offline`, then
`pnpm install --offline --frozen-lockfile`, `pnpm format` and `pnpm check`.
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
