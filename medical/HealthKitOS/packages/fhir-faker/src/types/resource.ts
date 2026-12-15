import type { FhirCoding } from './datatypes.js';

/** Resource types within the planned HealthKitOS R4 generation scope. */
export const FHIR_RESOURCE_TYPES = Object.freeze([
  'Patient',
  'Encounter',
  'Condition',
  'AllergyIntolerance',
  'MedicationRequest',
  'MedicationStatement',
  'Medication',
  'Observation',
  'DiagnosticReport',
  'Specimen',
  'Procedure',
  'Immunization',
  'FamilyMemberHistory',
  'DocumentReference',
  'Composition',
  'Practitioner',
  'PractitionerRole',
  'Organization',
  'Location',
  'Bundle',
] as const);

export type FhirResourceType = (typeof FHIR_RESOURCE_TYPES)[number];

export interface FhirIdentifier {
  system: string;
  value: string;
}

export interface FhirMeta {
  tag: FhirCoding[];
}

/** Generated resource subset, not an exhaustive R4 Resource definition. */
export interface FhirResource<T extends FhirResourceType = FhirResourceType> {
  resourceType: T;
  id: string;
  meta?: FhirMeta;
}

export interface FhirReference {
  reference: string;
  type: FhirResourceType;
}

export interface FhirIdentity<T extends FhirResourceType = FhirResourceType> {
  readonly resourceType: T;
  readonly id: string;
}
