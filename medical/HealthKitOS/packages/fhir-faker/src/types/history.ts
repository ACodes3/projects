import type { FhirCodeableConcept, FhirQuantity } from './datatypes.js';
import type { FhirTextConcept } from './condition.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

/** A reported family condition, without an invented relative identity. */
export interface FhirFamilyMemberHistory extends FhirResource<'FamilyMemberHistory'> {
  identifier: FhirIdentifier[];
  status: 'partial';
  patient: FhirReference;
  date: string;
  relationship: FhirTextConcept;
  condition: ({ code: FhirCodeableConcept } & (
    | { onsetAge: FhirQuantity; onsetString?: never }
    | { onsetAge?: never; onsetString: '0 completed years' }
  ))[];
  note: { text: string }[];
}

/** Exactly one R4 value[x] representation for each reported social-history field. */
export type FhirSocialHistoryValue =
  | {
      valueQuantity: FhirQuantity;
      valueCodeableConcept?: never;
      valueString?: never;
      valueDateTime?: never;
    }
  | {
      valueQuantity?: never;
      valueCodeableConcept: FhirCodeableConcept;
      valueString?: never;
      valueDateTime?: never;
    }
  | {
      valueQuantity?: never;
      valueCodeableConcept?: never;
      valueString: string;
      valueDateTime?: never;
    }
  | {
      valueQuantity?: never;
      valueCodeableConcept?: never;
      valueString?: never;
      valueDateTime: string;
    };

export type FhirSocialHistoryObservation = FhirResource<'Observation'> & {
  identifier: FhirIdentifier[];
  status: 'final';
  category: FhirCodeableConcept[];
  code: FhirCodeableConcept;
  subject: FhirReference;
  effectiveDateTime: string;
} & FhirSocialHistoryValue;

export type FhirHistoryResource = FhirFamilyMemberHistory | FhirSocialHistoryObservation;

/** Source coverage also describes a recorded but empty family history. */
export interface FhirHistoryCoverage {
  sourceId: string;
  recordedDate: string;
  resourceCount: number;
}
