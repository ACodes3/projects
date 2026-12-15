import type { FhirTextConcept } from './condition.js';
import type { FhirIdentifier, FhirReference, FhirResource } from './resource.js';

/** Inline UTF-8 attachment; size is the number of decoded bytes. */
export interface FhirClinicalNoteAttachment {
  contentType: 'text/plain; charset=utf-8' | 'application/json';
  data: string;
  size: number;
  title: string;
  creation: string;
}

/** R4 DocumentReference subset for the synthetic SOAP note workflow. */
export interface FhirDocumentReference extends FhirResource<'DocumentReference'> {
  identifier: FhirIdentifier[];
  status: 'current';
  type: FhirTextConcept;
  subject: FhirReference;
  description: string;
  content: { attachment: FhirClinicalNoteAttachment }[];
  context: {
    encounter: FhirReference[];
    related?: FhirReference[];
  };
}
