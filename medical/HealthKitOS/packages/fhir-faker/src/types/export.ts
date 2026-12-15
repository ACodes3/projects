import type { FhirBundleValidationOptions } from './validation.js';

export interface FhirExportOptions extends FhirBundleValidationOptions {
  /** Permit intentionally invalid FHIR, but never non-JSON data. */
  allowInvalid?: boolean;
}
export interface FhirJSONExportOptions extends FhirExportOptions {
  pretty?: boolean;
}
export interface FhirNDJSONExportOptions extends FhirExportOptions {
  /** Preserve a Bundle as one line by default; explicitly discard its envelope with entries. */
  bundleMode?: 'preserve' | 'entries';
}
