/** Generated subset of FHIR R4 Coding. Not a complete resource type model. */
export interface FhirCoding {
  system: string;
  code: string;
  display?: string;
  version?: string;
}

/** Generated subset of FHIR R4 CodeableConcept. */
export interface FhirCodeableConcept {
  coding: FhirCoding[];
  text?: string;
}

/** Generated subset of FHIR R4 Quantity. */
export interface FhirQuantity {
  value: number;
  unit: string;
  system?: string;
  code?: string;
}
