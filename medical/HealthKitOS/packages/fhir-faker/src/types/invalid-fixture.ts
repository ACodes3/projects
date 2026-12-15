import type { FhirIdentity } from './resource.js';
import type {
  FhirBundleValidationOptions,
  FhirValidationCode,
  FhirValidationIssue,
  FhirValidationReport,
} from './validation.js';

export type FhirDefectCode =
  | 'missing-id'
  | 'invalid-id'
  | 'unknown-field'
  | 'missing-patient-name'
  | 'invalid-birth-date'
  | 'invalid-status'
  | 'invalid-observation-code'
  | 'invalid-quantity'
  | 'conflicting-observation-value'
  | 'reversed-encounter-period'
  | 'reversed-lab-range'
  | 'invalid-vaccine-dose'
  | 'corrupt-soap-attachment'
  | 'broken-reference'
  | 'mismatched-reference-type'
  | 'wrong-reference-target'
  | 'cross-patient-reference'
  | 'duplicate-resource'
  | 'missing-target'
  | 'invalid-bundle-full-url'
  | 'missing-bundle-request'
  | 'invalid-bundle-request'
  | 'invalid-search-total'
  | 'missing-document-identifier'
  | 'invalid-document-narrative';
export type FhirInvalidFixtureScope = 'resource' | 'dataset' | 'bundle';
export type FhirFixtureJson =
  string | number | boolean | FhirFixtureJson[] | { [key: string]: FhirFixtureJson };
export interface FhirDefectOptions extends FhirBundleValidationOptions {
  /** Original identity, never an array position. Omit to use the first eligible resource. */
  target?: FhirIdentity;
}
export interface FhirDefectManifest {
  defect: FhirDefectCode;
  scope: FhirInvalidFixtureScope;
  target: FhirIdentity;
  path: string;
  operation: 'remove' | 'replace' | 'add' | 'append';
  before?: FhirFixtureJson;
  after?: FhirFixtureJson;
  expected: { code: FhirValidationCode; path: string };
  matchedIssues: FhirValidationIssue[];
}
export interface FhirInvalidFixtureResult {
  /** Intentionally invalid JSON; deliberately not typed as a valid FHIR resource. */
  fixture: FhirFixtureJson;
  manifest: FhirDefectManifest;
  baseline: FhirValidationReport;
  validation: FhirValidationReport;
}
