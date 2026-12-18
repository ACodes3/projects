# HealthLint rule execution engine

Version: 1.0.0. Phase 4.4. Runtime package version: 0.0.1.

## Scope

The engine orchestrates trusted synchronous rules over Phase 4.3 prepared input.
No built-in structural, clinical, terminology or FHIR checks are provided in this
phase. The engine does not claim clinical validity or official FHIR conformance.
It requires no external dependencies, network, persistence or system clock.

## Registration

`new HealthLint(rules?)` starts with an empty registry or registers the supplied
rules in array order. `registerRule(rule)` returns the same engine for chaining.
Each rule has a stable diagnostic-compatible ID, nonblank description, category,
severity, nonempty unique list of resolved formats and an evaluation function.
`auto` is not a resolved format. Duplicates and malformed definitions are rejected.
Metadata and format lists are copied and frozen. Functions remain trusted code;
closures and side effects are not controlled. Rule registrations are snapshotted
at the start of each analysis.

## Configuration and input

`analyze(source, options?)` validates a detached JSON-compatible configuration
snapshot and then uses `prepareHealthLintInput`. It accepts input adapter options,
`referenceDate` (explicit valid Gregorian YYYY-MM-DD, years 0001–9999),
`includeEvidence` (default false), `calculateScore` (default false), `severityWeights`, and
`rules` (map keyed by registered rule IDs). Each rule configuration accepts
`enabled` (default true), `severity` (optional override), and `options` (JSON
object, default empty). Unknown keys, unknown rule IDs, malformed types and
non-JSON options are rejected before evaluation. Input errors propagate as
`HealthLintInputError`; malformed configuration can raise a TypeError or
HealthLintInputError. The engine does not infer a reference date.

Phase 4.14 adds an optional constructor/factory policy, per-call policy
overrides, metadata inspection and an optional custom rule option-validation
hook. See [the configuration specification](healthlint-configuration.md) for
precedence and validation boundaries.

## Execution

1. Prepare input once. Reuse its deeply frozen root and record locations.
2. For each registered rule in insertion order, skip if disabled or the resolved
   format is unsupported, with reason `disabled` or `format-not-applicable`.
3. Validate effective rule options with the optional custom hook, then evaluate
   synchronously with a frozen context containing `input`, `options`,
   `includeEvidence`, and optional `referenceDate`. Rule options are frozen and
   detached from caller data. Rules return arrays of diagnostics.
4. Check each finding's rule ID, category, severity, diagnostic syntax and
   optional record index (within prepared records). The rule's configured or
   default severity replaces the returned severity. Paths are JSON Pointer
   syntax, not required to resolve because a missing field may be the target.
5. Omit evidence unless enabled, then snapshot JSON-compatible evidence with the
   input snapshot depth limit of 128. Preserve finding order, without sorting
   or deduplicating. For explicit MedMock CSV mapping (Phase 4.12.2), enrich row
   findings with physical starting line and attributable source column in
   `csvLocation`, independently of the evidence option. Findings are committed
   only after the entire result passes.
6. On exception or invalid result, discard that rule's findings, record `failed`
   with `rule-evaluation-failed`, and continue. Non-array and Promise results are
   unsupported. Exception messages and stack traces are not copied into reports.

## Report contract

`summary.records` counts prepared records. `rulesExecuted` counts successful
rule calls (including zero findings), `rulesSkipped` counts skipped rules and
`rulesFailed` counts failed rules. Each registered rule contributes exactly one
result. `issueCount` is the number of committed findings for that rule, zero for
failed/skipped rules. Severity counts count committed findings only.

`complete = rulesExecuted > 0 && rulesFailed === 0`.
`valid = complete && errors === 0`.

No rules, or all rules skipped, are incomplete and invalid rather than vacuously
valid. A successful rule returning no findings does not independently prove a
record was checked; responsibility for meaningful checks lies with the rule.
Skipped rules do not make an otherwise complete report incomplete. Warnings and
information do not invalidate a complete report. `score` is null and `metrics`
is empty unless scoring is requested. See `healthlint-scoring.md`. Report
objects may be edited by callers; later analyses do not reuse them. Mapped MedMock
CSV reports additionally identify the selected `medmockCsv` schema/collection. A
successful single-table report does not claim that absent related tables or a
complete clinical graph have been validated.

## Boundaries

Rules must be deterministic and synchronous. The engine is not a security sandbox
and cannot prevent arbitrary side effects, nontermination or sensitive content
in rule-generated messages, identifiers or suggestions. Do not execute untrusted
rules. Evidence is not a de-identification feature. Built-in catalogs are specified separately. Configurable scoring, exports and
runtime plugin discovery are outside this phase.
