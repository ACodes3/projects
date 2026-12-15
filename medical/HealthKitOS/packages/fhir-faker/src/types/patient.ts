import type { AdministrativeGender } from '@healthkitos/medmock';
import type { FhirIdentifier, FhirResource } from './resource.js';

export interface FhirHumanName {
  family: string;
  given: string[];
}

export interface FhirAddress {
  line: string[];
  city: string;
  postalCode: string;
  country: string;
}

export interface FhirContactPoint {
  system: 'email' | 'phone';
  value: string;
  use: 'home' | 'work' | 'mobile';
}

/** Patient fields emitted by HealthKitOS, not the complete R4 type. */
export interface FhirPatient extends FhirResource<'Patient'> {
  identifier: FhirIdentifier[];
  active: boolean;
  name: FhirHumanName[];
  gender: AdministrativeGender;
  birthDate: string;
  address?: FhirAddress[];
  telecom?: FhirContactPoint[];
}
