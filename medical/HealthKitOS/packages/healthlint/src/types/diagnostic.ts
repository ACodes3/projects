export const HEALTHLINT_SEVERITIES = Object.freeze(['error', 'warning', 'info'] as const);
export type HealthLintSeverity = (typeof HEALTHLINT_SEVERITIES)[number];

export const HEALTHLINT_CATEGORIES = Object.freeze([
  'structure',
  'completeness',
  'identity',
  'reference',
  'temporal',
  'clinical',
  'terminology',
  'fhir',
] as const);
export type HealthLintCategory = (typeof HEALTHLINT_CATEGORIES)[number];

export interface HealthLintIssue {
  ruleId: string;
  severity: HealthLintSeverity;
  category: HealthLintCategory;
  message: string;
  path: string;
  recordIndex?: number;
  recordId?: string;
  resourceType?: string;
  expected?: unknown;
  actual?: unknown;
  suggestion?: string;
}

export interface HealthLintDiagnosticOptions {
  includeEvidence?: boolean;
}

export interface HealthLintIssueCounts {
  errors: number;
  warnings: number;
  information: number;
}
