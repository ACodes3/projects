import type { ObservationStatus } from '@healthkitos/medmock';
import type { FhirCodeableConcept, FhirQuantity } from './datatypes.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

export type FhirObservationComponent = {
  code: FhirCodeableConcept;
} & (
  | { valueQuantity: FhirQuantity; dataAbsentReason?: never }
  | { valueQuantity?: never; dataAbsentReason: FhirCodeableConcept }
);

/** Generated subset of R4 Observation; quantity and blood-pressure variants. */
export type FhirObservation = FhirResource<'Observation'> & {
  identifier: FhirIdentifier[];
  status: ObservationStatus;
  category: FhirCodeableConcept[];
  code: FhirCodeableConcept;
  subject: FhirReference;
  encounter?: FhirReference;
  effectiveDateTime: string;
  derivedFrom?: FhirReference[];
} & (
    | { valueQuantity: FhirQuantity; component?: never }
    | { valueQuantity?: never; component: FhirObservationComponent[] }
  );
