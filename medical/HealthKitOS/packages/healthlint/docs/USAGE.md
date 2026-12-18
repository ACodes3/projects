# HealthLint usage and troubleshooting

Run examples inside the built HealthKitOS workspace. Use synthetic data for
experiments; review any sensitive diagnostic content before sharing reports.

## Generic CSV policy and scoring

```js
import { createHealthLint, exportHealthLintJSON } from '@healthkitos/healthlint';

const lint = createHealthLint([], {
  calculateScore: true,
  rules: { 'identity.generic-keys': { options: { keyFields: ['id'] } } },
});
const csv = 'id,name\na,One\na,Two';
const report = lint.analyze(csv, { encoding: 'csv' });
console.log(report.valid, report.score); // false, 85.71
console.log(exportHealthLintJSON(report));
const warning = lint.analyze(csv, {
  encoding: 'csv',
  rules: { 'identity.generic-keys': { severity: 'warning' } },
});
console.log(warning.valid, warning.score); // true, 92.86
```

Generic CSV preserves strings and leading zeroes. Generic rules need explicit
field configuration; a clean report is not evidence that an inferred schema was checked.

## MedMock integration

```js
import { MedMock, exportClinicalPatientCSV } from '@healthkitos/medmock';
import { createHealthLint } from '@healthkitos/healthlint';

const referenceDate = '2026-12-09';
const record = new MedMock({ seed: 42, locale: 'sl', referenceDate }).clinicalPatient({
  profile: 'healthy',
});
const lint = createHealthLint([], { referenceDate, calculateScore: true });
const report = lint.analyze(record);
const table = exportClinicalPatientCSV(record).patients;
const typed = lint.analyze(table, {
  medmockCsv: { schema: 'clinical', collection: 'patients' },
});
console.log(report.score, typed.score); // 100, 100
```

Typed CSV validates one declared table, not a reconstructed clinical graph.
Use complete objects or JSON for related-table checks. Match the exact exported
headers and delimiter. Reverse spreadsheet escapes only for known safe exports.

## FHIR Faker integration

```js
import { FhirFaker, exportFHIRNDJSON } from '@healthkitos/fhir-faker';
import { createHealthLint, exportHealthLintMarkdown } from '@healthkitos/healthlint';

const referenceDate = '2026-12-09';
const { resources } = new FhirFaker({ seed: 42, locale: 'en', referenceDate }).clinicalPatient({
  profile: 'healthy',
});
const lint = createHealthLint([], { referenceDate, calculateScore: true });
const report = lint.analyze(exportFHIRNDJSON(resources), {
  encoding: 'ndjson',
  rules: { 'reference.fhir-targets': { options: { closed: true } } },
});
console.log(report.valid, report.score); // true, 100
console.log(exportHealthLintMarkdown(report));
```

Closed reference checking is appropriate for a complete supplied graph. Leave
it open for standalone resources or partial search results. The engine is not an
official R4 validator; see the [FHIR compatibility boundaries](../../../specs/algorithms/healthlint-fhir-integration.md).

## Custom synchronous rule

```js
import { createHealthLint } from '@healthkitos/healthlint';

const rule = {
  id: 'example.require-records',
  description: 'Require at least one record.',
  category: 'structure',
  severity: 'error',
  formats: ['generic'],
  evaluate: ({ input }) =>
    input.records.length
      ? []
      : [
          {
            ruleId: 'example.require-records',
            category: 'structure',
            severity: 'error',
            message: 'No prepared records.',
            path: '',
          },
        ],
};
const report = createHealthLint([rule]).analyze([]);
console.log(report.valid); // false
```

Use `validateOptions` for rule-specific option checks. Throw on invalid options;
return nothing on success. Never run untrusted callbacks: custom rules are not sandboxed.

## Troubleshooting

| Symptom                      | Action                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| Input error before analysis  | Inspect error code, pointer and optional line; verify encoding and JSON-compatible values. |
| Wrong automatic format       | Supply explicit format for damaged or ambiguous fixtures.                                  |
| CSV values remain strings    | Generic CSV is intentionally string-only; use explicit MedMock mapping when applicable.    |
| No score                     | Enable scoring; inspect failed rules and whether any rule executed.                        |
| Score 100 but findings exist | Zero-weight findings can coexist with a perfect score; inspect validity and diagnostics.   |
| Unexpected missing reference | Check closed-reference policy and whether the target graph was supplied.                   |
| Incomplete report            | Inspect ruleResults; a failed callback is not a successful check.                          |
| Unexpected inherited options | Per-rule options replace the entire inherited object; use an empty object to clear it.     |
| Sensitive report content     | Disable evidence and review messages, identifiers and paths; exports are not anonymizers.  |

## Scope and reproducibility

Pin generator seed, locale, reference date, input and rule policy when comparing
results. Scores count executed rules, not records, and are not comparable across
arbitrary policies. No clinical safety, complete terminology coverage, official
FHIR conformance or regulatory compliance is certified. No runtime network,
filesystem access by exporters, or automatic data repair is provided.

See the [algorithm index](../../../specs/algorithms/healthlint-index.md) and
[acceptance suite](../../../specs/algorithms/healthlint-acceptance.md).
