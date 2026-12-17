export const HEALTHLINT_VERSION = '0.0.1';
export const HEALTHLINT_DIAGNOSTIC_VERSION = '1.0.0';

export { HEALTHLINT_CATEGORIES, HEALTHLINT_SEVERITIES } from './types/diagnostic.js';
export type {
  HealthLintCategory,
  HealthLintDiagnosticOptions,
  HealthLintIssue,
  HealthLintIssueCounts,
  HealthLintSeverity,
} from './types/diagnostic.js';
export type {
  HealthLintEncoding,
  HealthLintFormat,
  HealthLintOptions,
  HealthLintRuleConfig,
} from './types/options.js';
export type {
  HealthLintCategoryMetrics,
  HealthLintMetrics,
  HealthLintReport,
  HealthLintRuleResult,
  HealthLintSummary,
} from './types/report.js';
export {
  countHealthLintIssues,
  createHealthLintIssue,
  isHealthLintCategory,
  isHealthLintPath,
  isHealthLintRuleId,
  isHealthLintSeverity,
} from './diagnostics/issue.js';
export { HealthLintInputError } from './input/error.js';
export { prepareHealthLintInput } from './input/prepare.js';
export type {
  HealthLintInputErrorCode,
  HealthLintInputOptions,
  HealthLintInputRecord,
  HealthLintInputShape,
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintPreparedInput,
  HealthLintResolvedFormat,
} from './types/input.js';
