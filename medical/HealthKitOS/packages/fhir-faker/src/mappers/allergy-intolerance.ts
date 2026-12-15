import {
  ALLERGY_TYPES,
  ALLERGY_CATEGORIES,
  ALLERGY_STATUSES,
  ALLERGY_CRITICALITIES,
} from '@healthkitos/medmock';
import type { Allergy, ClinicalAllergy, Patient } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import { createInternalConcept } from '../terminology/index.js';
import type { FhirAllergyIntolerance } from '../types/allergy-intolerance.js';
import { validateClinicalDates, validateSeverity, validateTextList } from './clinical-dates.js';

export const FHIR_ALLERGY_CLINICAL_SYSTEM =
  'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical';

export function mapAllergyIntolerance(
  source: Allergy | ClinicalAllergy,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirAllergyIntolerance {
  validateClinicalDates(source, patient);
  if (
    !/^ALG-[0-9A-F]{12}$/.test(source.id) ||
    source.codeSystem !== 'healthkitos-allergy' ||
    !ALLERGY_TYPES.includes(source.type) ||
    !ALLERGY_CATEGORIES.includes(source.category) ||
    !ALLERGY_STATUSES.includes(source.clinicalStatus) ||
    !ALLERGY_CRITICALITIES.includes(source.criticality) ||
    typeof source.display !== 'string' ||
    source.display.trim().length === 0
  ) {
    throw new RangeError('Invalid synthetic allergy or intolerance.');
  }
  const resource: FhirAllergyIntolerance = {
    ...createFhirIdentity('AllergyIntolerance', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    clinicalStatus: {
      coding: [{ system: FHIR_ALLERGY_CLINICAL_SYSTEM, code: source.clinicalStatus }],
    },
    code: createInternalConcept(source.codeSystem, source.code, source.display),
    patient: createFhirReference(createFhirIdentity('Patient', patient.id), mode),
    type: source.type,
    category: [source.category],
    criticality: source.criticality,
    onsetDateTime: source.onsetDate,
    recordedDate: source.recordedDate,
  };
  if (source.resolvedDate !== undefined) {
    resource.note = [{ text: `Modeled resolution date: ${source.resolvedDate}.` }];
  }
  if ('reactions' in source) {
    validateSeverity(source.severity);
    validateTextList(source.reactions);
    if (source.reactions.length > 0) {
      resource.reaction = [
        { manifestation: source.reactions.map((text) => ({ text })), severity: source.severity },
      ];
    }
  }
  return resource;
}
