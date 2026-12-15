import { FHIR_RESOURCE_TYPES } from '../types/resource.js';
import type {
  FhirIdentity,
  FhirIdentifier,
  FhirMeta,
  FhirResourceType,
} from '../types/resource.js';

export const FHIR_IDENTITY_VERSION = '1.0.0';
export const FHIR_SYNTHETIC_BASE = 'https://healthkitos.invalid/fhir';
export const HEALTHKITOS_IDENTIFIER_SYSTEM = 'https://github.com/ACodes3/HealthKitOS/identifier';
export const HEALTHKITOS_TAG_SYSTEM =
  'https://github.com/ACodes3/HealthKitOS/CodeSystem/resource-tag';

const LOGICAL_ID = /^[A-Za-z0-9.-]{1,64}$/;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isFhirLogicalId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    LOGICAL_ID.test(value) &&
    value !== '.' &&
    value !== '..' &&
    !/\s/.test(value) &&
    (!UUID_SHAPE.test(value) || value === value.toLowerCase())
  );
}

export function isFhirResourceType(value: unknown): value is FhirResourceType {
  return typeof value === 'string' && FHIR_RESOURCE_TYPES.some((type) => type === value);
}

export function createFhirIdentity<T extends FhirResourceType>(
  resourceType: T,
  id: string,
): FhirIdentity<T> {
  if (!isFhirResourceType(resourceType)) {
    throw new RangeError(`Unsupported FHIR resource type: ${resourceType}`);
  }
  if (!isFhirLogicalId(id)) {
    throw new RangeError(`Invalid FHIR logical ID: ${id}`);
  }
  return Object.freeze({ resourceType, id });
}

/** Injective length-prefixed derivation for short ASCII source keys. Never truncates. */
export function deriveFhirId(namespace: string, ...parts: string[]): string {
  const segments = [namespace, ...parts];
  if (parts.length === 0 || !segments.every(isFhirLogicalId)) {
    throw new RangeError('Derived IDs require a namespace and valid logical ID parts.');
  }
  const id = `d.${segments.map((part) => `${part.length}.${part}`).join('')}`;
  if (!isFhirLogicalId(id)) {
    throw new RangeError('Derived FHIR logical ID exceeds the supported 64-character limit.');
  }
  return id;
}

export function createBusinessIdentifier(sourceId: string): FhirIdentifier {
  if (
    typeof sourceId !== 'string' ||
    sourceId.trim().length === 0 ||
    Array.from(sourceId).some((character) => character.charCodeAt(0) < 32)
  ) {
    throw new RangeError('Business identifier must be nonempty and contain no control characters.');
  }
  return { system: HEALTHKITOS_IDENTIFIER_SYSTEM, value: sourceId };
}

export function createSyntheticMeta(): FhirMeta {
  return {
    tag: [{ system: HEALTHKITOS_TAG_SYSTEM, code: 'synthetic', display: 'Synthetic test data' }],
  };
}
