import type { HealthLintCategory, HealthLintIssue, HealthLintSeverity } from './diagnostic.js';
import type {
  HealthLintJsonObject,
  HealthLintPreparedInput,
  HealthLintResolvedFormat,
} from './input.js';

export interface HealthLintContext {
  readonly input: HealthLintPreparedInput;
  readonly referenceDate?: string;
  readonly options: HealthLintJsonObject;
  readonly includeEvidence: boolean;
}

export interface HealthLintRule {
  readonly id: string;
  readonly description: string;
  readonly category: HealthLintCategory;
  readonly severity: HealthLintSeverity;
  readonly formats: readonly HealthLintResolvedFormat[];
  evaluate(context: HealthLintContext): readonly HealthLintIssue[];
}
