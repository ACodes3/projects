export interface FhirReferenceCase {
  id: string;
  inputs: unknown;
  run(): unknown;
}

export function referenceCases(
  api: typeof import('../../packages/fhir-faker/src/index.js'),
): FhirReferenceCase[];
