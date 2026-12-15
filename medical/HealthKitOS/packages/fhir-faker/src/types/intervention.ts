import type { FhirCodeableConcept } from './datatypes.js';
import type { FhirTextConcept } from './condition.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

/** Generated subset of R4 Procedure. */
export interface FhirProcedure extends FhirResource<'Procedure'> {
  identifier: FhirIdentifier[];
  status: 'completed';
  category: FhirTextConcept;
  code: FhirCodeableConcept;
  subject: FhirReference;
  encounter: FhirReference;
  performedDateTime: string;
  reasonReference?: FhirReference[];
  bodySite: FhirTextConcept[];
  outcome: FhirTextConcept;
  complication?: FhirTextConcept[];
  note: { text: string }[];
}

/** Generated subset of R4 Immunization. */
export interface FhirImmunization extends FhirResource<'Immunization'> {
  identifier: FhirIdentifier[];
  status: 'completed';
  vaccineCode: FhirCodeableConcept;
  patient: FhirReference;
  encounter: FhirReference;
  occurrenceDateTime: string;
  route: FhirTextConcept;
  site: FhirTextConcept;
  protocolApplied: { doseNumberPositiveInt: number }[];
  note: { text: string }[];
}

export type FhirInterventionResource = FhirProcedure | FhirImmunization;
