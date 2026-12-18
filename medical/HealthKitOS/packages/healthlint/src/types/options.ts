import type { HealthLintSeverity } from './diagnostic.js';
import type { HealthLintInputOptions } from './input.js';

export type HealthLintFormat = 'auto' | 'generic' | 'medmock' | 'fhir-r4';
export type HealthLintEncoding = 'json' | 'csv' | 'ndjson';

export interface HealthLintRuleConfig {
  enabled?: boolean;
  severity?: HealthLintSeverity;
  options?: Record<string, unknown>;
}

/** Penalty fractions for the highest effective severity of a failed rule. */
export type HealthLintSeverityWeights = Partial<Record<HealthLintSeverity, number>>;

/** Reusable engine policy. Input adapter choices remain specific to each analysis. */
export interface HealthLintConfiguration {
  referenceDate?: string;
  rules?: Record<string, HealthLintRuleConfig>;
  includeEvidence?: boolean;
  calculateScore?: boolean;
  severityWeights?: HealthLintSeverityWeights;
}

export interface HealthLintOptions extends HealthLintInputOptions, HealthLintConfiguration {}
