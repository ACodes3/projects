import type { FhirIdentity, FhirReference } from '../types/resource.js';
import { createFhirIdentity, FHIR_SYNTHETIC_BASE } from './identity.js';

export type FhirReferenceMode = 'relative' | 'absolute';

export function createFhirFullUrl(identity: FhirIdentity): string {
  const checked = createFhirIdentity(identity.resourceType, identity.id);
  return `${FHIR_SYNTHETIC_BASE}/${checked.resourceType}/${checked.id}`;
}

export function createFhirReference(
  identity: FhirIdentity,
  mode: FhirReferenceMode = 'relative',
): FhirReference {
  const checked = createFhirIdentity(identity.resourceType, identity.id);
  if (mode !== 'relative' && mode !== 'absolute') {
    throw new RangeError(`Unsupported reference mode: ${mode}`);
  }
  return {
    reference:
      mode === 'absolute' ? createFhirFullUrl(checked) : `${checked.resourceType}/${checked.id}`,
    type: checked.resourceType,
  };
}
