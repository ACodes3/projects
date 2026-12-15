import type { EncounterStatus } from '@healthkitos/medmock';
import type { FhirCoding, FhirCodeableConcept } from './datatypes.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

export interface FhirPeriod {
  start: string;
  end?: string;
}

/** Encounter fields emitted by HealthKitOS, not the complete R4 type. */
export interface FhirEncounter extends FhirResource<'Encounter'> {
  identifier: FhirIdentifier[];
  status: EncounterStatus;
  class: FhirCoding;
  subject: FhirReference;
  period: FhirPeriod;
  reasonCode?: FhirCodeableConcept[];
  reasonReference?: FhirReference[];
}
