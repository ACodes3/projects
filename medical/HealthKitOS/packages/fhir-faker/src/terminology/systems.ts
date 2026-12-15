export const FHIR_R4_VERSION = '4.0.1';

export const FHIR_CODE_SYSTEMS = Object.freeze({
  loinc: 'http://loinc.org',
  ucum: 'http://unitsofmeasure.org',
  snomedCt: 'http://snomed.info/sct',
  rxNorm: 'http://www.nlm.nih.gov/research/umls/rxnorm',
});

// Project-owned namespace. These are identifiers, not live terminology endpoints.
const INTERNAL_BASE = 'https://github.com/ACodes3/HealthKitOS/CodeSystem';

export const HEALTHKITOS_CODE_SYSTEMS = Object.freeze({
  'healthkitos-condition': `${INTERNAL_BASE}/condition`,
  'healthkitos-allergy': `${INTERNAL_BASE}/allergy`,
  'healthkitos-medication': `${INTERNAL_BASE}/medication`,
  'healthkitos-observation': `${INTERNAL_BASE}/observation`,
  'healthkitos-lab-panel': `${INTERNAL_BASE}/lab-panel`,
  'healthkitos-lab-analyte': `${INTERNAL_BASE}/lab-analyte`,
  'healthkitos-procedure': `${INTERNAL_BASE}/procedure`,
  'healthkitos-vaccine': `${INTERNAL_BASE}/vaccine`,
  'healthkitos-social-history': `${INTERNAL_BASE}/social-history`,
  'healthkitos-encounter-reason': `${INTERNAL_BASE}/encounter-reason`,
  'healthkitos-specimen': `${INTERNAL_BASE}/specimen`,
});

export type HealthKitOSCodeSystem = keyof typeof HEALTHKITOS_CODE_SYSTEMS;

export function getInternalCodeSystem(sourceSystem: HealthKitOSCodeSystem): string {
  if (!Object.hasOwn(HEALTHKITOS_CODE_SYSTEMS, sourceSystem)) {
    throw new RangeError(`Unsupported HealthKitOS code system: ${sourceSystem}`);
  }

  return HEALTHKITOS_CODE_SYSTEMS[sourceSystem];
}
