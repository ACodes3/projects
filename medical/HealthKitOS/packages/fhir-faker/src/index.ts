export type { FhirFakerOptions } from './models/options.js';

export type { FhirCoding, FhirCodeableConcept, FhirQuantity } from './types/datatypes.js';

export * from './terminology/index.js';

export { FHIR_RESOURCE_TYPES } from './types/resource.js';
export type {
  FhirResourceType,
  FhirIdentifier,
  FhirMeta,
  FhirResource,
  FhirReference,
  FhirIdentity,
} from './types/resource.js';
export * from './references/index.js';
