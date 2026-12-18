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

// Use stable structural markers, not the validity of the clinical values being checked.
function hasFields(value: HealthLintJsonObject, fields: readonly string[]): boolean {
  return fields.every((field) => Object.hasOwn(value, field));
}

export function medmockAddress(value: HealthLintJsonObject): boolean {
  return (
    value.synthetic === true && hasFields(value, ['line', 'city', 'postalCode', 'countryCode'])
  );
}

export function medmockContact(value: HealthLintJsonObject): boolean {
  if (value.synthetic !== true || !hasFields(value, ['email', 'phone'])) return false;
  return ['email', 'phone'].some((field) => {
    const point = value[field];
    return (
      point !== undefined &&
      isJsonObject(point) &&
      point.synthetic === true &&
      point.system === field
    );
  });
}

const standaloneMarkers = [
  ['ENC-', '', ['type', 'status', 'startDate']],
  ['CON-', 'healthkitos-condition', ['clinicalStatus', 'onsetDate']],
  ['ALG-', 'healthkitos-allergy', ['criticality', 'onsetDate']],
  ['MED-', 'healthkitos-medication', ['status', 'authoredDate']],
  ['OBS-', 'healthkitos-observation', ['effectiveDate', 'value']],
] as const;

function standaloneEntity(value: HealthLintJsonObject): boolean {
  if (!Object.hasOwn(value, 'patientId')) return false;
  return standaloneMarkers.some(([prefix, system, fields]) => {
    const identified =
      typeof value.id === 'string' &&
      value.id.startsWith(prefix) &&
      /^[0-9A-F]{12}$/.test(value.id.slice(prefix.length));
    const coded = system !== '' && value.codeSystem === system;
    return (
      (identified && fields.some((field) => Object.hasOwn(value, field))) ||
      (coded && (Object.hasOwn(value, 'code') || identified))
    );
  });
}

export function medmockShape(
  value: HealthLintJsonObject,
): 'record' | 'clinical-dataset' | 'scenario' | undefined {
  if (value.synthetic !== true) return undefined;
  if (Object.hasOwn(value, 'records')) return 'clinical-dataset';
  if (Object.hasOwn(value, 'patients')) return 'scenario';
  if (Object.hasOwn(value, 'patient') && Object.hasOwn(value, 'ruleVersion')) return 'record';
  if (Object.hasOwn(value, 'givenName') && Object.hasOwn(value, 'birthDate')) return 'record';
  if (medmockAddress(value) || medmockContact(value) || standaloneEntity(value)) return 'record';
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
