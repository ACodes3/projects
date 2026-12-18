# HealthLint diagnostic foundation

Contract version: 1.0.0. Package version: 0.0.1. Phase: 4.2.

## Vocabulary

Severities, in declaration order: error, warning, info. Categories: structure,
completeness, identity, reference, temporal, clinical, terminology, fhir.
The exported vocabulary arrays are frozen. Membership is case-sensitive.

A rule identifier consists of at least two dot-separated segments. Each segment
begins with a lowercase ASCII letter, followed by zero or more lowercase ASCII
letters, digits or hyphens. Maximum length: 128 characters. Whitespace is invalid.

Diagnostic paths use JSON Pointer syntax (RFC 6901), rather than dotted paths:
empty string denotes the root; other paths start with `/`; literal `~` and `/`
inside a token are encoded as `~0` and `~1`. Syntax validation does not resolve
paths against a document. URI fragment pointers are not supported.

## Diagnostic construction

Required fields: ruleId, severity, category, message and path. Message must
contain a non-whitespace character. Optional recordIndex must be a nonnegative
safe integer; optional recordId, resourceType and suggestion must be nonempty
strings. Phase 4.12.2 adds optional `csvLocation: { line, column? }`: line must
be a positive safe integer and a supplied column must be a nonblank string. The
location is copied; mapped CSV analysis supplies the physical starting row line
and attributable original header while retaining normalized JSON Pointer paths.
Invalid values raise TypeError. The input is not modified. The returned
object contains only defined diagnostic fields, in fixed construction order.

By default, expected and actual are omitted. An explicit boolean includeEvidence
option set to true includes defined evidence, including null, false, zero and
empty strings. Evidence values retain their original references. This does not
sanitize messages, identifiers or other supplied text. Custom callers must avoid
putting sensitive data into diagnostics unnecessarily.

## Aggregation

Initialize errors, warnings and information to zero. For each issue, increment
exactly the counter associated with its severity. Unknown severity raises TypeError.
The list is not modified. Empty input yields three zero counts.

## Scope and compatibility

This phase introduces public configuration, summary, rule result and report types.
No rule execution, input parsing, clinical validation or quality scoring is
implemented in this phase. Metric definitions and the scoring formula are reserved
for Phase 4.15. No external dependencies or reverse package dependencies are added.
No CI/CD pipelines, GitHub Actions, paid services, telemetry or network access are
required by this package.
