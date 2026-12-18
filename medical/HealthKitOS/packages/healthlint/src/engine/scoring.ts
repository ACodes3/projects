import type { HealthLintCategory, HealthLintIssue } from '../types/diagnostic.js';
import type { HealthLintSeverityWeights } from '../types/options.js';
import type { HealthLintMetrics, HealthLintRuleResult } from '../types/report.js';
import type { HealthLintRuleMetadata } from '../types/rule.js';

const defaults = { error: 1, warning: 0.5, info: 0 } as const;

/** Each successfully executed rule is one check, regardless of finding multiplicity. */
export function calculateHealthLintMetrics(
  rules: readonly HealthLintRuleMetadata[],
  results: readonly HealthLintRuleResult[],
  issues: readonly HealthLintIssue[],
  complete: boolean,
  weights: HealthLintSeverityWeights = {},
): { score: number | null; metrics: HealthLintMetrics } {
  const effective = { ...defaults, ...weights };
  const penalties = new Map<string, number>();
  for (const issue of issues) {
    penalties.set(
      issue.ruleId,
      Math.max(penalties.get(issue.ruleId) ?? 0, effective[issue.severity]),
    );
  }
  const categories = new Map<
    HealthLintCategory,
    { checks: number; passed: number; penalty: number; failed: boolean }
  >();
  let checks = 0;
  let penalty = 0;
  for (const [index, rule] of rules.entries()) {
    const result = results[index];
    if (!result || result.status === 'skipped') continue;
    const category = categories.get(rule.category) ?? {
      checks: 0,
      passed: 0,
      penalty: 0,
      failed: false,
    };
    categories.set(rule.category, category);
    if (result.status === 'failed') {
      category.failed = true;
      continue;
    }
    const loss = penalties.get(rule.id) ?? 0;
    category.checks++;
    if (result.issueCount === 0) category.passed++;
    category.penalty += loss;
    checks++;
    penalty += loss;
  }
  const scoreFor = (count: number, loss: number): number | null =>
    count === 0
      ? null
      : Math.round(Math.max(0, Math.min(100, 100 * (1 - loss / count))) * 100) / 100;
  const metrics: HealthLintMetrics = {};
  for (const [name, category] of categories) {
    metrics[name] = {
      applicableChecks: category.checks,
      passedChecks: category.passed,
      score: category.failed ? null : scoreFor(category.checks, category.penalty),
    };
  }
  return { score: complete ? scoreFor(checks, penalty) : null, metrics };
}
