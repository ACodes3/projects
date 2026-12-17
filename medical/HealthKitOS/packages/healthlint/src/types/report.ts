import type { HealthLintCategory, HealthLintIssue, HealthLintIssueCounts } from './diagnostic.js';
import type { HealthLintFormat } from './options.js';
import type { HealthLintMedMockCsvOptions } from './input.js';

export interface HealthLintSummary extends HealthLintIssueCounts {
  records: number;
  rulesExecuted: number;
  rulesSkipped: number;
  rulesFailed: number;
}

export interface HealthLintRuleResult {
  ruleId: string;
  status: 'executed' | 'skipped' | 'failed';
  issueCount: number;
  reason?: string;
}

export interface HealthLintCategoryMetrics {
  applicableChecks: number;
  passedChecks: number;
  score: number | null;
}

export type HealthLintMetrics = Partial<Record<HealthLintCategory, HealthLintCategoryMetrics>>;

export interface HealthLintReport {
  version: string;
  format: HealthLintFormat;
  medmockCsv?: Readonly<HealthLintMedMockCsvOptions>;
  valid: boolean;
  complete: boolean;
  score: number | null;
  summary: HealthLintSummary;
  issues: HealthLintIssue[];
  ruleResults: HealthLintRuleResult[];
  metrics: HealthLintMetrics;
}
