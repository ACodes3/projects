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

export interface HealthLintRuleMetadata {
  readonly id: string;
  readonly description: string;
  readonly category: HealthLintCategory;
  readonly severity: HealthLintSeverity;
  readonly formats: readonly HealthLintResolvedFormat[];
}

export interface HealthLintRule extends HealthLintRuleMetadata {
  /** Optional synchronous validation of the effective rule options; throw to fail the rule. */
  validateOptions?(options: HealthLintJsonObject): void;
  evaluate(context: HealthLintContext): readonly HealthLintIssue[];
}
