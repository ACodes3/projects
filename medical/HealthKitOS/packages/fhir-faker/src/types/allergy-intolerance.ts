import type {
  AllergyCategory,
  AllergyCriticality,
  AllergyType,
  Severity,
} from '@healthkitos/medmock';
import type { FhirCodeableConcept } from './datatypes.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';
import type { FhirTextConcept } from './condition.js';

export interface FhirAllergyReaction {
  manifestation: FhirTextConcept[];
  severity: Severity;
}

/** Generated subset of R4 AllergyIntolerance. */
export interface FhirAllergyIntolerance extends FhirResource<'AllergyIntolerance'> {
  identifier: FhirIdentifier[];
  clinicalStatus: FhirCodeableConcept;
  code: FhirCodeableConcept;
  patient: FhirReference;
  type: AllergyType;
  category: AllergyCategory[];
  criticality: AllergyCriticality;
  onsetDateTime: string;
  recordedDate: string;
  reaction?: FhirAllergyReaction[];
  note?: { text: string }[];
}
