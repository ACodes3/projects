import { CONDITION_STATUSES } from '@healthkitos/medmock';
import type { Condition, ClinicalCondition, Patient } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import { createInternalConcept } from '../terminology/index.js';
import type { FhirCondition } from '../types/condition.js';
import { validateClinicalDates, validateSeverity, validateTextList } from './clinical-dates.js';

export const FHIR_CONDITION_CLINICAL_SYSTEM =
  'http://terminology.hl7.org/CodeSystem/condition-clinical';

export function mapCondition(
  source: Condition | ClinicalCondition,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirCondition {
  validateClinicalDates(source, patient);
  if (
    !/^CON-[0-9A-F]{12}$/.test(source.id) ||
    source.codeSystem !== 'healthkitos-condition' ||
    !CONDITION_STATUSES.includes(source.clinicalStatus) ||
    typeof source.display !== 'string' ||
    source.display.trim().length === 0 ||
    (source.encounterId !== undefined && !/^ENC-[0-9A-F]{12}$/.test(source.encounterId))
  ) {
    throw new RangeError('Invalid synthetic condition.');
  }
  const resource: FhirCondition = {
    ...createFhirIdentity('Condition', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    clinicalStatus: {
      coding: [{ system: FHIR_CONDITION_CLINICAL_SYSTEM, code: source.clinicalStatus }],
    },
    code: createInternalConcept(source.codeSystem, source.code, source.display),
    subject: createFhirReference(createFhirIdentity('Patient', patient.id), mode),
    onsetDateTime: source.onsetDate,
    recordedDate: source.recordedDate,
  };
  if (source.encounterId !== undefined) {
    resource.encounter = createFhirReference(
      createFhirIdentity('Encounter', source.encounterId),
      mode,
    );
  }
  if (source.resolvedDate !== undefined) {
    resource.abatementDateTime = source.resolvedDate;
  }
  if ('severity' in source) {
    validateSeverity(source.severity);
    validateTextList(source.symptoms);
    resource.severity = { text: source.severity };
    if (source.symptoms.length > 0) {
      resource.evidence = [{ code: source.symptoms.map((text) => ({ text })) }];
    }
    resource.note = [
      { text: `Modeled disease course: ${source.course}. Phenotype: ${source.phenotype}.` },
    ];
  }
  return resource;
}
