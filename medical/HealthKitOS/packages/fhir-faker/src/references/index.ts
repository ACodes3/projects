export {
  FHIR_IDENTITY_VERSION,
  FHIR_SYNTHETIC_BASE,
  HEALTHKITOS_IDENTIFIER_SYSTEM,
  HEALTHKITOS_TAG_SYSTEM,
  isFhirLogicalId,
  isFhirResourceType,
  createFhirIdentity,
  deriveFhirId,
  createBusinessIdentifier,
  createSyntheticMeta,
} from './identity.js';
export { createFhirFullUrl, createFhirReference } from './reference.js';
export type { FhirReferenceMode } from './reference.js';
export { FhirIdentityRegistry } from './registry.js';
