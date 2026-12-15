import { toEpochDay } from '@healthkitos/core';
import { MEDICATION_STATUSES } from '@healthkitos/medmock';
import type { Medication, ClinicalMedication, Patient } from '@healthkitos/medmock';
import {
  createBusinessIdentifier,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
} from '../references/index.js';
import type { FhirReferenceMode } from '../references/index.js';
import { createInternalConcept, toFhirQuantity, FHIR_CODE_SYSTEMS } from '../terminology/index.js';
import type { FhirDosage, FhirMedicationRequest } from '../types/medication-request.js';
import { mapPatient } from './patient.js';

function days(value: number) {
  return { value, unit: 'day', system: FHIR_CODE_SYSTEMS.ucum, code: 'd' };
}

function mapDosage(source: ClinicalMedication): FhirDosage {
  const dose = source.dose;
  const frequency =
    dose.frequency === 'once-daily' ? 1 : dose.frequency === 'twice-daily' ? 2 : undefined;
  if (
    !Number.isFinite(dose.amount) ||
    dose.amount <= 0 ||
    !['mg', 'microgram', 'puff'].includes(dose.unit) ||
    !['oral', 'inhalation'].includes(dose.route) ||
    (frequency === undefined && dose.frequency !== 'as-needed') ||
    !Number.isInteger(dose.maxAdministrationsPerDay) ||
    dose.maxAdministrationsPerDay < 1 ||
    (frequency !== undefined && dose.maxAdministrationsPerDay < frequency) ||
    !Number.isFinite(dose.amount * dose.maxAdministrationsPerDay) ||
    typeof dose.formulation !== 'string' ||
    !dose.formulation.trim() ||
    typeof dose.administration !== 'string' ||
    !dose.administration.trim() ||
    (source.intendedDurationDays !== null &&
      (!Number.isInteger(source.intendedDurationDays) || source.intendedDurationDays < 1))
  ) {
    throw new RangeError('Invalid modeled medication dosage.');
  }
  const result: FhirDosage = {
    text: `${dose.amount} ${dose.unit}; ${dose.frequency}; ${dose.formulation}. ${dose.administration}`,
    route: { text: dose.route },
    asNeededBoolean: dose.frequency === 'as-needed',
    doseAndRate: [{ doseQuantity: toFhirQuantity(dose.amount, dose.unit) }],
    maxDosePerPeriod: {
      numerator: toFhirQuantity(dose.amount * dose.maxAdministrationsPerDay, dose.unit),
      denominator: days(1),
    },
  };
  if (frequency !== undefined || source.intendedDurationDays !== null) {
    result.timing = {
      repeat: {
        ...(frequency !== undefined ? { frequency, period: 1, periodUnit: 'd' as const } : {}),
        ...(source.intendedDurationDays !== null
          ? { boundsDuration: days(source.intendedDurationDays) }
          : {}),
      },
    };
  }
  return result;
}

/** Convert a synthetic medication order; no inference of actual administration. */
export function mapMedicationRequest(
  source: Medication | ClinicalMedication,
  patient: Patient,
  mode: FhirReferenceMode = 'relative',
): FhirMedicationRequest {
  mapPatient(patient);
  const authored = toEpochDay(source.authoredDate);
  const reference = toEpochDay(patient.referenceDate);
  const end = source.endDate === undefined ? undefined : toEpochDay(source.endDate);
  if (
    source.synthetic !== true ||
    source.patientId !== patient.id ||
    !/^MED-[0-9A-F]{12}$/.test(source.id) ||
    source.codeSystem !== 'healthkitos-medication' ||
    !MEDICATION_STATUSES.includes(source.status) ||
    typeof source.display !== 'string' ||
    !source.display.trim() ||
    authored < toEpochDay(patient.birthDate) ||
    authored > reference ||
    ['completed', 'stopped'].includes(source.status) !== (end !== undefined) ||
    (end !== undefined && (end < authored || end > reference)) ||
    (source.encounterId !== undefined && !/^ENC-[0-9A-F]{12}$/.test(source.encounterId)) ||
    (source.conditionId !== undefined && !/^CON-[0-9A-F]{12}$/.test(source.conditionId))
  ) {
    throw new RangeError('Invalid synthetic medication chronology or relationship.');
  }
  const result: FhirMedicationRequest = {
    ...createFhirIdentity('MedicationRequest', source.id),
    meta: createSyntheticMeta(),
    identifier: [createBusinessIdentifier(source.id)],
    status: source.status,
    intent: 'order',
    medicationCodeableConcept: createInternalConcept(
      source.codeSystem,
      source.code,
      source.display,
    ),
    subject: createFhirReference(createFhirIdentity('Patient', patient.id), mode),
    authoredOn: source.authoredDate,
  };
  if (source.encounterId !== undefined)
    result.encounter = createFhirReference(
      createFhirIdentity('Encounter', source.encounterId),
      mode,
    );
  if (source.conditionId !== undefined)
    result.reasonReference = [
      createFhirReference(createFhirIdentity('Condition', source.conditionId), mode),
    ];
  const notes: { text: string }[] = [];
  if (source.endDate !== undefined)
    notes.push({ text: `Modeled treatment end date: ${source.endDate}.` });
  if ('dose' in source) {
    if (
      !source.conditionId ||
      !source.encounterId ||
      typeof source.indication !== 'string' ||
      !source.indication.trim()
    )
      throw new RangeError('Missing clinical medication context.');
    result.dosageInstruction = [mapDosage(source)];
    result.reasonCode = [{ text: source.indication }];
    if (source.reviewDate !== null) {
      const review = toEpochDay(source.reviewDate);
      if (review <= authored || review > reference)
        throw new RangeError('Invalid modeled medication review date.');
      notes.push({ text: `Modeled treatment review date: ${source.reviewDate}.` });
    }
  }
  if (notes.length) result.note = notes;
  return result;
}
