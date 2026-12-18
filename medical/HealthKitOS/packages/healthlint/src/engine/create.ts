import { HEALTHLINT_TERMINOLOGY_RULES } from '../rules/terminology.js';
import { HEALTHLINT_CLINICAL_RULES } from '../rules/clinical.js';
import { HEALTHLINT_TEMPORAL_RULES } from '../rules/temporal.js';
import { HEALTHLINT_REFERENCE_RULES } from '../rules/reference.js';
import { HEALTHLINT_IDENTITY_RULES } from '../rules/identity.js';
import { HEALTHLINT_COMPLETENESS_RULES } from '../rules/completeness.js';
import { HEALTHLINT_STRUCTURAL_RULES } from '../rules/structure.js';
import type { HealthLintConfiguration } from '../types/options.js';
import type { HealthLintRule } from '../types/rule.js';
import { HealthLint } from './healthlint.js';

/** Create a standard engine with the current built-in catalog, followed by custom rules. */
export function createHealthLint(
  additionalRules: readonly HealthLintRule[] = [],
  defaults: Readonly<HealthLintConfiguration> = {},
): HealthLint {
  return new HealthLint(
    [
      ...HEALTHLINT_STRUCTURAL_RULES,
      ...HEALTHLINT_COMPLETENESS_RULES,
      ...HEALTHLINT_IDENTITY_RULES,
      ...HEALTHLINT_REFERENCE_RULES,
      ...HEALTHLINT_TEMPORAL_RULES,
      ...HEALTHLINT_CLINICAL_RULES,
      ...HEALTHLINT_TERMINOLOGY_RULES,
      ...additionalRules,
    ],
    defaults,
  );
}
