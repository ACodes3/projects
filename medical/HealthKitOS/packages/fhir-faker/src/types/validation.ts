import type { FhirIdentity } from './resource.js';

export type FhirValidationSeverity = 'error' | 'warning';
export type FhirValidationCode =
  | 'INVALID_JSON'
  | 'REQUIRED'
  | 'TYPE'
  | 'CARDINALITY'
  | 'UNSUPPORTED_FIELD'
  | 'UNSUPPORTED_RESOURCE'
  | 'INVALID_ID'
  | 'INVALID_DATE'
  | 'INVALID_CODE'
  | 'INVALID_QUANTITY'
  | 'INVALID_CHOICE'
  | 'INVALID_REFERENCE'
  | 'REFERENCE_TYPE'
  | 'DUPLICATE_ID'
  | 'DUPLICATE_REFERENCE'
  | 'UNRESOLVED_REFERENCE'
  | 'PATIENT_MISMATCH'
  | 'ENCOUNTER_MISMATCH'
  | 'CHRONOLOGY'
  | 'LAB_RANGE'
  | 'LAB_INTERPRETATION'
  | 'LAB_RELATIONSHIP'
  | 'BLOOD_PRESSURE'
  | 'ATTACHMENT'
  | 'NARRATIVE'
  | 'BUNDLE_ENTRY'
  | 'BUNDLE_FULL_URL'
  | 'BUNDLE_REQUEST'
  | 'BUNDLE_SEARCH'
  | 'BATCH_DEPENDENCY'
  | 'DOCUMENT_GRAPH'
  | 'SEARCH_TARGET_NOT_INCLUDED';

export interface FhirValidationIssue {
  code: FhirValidationCode;
  severity: FhirValidationSeverity;
  /** JSON path rooted at the supplied input. */
  path: string;
  message: string;
  resource?: FhirIdentity;
}

export interface FhirValidationReport {
  valid: boolean;
  scope: 'resource' | 'dataset' | 'bundle';
  issues: FhirValidationIssue[];
  errorCount: number;
  warningCount: number;
  resourceCount: number;
  referenceCount: number;
}

export interface FhirBundleValidationOptions {
  /** Explicit declarations, not verification of actual destination-server state. */
  existingTargets?: readonly FhirIdentity[];
}
