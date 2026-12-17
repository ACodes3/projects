import type { HealthLintSeverity } from './diagnostic.js';
import type { HealthLintInputOptions } from './input.js';

export type HealthLintFormat = 'auto' | 'generic' | 'medmock' | 'fhir-r4';
export type HealthLintEncoding = 'json' | 'csv' | 'ndjson';

export interface HealthLintRuleConfig {
  enabled?: boolean;
  severity?: HealthLintSeverity;
  options?: Record<string, unknown>;
}

export interface HealthLintOptions extends HealthLintInputOptions {
  referenceDate?: string;
  rules?: Record<string, HealthLintRuleConfig>;
  includeEvidence?: boolean;
  calculateScore?: boolean;
}
