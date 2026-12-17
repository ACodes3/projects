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

/** Physical starting line of the CSV row and, when attributable, its original header. */
export interface HealthLintCsvLocation {
  readonly line: number;
  readonly column?: string;
}

export interface HealthLintIssue {
  ruleId: string;
  severity: HealthLintSeverity;
  category: HealthLintCategory;
  message: string;
  path: string;
  recordIndex?: number;
  csvLocation?: HealthLintCsvLocation;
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
