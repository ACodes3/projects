import type { MedicationStatus } from '@healthkitos/medmock';
import type { FhirCodeableConcept, FhirQuantity } from './datatypes.js';
import type { FhirTextConcept } from './condition.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

/** Generated subset of R4 Dosage, not a general prescribing model. */
export interface FhirDosage {
  text: string;
  route: FhirTextConcept;
  asNeededBoolean: boolean;
  timing?: {
    repeat: {
      frequency?: number;
      period?: number;
      periodUnit?: 'd';
      boundsDuration?: FhirQuantity;
    };
  };
  doseAndRate: { doseQuantity: FhirQuantity }[];
  maxDosePerPeriod: { numerator: FhirQuantity; denominator: FhirQuantity };
}

export interface FhirMedicationRequest extends FhirResource<'MedicationRequest'> {
  identifier: FhirIdentifier[];
  status: MedicationStatus;
  intent: 'order';
  medicationCodeableConcept: FhirCodeableConcept;
  subject: FhirReference;
  authoredOn: string;
  encounter?: FhirReference;
  reasonReference?: FhirReference[];
  reasonCode?: FhirTextConcept[];
  dosageInstruction?: FhirDosage[];
  note?: { text: string }[];
}
