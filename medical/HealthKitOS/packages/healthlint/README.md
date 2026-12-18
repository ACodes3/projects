# @healthkitos/healthlint

Offline healthcare data quality utilities. Private workspace package, version 0.0.1, MIT.

HealthLint provides diagnostic construction, input preparation for JSON, CSV,
NDJSON and in-memory records, and configurable synchronous rule execution.
The standard rule catalog includes structural, completeness, identity, reference,
temporal, selected clinical consistency, and terminology/measurement checks. Optional rule-level quality scoring is supported.

## Documentation

- [Public API](docs/API.md)
- [Usage and troubleshooting](docs/USAGE.md)
- [Algorithm index](../../specs/algorithms/healthlint-index.md)
- [End-to-end acceptance](../../specs/algorithms/healthlint-acceptance.md)

The package is implemented within its documented scope; publication is a separate milestone.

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

The report, configuration and rule result types are used by the rule engine below.
Optional rule-level scoring is described below.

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
Bundles, MedMock patients, standalone addresses, contacts, encounters, conditions,
allergies, medications, observations, clinical records, clinical datasets and scenarios by
structural markers, without claiming their clinical validity. Explicit format
selection overrides automatic classification for object/JSON/NDJSON inputs.
A single preserved FHIR Bundle supplied as explicit NDJSON uses the same root,
entry paths and report semantics as object/JSON input. Prepared entry records
retain the physical NDJSON line. Ordinary resource streams, multi-object streams
(including multiple Bundles), and explicit generic analysis retain array semantics.
CSV uses generic string-only analysis by default, including preservation of leading
zeroes. Explicit MedMock CSV mapping is available for the existing export schemas
(see below); healthcare semantics are never inferred from CSV headers.

Options: `format` (`auto`, `generic`, `medmock`, `fhir-r4`), `encoding` (`json`,
`csv`, `ndjson`), `csvDelimiter` (comma, semicolon or tab), `medmockCsv` (optional
explicit MedMock table mapping) and `maxDepth`
(default 128, allowed 1–256). A `HealthLintInputError` reports a stable code,
JSON Pointer path and optional physical line number without echoing input values.
JSON numbers use JavaScript number semantics; this is not a byte-preserving parser.

See the [input specification](../../specs/algorithms/healthlint-inputs.md).

### Typed MedMock CSV tables

```typescript
import { createHealthLint, prepareHealthLintInput } from '@healthkitos/healthlint';

// observationsCsv is the observations table returned by MedMock exportCSV().
const options = {
  encoding: 'csv',
  medmockCsv: { schema: 'scenario', collection: 'observations' },
} as const;
const prepared = prepareHealthLintInput(observationsCsv, options);
const report = createHealthLint().analyze(observationsCsv, options);
// prepared.format === 'medmock'; prepared.records[0]?.collection === 'observations'
// A finding for an invalid first-row unit has path '/0/unit', recordIndex 0,
// and csvLocation: { line: 2, column: 'unit' }.
```

Select `schema: 'scenario'` for the six tables of `exportCSV`, or `schema: 'clinical'`
for the eighteen tables of `exportClinicalPatientCSV`. `collection` is the exact
export object key. Set `csvDelimiter` for semicolon or tab exports. Mapping implies
CSV input and MedMock analysis; explicit conflicting format/encoding options are
rejected. The header must contain exactly the chosen export schema's columns
(in any order). Header-only tables are supported.

Numeric, boolean, JSON-object and string-array cells are decoded only according to
the declared schema. Empty optional cells are omitted, declared nullable clinical
cells become null, and missing required cells are reported by completeness rules.
Flattened clinical patient address/contact, medication dose, physical baseline and
laboratory reference columns become nested objects. Clinical patient-level export
metadata is retained in `recordMetadata`. IDs, codes, postal codes and text remain
strings. Invalid typed cells abort preparation with `INVALID_CSV`, source row and
column path. The default retains spreadsheet-protection apostrophes verbatim;
set `medmockCsv.spreadsheetSafe: true` only when decoding a spreadsheet-safe
MedMock export. This reverses recognized apostrophe escapes, which are inherently
ambiguous for a literal leading apostrophe. No formulas are evaluated.

The report exposes `medmockCsv` and mapped findings receive a `csvLocation` with
physical row starting line and original column where attributable. JSON Pointer
paths continue to identify the normalized row (for example `/0/dose/amount`
corresponds to CSV column `doseAmount`). Generic CSV remains unchanged.

Each mapped CSV is a **single-table projection**, not a complete clinical graph.
Available row-local and same-table checks reuse the existing rule catalog;
related-table references, full patient history, cross-table snapshots and panel
membership/derived calculations require the corresponding complete object or JSON
export. A successful mapped report does not certify relationships not supplied
in that table. No missing tables, entities or clinical values are fabricated.

## Rule execution

```typescript
import { HealthLint } from '@healthkitos/healthlint';
import type { HealthLintRule } from '@healthkitos/healthlint';

const rule: HealthLintRule = {
  id: 'example.require-records',
  description: 'Require at least one prepared record.',
  category: 'structure',
  severity: 'error',
  formats: ['generic', 'medmock', 'fhir-r4'],
  evaluate: ({ input }) =>
    input.records.length === 0
      ? [
          {
            ruleId: 'example.require-records',
            category: 'structure',
            severity: 'error',
            message: 'No prepared records.',
            path: '',
          },
        ]
      : [],
};

const lint = new HealthLint([rule]);
const report = lint.analyze([], {
  rules: { 'example.require-records': { severity: 'warning' } },
});
// complete: true, valid: true, warnings: 1, score: null
```

Register additional trusted synchronous rules using `registerRule(rule)`. Rules
execute in registration order and receive a frozen input snapshot, frozen
rule-specific JSON options, an optional explicit reference date and an evidence
flag. Rule definitions are copied on registration. An invalid definition,
duplicate ID, unknown configuration ID or invalid input is rejected before
analysis. A rule exception or invalid finding fails that rule atomically without
aborting subsequent rules. Disabled and format-inapplicable rules are skipped.

The report is complete only when at least one rule executed successfully and no
rule failed. It is valid only when complete and no error findings exist. These
flags reflect the supplied rules, not clinical or official FHIR conformance.
The `HealthLint` constructor continues to use only explicitly supplied rules.
Use the `createHealthLint()` factory below for the built-in catalog. Scores and metrics default to `null` and `{}` unless scoring is enabled.
Custom rules are trusted code, not sandboxed; their messages and optional
identifiers may contain sensitive data. The engine does not expose thrown error
messages, and evidence is excluded unless explicitly enabled.

See the [rule engine specification](../../specs/algorithms/healthlint-rule-engine.md).

## Reusable configuration and custom rule options

Pass an optional reusable policy as the second argument to
`new HealthLint(rules, defaults)` or `createHealthLint(additionalRules, defaults)`.
The policy is a JSON-compatible `HealthLintConfiguration` containing `rules`,
`includeEvidence`, `referenceDate`, `calculateScore` and `severityWeights`. It is validated and
snapshotted at construction; input adapter settings remain per-analysis.

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const lint = createHealthLint([], {
  includeEvidence: false,
  rules: {
    'reference.fhir-targets': { options: { closed: true } },
    'structure.record-object': { severity: 'warning' },
  },
});

const catalog = lint.listRules(); // ordered, frozen metadata; 46 built-ins
const report = lint.analyze([{ id: 'A' }], {
  rules: { 'structure.record-object': { severity: 'error' } },
});
```

Per-analysis policy overrides inherited fields. Rule configurations merge by rule
ID and then by `enabled`, `severity` and `options`. An explicit `options` object
replaces the entire inherited rule options object; use `{}` to clear it. An omitted
field inherits its default. Overrides do not change subsequent calls. A reusable
policy may only refer to rules registered at construction. Rules registered later
may be configured per analysis. Create a separate engine to change a reusable
policy (including removing an inherited reference date or severity override).

Custom rules can optionally define `validateOptions(options)`. It receives the
same frozen, effective JSON options as `evaluate`. Return nothing on success or
throw on invalid rule-specific options; the rule fails without running its
evaluation, and later rules continue. Disabled and format-inapplicable rules do
not invoke this hook. As with evaluation, hooks must be synchronous and trusted.
`listRules()` returns rule definition metadata, not executable callbacks or the
effective policy. It includes a readonly copy of the supported formats.

See the [custom configuration specification](../../specs/algorithms/healthlint-configuration.md).

## Built-in structural validation

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const lint = createHealthLint();
const report = lint.analyze({
  resourceType: 'Bundle',
  type: 'collection',
  entry: [{ resource: { resourceType: 'Patient', meta: null } }],
});
// report.valid === false
// report.issues[0]?.ruleId === 'structure.fhir-containers'
// report.issues[0]?.path === '/entry/0/resource/meta'
```

`createHealthLint(additionalRules?, defaults?)` registers the current standard catalog in
stable order, then any supplied custom rules. The structural portion is exported as
`HEALTHLINT_STRUCTURAL_RULES`; use `new HealthLint(HEALTHLINT_STRUCTURAL_RULES)`
for a structural-only baseline, or select individual rules explicitly.
The original `new HealthLint()` constructor still starts with no rules.

| Built-in rule                   | Scope                                                           |
| ------------------------------- | --------------------------------------------------------------- |
| `structure.record-object`       | Prepared record objects                                         |
| `structure.medmock-collections` | Clinical-dataset and scenario collections                       |
| `structure.medmock-fields`      | Recognized patient and clinical container types                 |
| `structure.fhir-resource-type`  | Resource type markers, including contained and Bundle resources |
| `structure.fhir-containers`     | Common complex FHIR fields and arrays                           |
| `structure.fhir-bundle`         | Bundle entry, resource, request, response and metadata shapes   |

All six rules default to error severity and can be disabled or overridden through
`HealthLintOptions.rules`. Findings use original JSON Pointer paths and include
a prepared record index when associated with that record. Evidence is opt-in and
contains type descriptions, not original clinical values. Invalid input encoding,
unsupported JSON values and ambiguous automatic classification still raise
`HealthLintInputError` before the engine runs rules.

Valid empty generic arrays, clinical datasets, scenarios and Bundles are accepted
structurally. Request-only and response-only Bundle entries are not rejected
merely because they lack a resource. Unknown resource type names are not checked
against an R4 type catalog. Structural success is not a completeness assessment,
clinical validation, identity or reference validation, official FHIR conformance
or proof that arbitrary generic objects are healthcare records.

See the [structural rule specification](../../specs/algorithms/healthlint-structure.md)
for exact field coverage, diagnostic ownership, ordering and limitations.

## Built-in data completeness validation

The standard factory registers the six structural rules, then the five rules
in `HEALTHLINT_COMPLETENESS_RULES`, then six identity, seven reference and seven
temporal rules, seven clinical rules, eight terminology rules, then any custom rules. The constructor still
uses only explicitly supplied rules. Generic completeness is intentionally
caller-configured rather than inferring a schema from field names.

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const report = createHealthLint().analyze('id,value\nA,\nB,0\n', {
  encoding: 'csv',
  rules: {
    'completeness.generic-fields': {
      options: { requiredFields: ['id', 'value'] },
    },
  },
});
// report.valid === false
// report.issues[0]?.path === '/0/value'
```

| Built-in rule                         | Scope                                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| `completeness.generic-fields`         | Explicit required top-level field names; generic JSON, CSV, NDJSON and objects           |
| `completeness.medmock-records`        | Recognized independent patients/entities, scenario members and wrapper markers           |
| `completeness.medmock-clinical`       | Complete clinical records, nested patient data, clinical entities, results and histories |
| `completeness.fhir-required-elements` | Selected required R4 elements, selected choices, nested resource positions               |
| `completeness.fhir-bundle`            | Bundle type and request/response completeness                                            |

All default to error severity and support existing rule configuration. Missing,
null and whitespace-only required values are reported; zero and false are not
missing. Empty clinical history arrays and explicitly nullable clinical fields
remain permitted. Missing scenario collections and missing clinical patient
objects are already reported by structural rules. FHIR checks do not require
synthetic metadata, logical IDs, names or birth dates on arbitrary Patient
resources. Valid primitive-extension representations are considered when
checking presence, but extension conformance is not assessed.

The rules check information presence, not general datatype, reference, value,
chronology, profile or clinical correctness. Automatic format detection remains
independent of completeness: use explicit `format` when damaged inputs lack identifying markers.
No score is calculated unless requested. See the [completeness rule specification](../../specs/algorithms/healthlint-completeness.md)
for exact coverage, null handling, conditional fields, configuration and limitations.

## Built-in identity and duplicate detection

`HEALTHLINT_IDENTITY_RULES` contains six rules. The standard factory registers
all 46 structural, completeness, identity, reference, temporal, clinical and terminology rules before custom rules.
Use `new HealthLint(HEALTHLINT_IDENTITY_RULES)` for identity-only checks.

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const report = createHealthLint().analyze(
  [
    { site: 'SI', id: '001' },
    { site: 'EN', id: '001' },
    { site: 'SI', id: '001' },
  ],
  {
    rules: {
      'identity.generic-keys': { options: { keyFields: ['site', 'id'] } },
    },
    includeEvidence: true,
  },
);
// report.valid === false
// report.issues[0]?.path === '/2/site'
// report.issues[0]?.actual is { firstPath: '/0/site' }
```

| Built-in rule                  | Scope                                                                      |
| ------------------------------ | -------------------------------------------------------------------------- |
| `identity.generic-keys`        | Explicitly configured single-field or composite keys                       |
| `identity.medmock-id`          | Supplied MedMock entity ID lexical checks                                  |
| `identity.medmock-duplicate`   | Dataset-wide MedMock entity ID collisions                                  |
| `identity.fhir-logical-id`     | Supplied R4 resource IDs and metadata version IDs                          |
| `identity.fhir-duplicate`      | Flat resource identities, contained IDs and Bundle entries without fullUrl |
| `identity.fhir-bundle-fullurl` | Basic supplied fullUrl syntax and duplicate URL/version pairs              |

Generic identity rules do not assume an identity field. Configure `keyFields`
with distinct nonblank literal top-level field names. Components must be
nonblank strings or safe integers; generic CSV keys remain strings. Duplicate keys
are compared exactly. Missing or invalid components are reported individually
and excluded from duplicate indexing.

MedMock checks supplied entity IDs for nonempty whitespace-free strings;
recognized missing IDs remain a completeness concern. References and repeated
measurement-set IDs are not mistaken for separate entities. FHIR flat data
uses a single assumed namespace, distinguishing resource type, ID and version.
Contained resource IDs are local to their immediate container. Each Bundle
has its own URL/version scope; different explicit URLs are not conflated,
and history Bundles are exempt from the entry duplicate checks. Optional IDs
and resource-free entries are not rejected merely for lacking a logical ID.
FHIR business identifiers are not presumed unique without a caller contract.

All rules default to error severity and support existing severity and enabled
configuration. Only generic identity has rule-specific options. Evidence, when
requested, describes invalid value types or the first occurrence's path;
raw identifier values are not copied into these findings. The first occurrence
is retained as the comparison anchor and later occurrences are reported. This
is not patient matching, record merging, full URI or FHIR conformance validation,
or reference resolution. No data is changed; scoring is optional.

See the [identity rule specification](../../specs/algorithms/healthlint-identity.md)
for exact identity scopes, ordering, evidence, configuration and limitations.

### Referential integrity (Phase 4.8)

`HEALTHLINT_REFERENCE_RULES` exposes seven offline rules. Generic foreign keys
are opt-in using `reference.generic-keys` with `options.references`, an array of
`{ field, targetField }` contracts. Missing/null foreign keys are ignored;
completeness is a separate concern. MedMock wrapper references are checked
against supplied entities and patient ownership. Flat FHIR and Bundle reference
checks default to open scope; use `options.closed: true` on the applicable rule
for missing relative or synthetic absolute targets. Contained fragments and
Bundle UUID/OID URNs are checked locally. Declared type is compared with a
uniquely resolved target. No external URL is fetched or assumed to exist.

### Temporal validation (Phase 4.9)

`HEALTHLINT_TEMPORAL_RULES` exposes seven configurable offline rules. Use the
standard factory for all 46 rules, or select the temporal-only catalog with
`new HealthLint(HEALTHLINT_TEMPORAL_RULES)`.

| Built-in rule             | Scope                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| `temporal.generic-fields` | Explicit field contracts for date, day, dateTime and instant values       |
| `temporal.generic-order`  | Explicit pairs of fields with non-reversed endpoints                      |
| `temporal.medmock-values` | Known Gregorian date fields and canonical millisecond UTC timestamps      |
| `temporal.medmock-order`  | Local chronology, measurement dates, medication review and timeline order |
| `temporal.medmock-bounds` | Clinical history boundaries, linked encounters and note availability      |
| `temporal.fhir-values`    | Selected R4 temporal primitives and Period endpoints                      |
| `temporal.fhir-periods`   | Definite reversal of selected R4 Period endpoints                         |

Generic checks are opt-in. Field names are literal top-level properties; no
coercion or automatic inference is performed. Configure `fields` for lexical
checks and `pairs` for ordering, independently:

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const report = createHealthLint().analyze([{ start: '2024-03-01', end: '2024-02-29' }], {
  rules: {
    'temporal.generic-fields': {
      options: {
        fields: [
          { field: 'start', kind: 'day' },
          { field: 'end', kind: 'day' },
        ],
      },
    },
    'temporal.generic-order': {
      options: { pairs: [{ start: 'start', end: 'end' }] },
    },
  },
});
// report.issues[0]?.ruleId === 'temporal.generic-order'
// report.issues[0]?.path === '/0/end'
```

MedMock clinical histories use the supplied patient's birth/reference dates;
`HealthLintOptions.referenceDate`, if supplied, replaces the history cutoff for
that check only. No current time is inferred. Partial FHIR calendar dates remain
partial, timezone offsets are compared without losing fractional precision, and
open or overlapping Period endpoints are not automatically errors. Mixed
calendar/instant domains and leap-second ordering are conservatively skipped.
Missing/null fields are left to completeness and datatype/structure checks;
invalid temporal values are not reused for chronology comparisons. Evidence is
optional and describes defects without embedding raw clinical dates.

See the [temporal rule specification](../../specs/algorithms/healthlint-temporal.md)
for exact supported fields, precision policy and limitations. These checks are
not a full schema-aware FHIR validator or clinical safety assessment.

## Built-in clinical consistency validation

`HEALTHLINT_CLINICAL_RULES` contains seven rules, registered after the temporal
catalog and before the terminology and custom rules. The clinical-only catalog can also be supplied
to the original `HealthLint` constructor.

| Rule                              | Scope                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------- |
| `clinical.medmock-demographics`   | Recorded age, birth date and source reference date consistency                   |
| `clinical.medmock-physical`       | Height, weight, BMI, dated snapshots and matched vital measurement sets          |
| `clinical.medmock-laboratory`     | Supplied intervals and interpretations; modeled CBC, lipid and iron calculations |
| `clinical.medmock-dosage`         | Dose amount, administration limit, frequency and treatment duration              |
| `clinical.medmock-social-history` | Smoking status, supplied dates, duration and historical exposure                 |
| `clinical.fhir-observation`       | Selected Observation and component value choices and absence consistency         |
| `clinical.fhir-condition`         | Abatement and entered-in-error clinical status consistency                       |

```typescript
import { HealthLint, HEALTHLINT_CLINICAL_RULES } from '@healthkitos/healthlint';

const report = new HealthLint(HEALTHLINT_CLINICAL_RULES).analyze(
  {
    synthetic: true,
    givenName: 'Synthetic',
    birthDate: '2000-02-29',
    referenceDate: '2024-02-29',
    age: 25,
  },
  { includeEvidence: true },
);
// report.issues[0]?.ruleId === 'clinical.medmock-demographics'
// report.issues[0]?.path === '/age'
```

MedMock calculations use its existing synthetic model and units; they are not
universal laboratory equations, population reference ranges or dosing guidance.
Missing, ambiguous or noncomparable operands are not invented. FHIR checks do
not enforce the synthetic model on arbitrary external FHIR resources. No
clinical accuracy, treatment safety or full FHIR conformance is claimed. The
clinical rules accept the existing enabled/severity configuration and have no
rule-specific options. Evidence describes the inconsistency without raw patient
values. See the [clinical rule specification](../../specs/algorithms/healthlint-clinical.md)
for the precise scope and limitations.

## Built-in terminology and measurement validation

`HEALTHLINT_TERMINOLOGY_RULES` contains eight offline rules, registered after
clinical consistency and before custom rules. Use the standard factory for all
46 rules, or use `new HealthLint(HEALTHLINT_TERMINOLOGY_RULES)` for terminology-only checks.

| Rule                               | Scope                                                            |
| ---------------------------------- | ---------------------------------------------------------------- |
| `terminology.generic-values`       | Explicitly configured allowed scalar values                      |
| `terminology.medmock-codes`        | Modeled clinical codes, displays, systems and dosage units       |
| `terminology.medmock-measurements` | Observation code, display, category and source unit              |
| `terminology.medmock-laboratory`   | Panel, specimen, analyte, display and unit consistency           |
| `terminology.fhir-coding`          | Selected Coding fields and supported project-owned code catalogs |
| `terminology.fhir-concepts`        | Coding containers, concept text and known dual vital codings     |
| `terminology.fhir-quantities`      | Selected Quantity fields, coded unit system and representations  |
| `terminology.fhir-measurements`    | Known Observation and component measurement-to-unit mappings     |

```typescript
import { createHealthLint } from '@healthkitos/healthlint';

const report = createHealthLint().analyze([{ status: 'active' }, { status: 'unknown' }], {
  rules: {
    'terminology.generic-values': {
      options: {
        fields: [{ field: 'status', values: ['active', 'inactive'] }],
      },
    },
  },
});
// report.issues[0]?.ruleId === 'terminology.generic-values'
// report.issues[0]?.path === '/1/status'
```

Generic allowed values are caller-defined strings, numbers and booleans; equality
is type-sensitive and case-sensitive. Missing and null values are left to
completeness. The MedMock catalog is a local snapshot of the existing independent
and clinical model catalogs, including all six laboratory panels and 34 analytes.
The FHIR mappings preserve nine project-mapped LOINC vital measurements and 22
source-to-UCUM mappings. An unrecognized external code or unit is not proof of an
invalid code or unit. Text-only concepts and uncoded quantities are permitted.
Supported local catalogs are closed; recognized external vital mappings use a
small explicit compatibility set, not a complete UCUM parser. Independent MedMock
fixtures without auto-detection markers require explicit `format: 'medmock'`.

The rules do not translate codes, convert numeric values, infer reference ranges,
modify records or query external services. No comprehensive terminology or FHIR
conformance claim is made. See the [terminology specification](../../specs/algorithms/healthlint-terminology.md)
for exact supported fields, catalog provenance, configuration and limitations.

### Selected FHIR R4 constraints

Phase 4.13.2 extends existing structural and Observation clinical rules with
resource-specific status sets, Immunization positive integer dose values,
DocumentReference base64 syntax, XHTML narrative envelope checks and comparable
Observation reference interval ordering. The catalog remains at 46 rules.
These checks do not perform complete R4 schema validation, unit conversion,
attachment content verification, XML parsing or XHTML sanitization. External
resource types and string dose choices remain supported within the existing scope.

### Selected FHIR encounter patient consistency

`reference.fhir-type` also checks direct encounter/subject relationships for
Observation, Condition, Procedure, MedicationRequest and DiagnosticReport.
An error is emitted at `encounter/reference` when the encounter and clinical
resource resolve to different patients. Missing, ambiguous, identifier-only
or non-Patient references are not treated as ownership mismatches. Existing
Bundle and contained scopes are preserved. Matching non-contained logical IDs
are conservatively accepted across versions and aliases; this is not complete
FHIR compartment validation. The catalog remains at 46 rules.

### Selected Bundle workflow constraints (Phase 4.13.4)

The existing Bundle rules check supplied HTTP verbs, basic request URL shape,
ordinary relative POST/PUT target consistency, R4 total bounds and explicit
searchset match counts, and document identifier system/value presence and types.
Conditional, operation, absolute and root-relative URLs are excluded from the
write-target identity comparison. Mixed methods, request-only entries, paginated
search results, includes and outcomes remain supported. These checks do not
constitute complete FHIR REST or document conformance validation.

### FHIR Faker integration contract (Phase 4.13.5)

The permanent workspace suite `tests/fhir-integration.test.ts` exercises generated
clinical graphs, both locales and reference modes, populations, standalone
resources, all five generated Bundle workflows and all 25 native defect types.
It checks complete report parity across equivalent representations, deterministic
execution, source immutability and external R4 boundaries. FHIR Faker is imported
only by tests; no production dependency is introduced. See the
[FHIR integration specification](../../specs/algorithms/healthlint-fhir-integration.md)
for the five intentionally different native fixture outcomes and coverage limits.

## Quality scoring

Enable scoring with `calculateScore: true` in engine defaults or analysis options.
Each successfully executed rule contributes one check. Default penalty fractions
are error = 1, warning = 0.5 and info = 0. Override these using `severityWeights`
(values from 0 to 1). A supplied weight object replaces the inherited object;
missing weights use the built-in defaults.

```ts
import { createHealthLint } from '@healthkitos/healthlint';

const lint = createHealthLint([], { calculateScore: true });
const report = lint.analyze([{ resourceType: 'Patient', id: 'p' }]);
console.log(report.score, report.metrics);
```

Scores range from 0 to 100, rounded to two decimal places. Repeated findings
from one rule do not multiply its penalty. Skipped rules are excluded. Failed
rules suppress the overall score and their category score. Validity is independent
of scoring. These are rule-execution metrics, not clinical quality certification
or per-record coverage. See [scoring](../../specs/algorithms/healthlint-scoring.md).

### Report exports

Use `exportHealthLintJSON(report)`, `exportHealthLintCSV(report)`,
`exportHealthLintMarkdown(report)` or `exportHealthLintText(report)` to obtain strings
without filesystem access. JSON preserves the complete report, including existing evidence.
CSV exports diagnostics only, with physical CSV locations where available. Markdown and
text include summary, category metrics, diagnostics and rule execution status. These
three human-oriented formats omit `actual` and `expected` evidence fields, but messages,
paths and identifiers can still contain sensitive information. They are not anonymizers.
JSON accepts `{ pretty: false }`; CSV accepts `{ delimiter: ';', spreadsheetSafe: false }`.
Spreadsheet protection defaults to enabled and is not a universal spreadsheet security guarantee.
