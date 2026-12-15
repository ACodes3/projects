import type { FhirCodeableConcept } from './datatypes.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

/** Text-only CodeableConcept for source concepts without a verified coding. */
export interface FhirTextConcept {
  text: string;
}

/** Generated subset of R4 Condition. */
export interface FhirCondition extends FhirResource<'Condition'> {
  identifier: FhirIdentifier[];
  clinicalStatus: FhirCodeableConcept;
  code: FhirCodeableConcept;
  subject: FhirReference;
  encounter?: FhirReference;
  onsetDateTime: string;
  recordedDate: string;
  abatementDateTime?: string;
  severity?: FhirTextConcept;
  evidence?: { code: FhirTextConcept[] }[];
  note?: { text: string }[];
}
