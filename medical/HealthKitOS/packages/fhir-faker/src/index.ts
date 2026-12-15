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
export type { FhirPatient, FhirHumanName, FhirAddress, FhirContactPoint } from './types/patient.js';
export type { FhirEncounter, FhirPeriod } from './types/encounter.js';
export { mapPatient } from './mappers/patient.js';
export { mapEncounter, FHIR_ENCOUNTER_CLASS_SYSTEM } from './mappers/encounter.js';
export { FhirFaker } from './fhir-faker.js';
