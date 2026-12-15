import { toEpochDay } from '@healthkitos/core';
import { ENCOUNTER_STATUSES, ENCOUNTER_TYPES } from '@healthkitos/medmock';
import type { ClinicalEncounter, Encounter, EncounterType, Patient } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import { createInternalConcept } from '../terminology/index.js';
import type { FhirEncounter } from '../types/encounter.js';
import { mapPatient } from './patient.js';

const CLASSES: Readonly<Record<EncounterType, string>> = Object.freeze({
  outpatient: 'AMB',
  inpatient: 'IMP',
  emergency: 'EMER',
});
export const FHIR_ENCOUNTER_CLASS_SYSTEM = 'http://terminology.hl7.org/CodeSystem/v3-ActCode';

export function mapEncounter(
  source: Encounter | ClinicalEncounter,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirEncounter {
  mapPatient(patient);
  if (
    source.synthetic !== true ||
    !/^ENC-[0-9A-F]{12}$/.test(source.id) ||
    source.patientId !== patient.id ||
    !ENCOUNTER_TYPES.includes(source.type) ||
    !ENCOUNTER_STATUSES.includes(source.status)
  ) {
    throw new RangeError('Invalid synthetic encounter or patient relationship.');
  }
  const start = toEpochDay(source.startDate);
  const birth = toEpochDay(patient.birthDate);
  const reference = toEpochDay(patient.referenceDate);
  const end = source.endDate === undefined ? undefined : toEpochDay(source.endDate);
  if (
    start < birth ||
    (source.status === 'planned' ? start <= reference : start > reference) ||
    (source.status === 'finished'
      ? end === undefined || end < start || end > reference
      : end !== undefined)
  ) {
    throw new RangeError('Invalid synthetic encounter chronology.');
  }
  const resource: FhirEncounter = {
    ...createFhirIdentity('Encounter', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    status: source.status,
    class: { system: FHIR_ENCOUNTER_CLASS_SYSTEM, code: CLASSES[source.type] },
    subject: createFhirReference(createFhirIdentity('Patient', patient.id), mode),
    period: { start: source.startDate },
  };
  if (source.endDate !== undefined) {
    resource.period.end = source.endDate;
  }
  if ('reasons' in source && source.reasons.length > 0) {
    resource.reasonCode = source.reasons.map((reason) =>
      createInternalConcept('healthkitos-encounter-reason', reason),
    );
  }
  if ('reasonConditionIds' in source && source.reasonConditionIds.length > 0) {
    resource.reasonReference = source.reasonConditionIds.map((id) =>
      createFhirReference(createFhirIdentity('Condition', id), mode),
    );
  }
  return resource;
}
