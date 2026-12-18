# HealthLint quality scoring — Phase 4.15

Scoring is opt-in (`calculateScore: true`), preserving default reports. It does
not change findings, validity, completeness, rule execution or input preparation.

## Formula

One successfully executed rule is one check. For each executed rule, its penalty
is the maximum effective severity weight of its committed findings, or zero if
there are no findings. Default weights: error 1, warning 0.5, info 0. Weights
must be finite numbers in [0, 1]; unknown keys and non-object values are rejected.
Severity overrides are applied before scoring. A per-call weight object replaces
an inherited object; unspecified keys use defaults. Configuration is snapshotted.

For N executed rules and total penalty P, score = round(100 * (1 - P/N), 2),
clamped to [0, 100]. Overall aggregation uses unrounded rule penalties, not an
average of rounded category scores. Example: one error rule, one warning rule
and one clean rule yield 50. Multiple findings from one rule do not increase its
penalty. Zero-weight findings still count as findings and may invalidate a report.

## Category metrics and incomplete execution

Each category with an executed or failed rule is represented. `applicableChecks`
counts successfully executed rules; `passedChecks` counts those returning zero
findings, including neither failed nor skipped rules. Category scores use the
same formula. Categories with a failed rule have null scores; other categories
can retain their scores. Overall score is null if any rule failed or no rule ran.
Categories with only skipped rules are omitted. Scoring disabled returns null and
an empty metrics object, even on incomplete execution.

## Boundaries

Rules may execute without inspecting any record, and may emit multiple findings.
The current rule contract has no per-record applicability or check denominator.
Thus this is a rule-level quality indicator, not a per-record success rate, full
FHIR conformance measure, clinical safety score, or comparison across differing
rule configurations. Custom rules contribute equally to the denominator. No
new runtime dependencies or built-in rule changes are required.
