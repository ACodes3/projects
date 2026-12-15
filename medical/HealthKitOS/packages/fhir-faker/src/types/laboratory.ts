import type { FhirCodeableConcept, FhirQuantity } from './datatypes.js';
import type { FhirObservation } from './observation.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

export interface FhirDiagnosticReport extends FhirResource<'DiagnosticReport'> {
  identifier: FhirIdentifier[];
  status: 'final';
  category: FhirCodeableConcept[];
  code: FhirCodeableConcept;
  subject: FhirReference;
  encounter: FhirReference;
  effectiveDateTime: string;
  issued: string;
  specimen: FhirReference[];
  result: FhirReference[];
}

export interface FhirSpecimen extends FhirResource<'Specimen'> {
  identifier: FhirIdentifier[];
  type: FhirCodeableConcept;
  subject: FhirReference;
  collection: {
    collectedDateTime: string;
    fastingStatusCodeableConcept: FhirCodeableConcept;
  };
}

export interface FhirLabReferenceRange {
  low: FhirQuantity;
  high: FhirQuantity;
  text: string;
}

export type FhirLabObservation = Extract<FhirObservation, { valueQuantity: FhirQuantity }> & {
  status: 'final';
  encounter: FhirReference;
  issued: string;
  specimen: FhirReference;
  interpretation: FhirCodeableConcept[];
  referenceRange: FhirLabReferenceRange[];
};

export type FhirLaboratoryResource = FhirDiagnosticReport | FhirSpecimen | FhirLabObservation;
