import { ageInYears, isValidDate, toEpochDay, toUtcTimestamp } from '@healthkitos/core';
import type {
  ClinicalPatientRecord,
  ClinicalProcedure,
  ClinicalImmunization,
  Patient,
} from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
  FhirIdentityRegistry,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import { createInternalConcept } from '../terminology/index.js';
import { PROCEDURE_SOURCE_CATALOG, VACCINE_SOURCE_CATALOG } from '../terminology/intervention.js';
import type {
  FhirProcedure,
  FhirImmunization,
  FhirInterventionResource,
} from '../types/intervention.js';
import type { FhirResourceType } from '../types/resource.js';
import { mapPatient } from './patient.js';

const nonempty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

function reference(type: FhirResourceType, id: string, mode: FhirReferenceMode) {
  return createFhirReference(createFhirIdentity(type, id), mode);
}

function validateEvent(
  source: ClinicalProcedure | ClinicalImmunization,
  patient: Patient,
  timestamp: string,
  prefix: 'PRC' | 'IMM',
): string {
  mapPatient(patient);
  toUtcTimestamp(timestamp);
  const day = timestamp.slice(0, 10);
  if (
    source.synthetic !== true ||
    source.patientId !== patient.id ||
    !(prefix === 'PRC' ? /^PRC-[0-9A-F]{12}$/ : /^IMM-[0-9A-F]{12}$/).test(source.id) ||
    !/^ENC-[0-9A-F]{12}$/.test(source.encounterId) ||
    source.status !== 'completed' ||
    toEpochDay(day) < toEpochDay(patient.birthDate) ||
    toEpochDay(day) > toEpochDay(patient.referenceDate)
  ) {
    throw new RangeError('Invalid synthetic intervention, patient relationship or event date.');
  }
  return day;
}

// Match MedMock's end-of-month clamping for the completed-month age check.
function ageInCompletedMonths(birth: string, day: string): number {
  let months =
    (Number(day.slice(0, 4)) - Number(birth.slice(0, 4))) * 12 +
    Number(day.slice(5, 7)) -
    Number(birth.slice(5, 7));
  const prefix = day.slice(0, 8);
  let anniversaryDay = Number(birth.slice(8, 10));
  while (!isValidDate(`${prefix}${String(anniversaryDay).padStart(2, '0')}`)) anniversaryDay--;
  if (Number(day.slice(8, 10)) < anniversaryDay) months--;
  return months;
}

/** Preserve a modeled procedure without inventing actors, devices or outcomes. */
export function mapProcedure(
  source: ClinicalProcedure,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirProcedure {
  const day = validateEvent(source, patient, source.performedAt, 'PRC');
  if (!Object.hasOwn(PROCEDURE_SOURCE_CATALOG, source.code)) {
    throw new RangeError('Unsupported synthetic procedure code.');
  }
  const definition = PROCEDURE_SOURCE_CATALOG[source.code];
  if (
    source.display !== definition.display ||
    source.category !== definition.category ||
    source.bodySite !== definition.bodySite ||
    ageInYears(patient.birthDate, day) < definition.minimumAge ||
    !nonempty(source.outcome) ||
    !['none', 'local', 'general'].includes(source.anesthesia) ||
    !Array.isArray(source.complications) ||
    !Array.from(source.complications).every(nonempty) ||
    !Array.isArray(source.conditionIds) ||
    !Array.from(source.conditionIds).every(
      (id) => typeof id === 'string' && /^CON-[0-9A-F]{12}$/.test(id),
    ) ||
    new Set(source.conditionIds).size !== source.conditionIds.length
  ) {
    throw new RangeError('Invalid procedure catalog descriptors, details or condition references.');
  }
  return {
    ...createFhirIdentity('Procedure', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    status: source.status,
    category: { text: source.category },
    code: createInternalConcept('healthkitos-procedure', source.code, source.display),
    subject: reference('Patient', patient.id, mode),
    encounter: reference('Encounter', source.encounterId, mode),
    performedDateTime: source.performedAt,
    ...(source.conditionIds.length > 0
      ? {
          reasonReference: source.conditionIds.map((id) => reference('Condition', id, mode)),
        }
      : {}),
    bodySite: [{ text: source.bodySite }],
    outcome: { text: source.outcome },
    ...(source.complications.length > 0
      ? {
          complication: source.complications.map((text) => ({ text })),
        }
      : {}),
    note: [{ text: `Source anesthesia: ${source.anesthesia}.` }],
  };
}

/** Preserve a recorded synthetic administration, not a recommendation or new dose. */
export function mapImmunization(
  source: ClinicalImmunization,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirImmunization {
  const day = validateEvent(source, patient, source.administeredAt, 'IMM');
  if (!Object.hasOwn(VACCINE_SOURCE_CATALOG, source.code)) {
    throw new RangeError('Unsupported synthetic vaccine code.');
  }
  const definition = VACCINE_SOURCE_CATALOG[source.code];
  const months = ageInCompletedMonths(patient.birthDate, day);
  if (
    source.display !== definition.display ||
    source.route !== definition.route ||
    source.ageAtAdministration !== ageInYears(patient.birthDate, day) ||
    source.ageMonthsAtAdministration !== months ||
    source.site !== (months < 36 ? 'anterolateral-thigh' : 'deltoid') ||
    months < definition.minimumAgeMonths ||
    day < definition.recordedFrom ||
    !Number.isInteger(source.doseNumber) ||
    source.doseNumber < 1 ||
    source.doseNumber > 2147483647
  ) {
    throw new RangeError(
      'Invalid vaccine catalog descriptors, administration age, site or dose number.',
    );
  }
  return {
    ...createFhirIdentity('Immunization', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    status: source.status,
    vaccineCode: createInternalConcept('healthkitos-vaccine', source.code, source.display),
    patient: reference('Patient', patient.id, mode),
    encounter: reference('Encounter', source.encounterId, mode),
    occurrenceDateTime: source.administeredAt,
    route: { text: source.route },
    site: { text: source.site },
    protocolApplied: [{ doseNumberPositiveInt: source.doseNumber }],
    note: [
      {
        text: `Source age at administration: ${source.ageAtAdministration} completed years; ${source.ageMonthsAtAdministration} completed months.`,
      },
    ],
  };
}

export interface FhirClinicalInterventionResult {
  resources: FhirInterventionResource[];
  /** Intervention identities only; merge at dataset assembly. */
  registry: FhirIdentityRegistry;
}

/** Convert interventions in source order and validate their clinical relationships. */
export function mapClinicalInterventions(
  record: Pick<
    ClinicalPatientRecord,
    'patient' | 'encounters' | 'conditions' | 'allergies' | 'procedures' | 'immunizations'
  >,
  mode: FhirReferenceMode = 'relative',
): FhirClinicalInterventionResult {
  const { patient, encounters, conditions, allergies, procedures, immunizations } = record;
  mapPatient(patient);
  reference('Patient', patient.id, mode);
  const encounterMap = new Map(encounters.map((entry) => [entry.id, entry]));
  const conditionMap = new Map(conditions.map((entry) => [entry.id, entry]));
  if (encounterMap.size !== encounters.length || conditionMap.size !== conditions.length) {
    throw new RangeError('Duplicate clinical encounter or condition identity.');
  }
  const registry = new FhirIdentityRegistry();
  const resources: FhirInterventionResource[] = [];
  function checkEncounter(id: string, timestamp: string): void {
    const encounter = encounterMap.get(id);
    const day = toEpochDay(timestamp.slice(0, 10));
    if (
      !encounter ||
      encounter.patientId !== patient.id ||
      encounter.synthetic !== true ||
      encounter.status !== 'finished' ||
      day < toEpochDay(encounter.startDate) ||
      day > toEpochDay(encounter.endDate)
    ) {
      throw new RangeError('Intervention does not match its clinical encounter.');
    }
  }
  for (const source of procedures) {
    const mapped = mapProcedure(source, patient, mode);
    checkEncounter(source.encounterId, source.performedAt);
    for (const id of source.conditionIds) {
      const condition = conditionMap.get(id);
      if (
        !condition ||
        condition.patientId !== patient.id ||
        condition.synthetic !== true ||
        toEpochDay(condition.recordedDate) > toEpochDay(source.performedAt.slice(0, 10))
      ) {
        throw new RangeError('Procedure references an invalid clinical condition.');
      }
    }
    registry.register('Procedure', mapped.id, [source.id]);
    resources.push(mapped);
  }
  const vaccineKeys = new Set<string>();
  for (const source of immunizations) {
    const mapped = mapImmunization(source, patient, mode);
    checkEncounter(source.encounterId, source.administeredAt);
    const day = source.administeredAt.slice(0, 10);
    const key = `${source.code}:${day}:${source.doseNumber}`;
    if (vaccineKeys.has(key)) throw new RangeError('Duplicate modeled vaccine administration.');
    vaccineKeys.add(key);
    for (const allergy of allergies) {
      if (allergy.patientId !== patient.id || allergy.synthetic !== true) {
        throw new RangeError('Invalid clinical allergy ownership.');
      }
      if (
        toEpochDay(allergy.onsetDate) <= toEpochDay(day) &&
        allergy.excludedVaccineCodes.includes(source.code)
      ) {
        throw new RangeError('Immunization conflicts with a source vaccine exclusion.');
      }
    }
    registry.register('Immunization', mapped.id, [source.id]);
    resources.push(mapped);
  }
  return { resources, registry };
}
