import type {
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintResolvedFormat,
} from '../types/input.js';
import { HealthLintInputError } from '../input/error.js';
import { isJsonObject } from '../input/value.js';

const scenarioCollections = [
  'patients',
  'encounters',
  'conditions',
  'allergies',
  'medications',
  'observations',
] as const;
export { scenarioCollections };

export function medmockShape(
  value: HealthLintJsonObject,
): 'record' | 'clinical-dataset' | 'scenario' | undefined {
  if (value.synthetic !== true) return undefined;
  if (Object.hasOwn(value, 'records')) return 'clinical-dataset';
  if (Object.hasOwn(value, 'patients')) return 'scenario';
  if (Object.hasOwn(value, 'patient') && Object.hasOwn(value, 'ruleVersion')) return 'record';
  if (Object.hasOwn(value, 'givenName') && Object.hasOwn(value, 'birthDate')) return 'record';
  return undefined;
}

function marker(value: HealthLintJsonValue): HealthLintResolvedFormat {
  if (!isJsonObject(value)) return 'generic';
  if (Object.hasOwn(value, 'resourceType')) return 'fhir-r4';
  if (medmockShape(value)) return 'medmock';
  return 'generic';
}

export function detectFormat(
  root: HealthLintJsonObject | readonly HealthLintJsonValue[],
): HealthLintResolvedFormat {
  if (!Array.isArray(root)) return marker(root);
  const formats = new Set(root.map(marker));
  if (formats.size > 1) {
    throw new HealthLintInputError(
      'AMBIGUOUS_FORMAT',
      'Mixed record formats require explicit generic analysis.',
    );
  }
  return formats.values().next().value ?? 'generic';
}
