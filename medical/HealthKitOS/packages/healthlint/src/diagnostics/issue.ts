import { HEALTHLINT_CATEGORIES, HEALTHLINT_SEVERITIES } from '../types/diagnostic.js';
import type {
  HealthLintCategory,
  HealthLintDiagnosticOptions,
  HealthLintIssue,
  HealthLintIssueCounts,
  HealthLintSeverity,
} from '../types/diagnostic.js';

export function isHealthLintSeverity(value: unknown): value is HealthLintSeverity {
  return HEALTHLINT_SEVERITIES.some((severity) => severity === value);
}

export function isHealthLintCategory(value: unknown): value is HealthLintCategory {
  return HEALTHLINT_CATEGORIES.some((category) => category === value);
}

export function isHealthLintRuleId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 128 &&
    /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(value) &&
    value.trim() === value
  );
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

// RFC 6901 JSON Pointer syntax. The empty string denotes the input root.
export function isHealthLintPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (value === '' || (value.startsWith('/') && !/~(?:[^01]|$)/.test(value)))
  );
}

export function createHealthLintIssue(
  input: Readonly<HealthLintIssue>,
  options: Readonly<HealthLintDiagnosticOptions> = {},
): HealthLintIssue {
  if (!isHealthLintRuleId(input.ruleId)) {
    throw new TypeError('Invalid HealthLint rule identifier.');
  }
  if (!isHealthLintSeverity(input.severity) || !isHealthLintCategory(input.category)) {
    throw new TypeError('Invalid HealthLint severity or category.');
  }
  if (!nonempty(input.message) || !isHealthLintPath(input.path)) {
    throw new TypeError('Invalid HealthLint message or JSON Pointer.');
  }
  if (
    input.recordIndex !== undefined &&
    (!Number.isSafeInteger(input.recordIndex) || input.recordIndex < 0)
  ) {
    throw new TypeError('Invalid HealthLint record index.');
  }
  if (
    input.csvLocation !== undefined &&
    (!input.csvLocation ||
      !Number.isSafeInteger(input.csvLocation.line) ||
      input.csvLocation.line < 1 ||
      (input.csvLocation.column !== undefined && !nonempty(input.csvLocation.column)))
  ) {
    throw new TypeError('Invalid CSV diagnostic location.');
  }
  for (const value of [input.recordId, input.resourceType, input.suggestion]) {
    if (value !== undefined && !nonempty(value)) {
      throw new TypeError('Invalid optional HealthLint diagnostic text.');
    }
  }
  if (options.includeEvidence !== undefined && typeof options.includeEvidence !== 'boolean') {
    throw new TypeError('Invalid HealthLint evidence option.');
  }
  return {
    ruleId: input.ruleId,
    severity: input.severity,
    category: input.category,
    message: input.message,
    path: input.path,
    ...(input.recordIndex === undefined ? {} : { recordIndex: input.recordIndex }),
    ...(input.csvLocation === undefined
      ? {}
      : {
          csvLocation: {
            line: input.csvLocation.line,
            ...(input.csvLocation.column === undefined ? {} : { column: input.csvLocation.column }),
          },
        }),
    ...(input.recordId === undefined ? {} : { recordId: input.recordId }),
    ...(input.resourceType === undefined ? {} : { resourceType: input.resourceType }),
    ...(input.suggestion === undefined ? {} : { suggestion: input.suggestion }),
    ...(options.includeEvidence === true && input.expected !== undefined
      ? { expected: input.expected }
      : {}),
    ...(options.includeEvidence === true && input.actual !== undefined
      ? { actual: input.actual }
      : {}),
  };
}

export function countHealthLintIssues(issues: readonly HealthLintIssue[]): HealthLintIssueCounts {
  const counts: HealthLintIssueCounts = { errors: 0, warnings: 0, information: 0 };
  for (const issue of issues) {
    switch (issue.severity) {
      case 'error':
        counts.errors += 1;
        break;
      case 'warning':
        counts.warnings += 1;
        break;
      case 'info':
        counts.information += 1;
        break;
      default:
        throw new TypeError('Invalid HealthLint severity.');
    }
  }
  return counts;
}
