export { HEALTHLINT_VERSION, HEALTHLINT_DIAGNOSTIC_VERSION } from './version.js';

export { HEALTHLINT_CATEGORIES, HEALTHLINT_SEVERITIES } from './types/diagnostic.js';
export type {
  HealthLintCategory,
  HealthLintCsvLocation,
  HealthLintDiagnosticOptions,
  HealthLintIssue,
  HealthLintIssueCounts,
  HealthLintSeverity,
} from './types/diagnostic.js';
export type {
  HealthLintConfiguration,
  HealthLintEncoding,
  HealthLintFormat,
  HealthLintOptions,
  HealthLintRuleConfig,
  HealthLintSeverityWeights,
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
  HealthLintMedMockCsvCollection,
  HealthLintMedMockCsvOptions,
  HealthLintInputRecord,
  HealthLintInputShape,
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintPreparedInput,
  HealthLintResolvedFormat,
} from './types/input.js';
export { HealthLint } from './engine/healthlint.js';
export type { HealthLintContext, HealthLintRule, HealthLintRuleMetadata } from './types/rule.js';
export { HEALTHLINT_STRUCTURAL_RULES } from './rules/structure.js';
export { createHealthLint } from './engine/create.js';
export { HEALTHLINT_COMPLETENESS_RULES } from './rules/completeness.js';
export { HEALTHLINT_IDENTITY_RULES } from './rules/identity.js';
export { HEALTHLINT_REFERENCE_RULES } from './rules/reference.js';
export { HEALTHLINT_TEMPORAL_RULES } from './rules/temporal.js';
export { HEALTHLINT_CLINICAL_RULES } from './rules/clinical.js';
export { HEALTHLINT_TERMINOLOGY_RULES } from './rules/terminology.js';
export {
  exportHealthLintJSON,
  exportHealthLintCSV,
  exportHealthLintMarkdown,
  exportHealthLintText,
} from './exporters/report.js';
export type {
  HealthLintJsonExportOptions,
  HealthLintCsvExportOptions,
} from './exporters/report.js';
