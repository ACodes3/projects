# HealthLint custom rules and configuration

Version: 1.0.0. Phase 4.14. Runtime package version: 0.0.1.

## Scope

Extend the existing synchronous rule engine without adding dependencies or
changing the built-in catalog. Configuration is explicit, offline and reusable.
No discovery of executable plugins, file loading, external configuration service,
sandbox is introduced. Optional scoring and severity weights are defined in `healthlint-scoring.md`.

## Public API

- `HealthLintConfiguration`: reusable JSON policy, containing optional
  `referenceDate`, `rules`, `includeEvidence`, `calculateScore` and `severityWeights`.
- `HealthLintOptions`: extends the reusable policy and input adapter options.
- `new HealthLint(rules?, defaults?)`: an explicit registry, empty by default.
- `createHealthLint(additionalRules?, defaults?)`: all 46 built-in rules in existing
  registration order, followed by custom rules.
- `listRules(): readonly HealthLintRuleMetadata[]`: deeply frozen metadata in
  registration order. Fields are `id`, `description`, `category`, `severity`
  (definition severity, not policy override) and `formats`. No callbacks,
  effective policy or configuration values are exposed. A returned list is a
  point-in-time registry snapshot.
- `HealthLintRule.validateOptions?`: optional trusted synchronous callback
  accepting a frozen `HealthLintJsonObject`. Existing rule definitions need not
  provide this callback.

## Policy resolution

Validate and snapshot constructor policy after registration. Unknown policy
properties, unknown registered IDs, invalid flags, invalid dates and non-JSON
configuration are rejected using the same configuration contract as analysis.
An unknown rule ID is rejected even when its configuration disables the rule.
The input-specific settings `format`, `encoding`, `csvDelimiter`, `medmockCsv`
and `maxDepth` are deliberately not reusable policy fields; provide them to
`analyze` so mixed input representations can share an engine.

For each analysis, snapshot and validate the supplied options before input
preparation or evaluation. Resolve policy in order:

1. Rule definition defaults: enabled, definition severity and empty options.
   Evidence is disabled; no reference date is inferred.
2. Engine default policy.
3. Per-analysis options.

At rule level, merge by ID and by the three supported configuration properties.
An omitted field inherits; explicitly supplying false or true overrides the
inherited enabled flag. An explicit severity replaces the inherited severity.
An explicit options object replaces that rule's entire options object, not a
recursive merge. Thus an empty rule configuration inherits all fields, but
`{ options: {} }` clears inherited rule options. An empty rules map does not
disable or clear the registry. Null and undefined are not reset signals; the
existing JSON-compatible option validation still applies.

Input adapter validation and error propagation are unchanged. Rule-specific
option semantics remain the responsibility of each rule, rather than global
policy validation. A new engine is required to change its persistent policy.
Additional registrations after construction are visible on later analyses;
their options may be supplied per analysis. Unknown future IDs cannot be set in
constructor policy. Caller objects are neither mutated nor frozen.

## Custom option validation

For an enabled rule applicable to the prepared input format:

1. Resolve its effective policy and construct the existing frozen context.
2. If present, invoke its registered `validateOptions` once with
   `context.options`. This object is detached and deeply frozen.
3. On normal void return, invoke `evaluate` using the same options snapshot.
4. On throw or a non-undefined return (including a Promise), mark the rule
   failed with existing reason `rule-evaluation-failed`, commit no findings,
   skip its evaluation and continue with subsequent rules. Native Promise
   rejections are consumed to avoid unhandled rejections.
5. The existing diagnostic ownership, category, severity and record index
   checks, evidence policy, CSV enrichment and atomic finding commit still apply.

Skipped rules do not invoke either callback. Hook identity is captured at
registration. Callback code must be deterministic and synchronous. Neither
callback is a security sandbox; closures, side effects and nontermination are
outside the engine's control. Exception details are never included in reports.

## Compatibility and acceptance

Existing constructor, factory, registration and analyze calls continue to work
without new configuration. The 46 built-in definitions, IDs, order and default
behavior are unchanged. Default reports retain null scores and empty metrics. Optional scoring and weight
replacement are defined in `healthlint-scoring.md`. Acceptance tests cover policy precedence,
snapshot isolation, metadata, malformed configuration, mixed input types,
built-in/custom coexistence, and failed/disabled/inapplicable hooks. Repeat the
MedMock, FHIR R4 and cumulative validation regression smokes from Phase 4.13.5.
