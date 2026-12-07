import { fromEpochDay, toEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import medications from '../datasets/medications.json' with { type: 'json' };

import { MEDICATION_STATUSES } from '../models/medication.js';

import type { Medication, MedicationDefinition, MedicationOptions } from '../models/medication.js';

import type { Patient } from '../models/patient.js';

const catalog: readonly MedicationDefinition[] = medications;

export function generateMedication(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: MedicationOptions = {},
): Medication {
  if (patient.synthetic !== true || !/^PAT-[0-9A-F]{12}$/.test(patient.id)) {
    throw new RangeError('Invalid synthetic patient reference.');
  }

  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (birthDay > referenceDay) {
    throw new RangeError('Patient birth date cannot follow the reference date.');
  }

  if (options.status !== undefined && !MEDICATION_STATUSES.includes(options.status)) {
    throw new RangeError('Invalid medication status.');
  }

  let earliestDay = Math.max(birthDay, referenceDay - 365);

  let latestDay = referenceDay;

  const encounter = options.encounter;
  const condition = options.condition;

  if (encounter !== undefined) {
    if (
      encounter.synthetic !== true ||
      !/^ENC-[0-9A-F]{12}$/.test(encounter.id) ||
      encounter.patientId !== patient.id
    ) {
      throw new RangeError('Invalid encounter reference.');
    }

    if (encounter.status !== 'finished' && encounter.status !== 'in-progress') {
      throw new RangeError('Invalid medication encounter status.');
    }

    earliestDay = toEpochDay(encounter.startDate);

    if (encounter.status === 'finished') {
      if (encounter.endDate === undefined) {
        throw new RangeError('Finished encounter requires an end date.');
      }

      latestDay = toEpochDay(encounter.endDate);
    } else if (encounter.endDate !== undefined) {
      throw new RangeError('In-progress encounter cannot have an end date.');
    }

    if (earliestDay < birthDay || earliestDay > latestDay || latestDay > referenceDay) {
      throw new RangeError('Invalid encounter chronology.');
    }
  }

  if (condition !== undefined) {
    if (
      condition.synthetic !== true ||
      !/^CON-[0-9A-F]{12}$/.test(condition.id) ||
      condition.patientId !== patient.id
    ) {
      throw new RangeError('Invalid condition reference.');
    }

    if (
      encounter !== undefined &&
      condition.encounterId !== undefined &&
      condition.encounterId !== encounter.id
    ) {
      throw new RangeError('Condition references a different encounter.');
    }

    const onsetDay = toEpochDay(condition.onsetDate);
    const recordedDay = toEpochDay(condition.recordedDate);

    if (onsetDay < birthDay || onsetDay > recordedDay || recordedDay > referenceDay) {
      throw new RangeError('Invalid condition chronology.');
    }

    earliestDay = Math.max(earliestDay, recordedDay);
  }

  if (earliestDay > latestDay) {
    throw new RangeError('No valid medication authored date exists.');
  }

  const excludedCodes = new Set<string>();

  for (const allergy of options.allergies ?? []) {
    if (
      allergy.synthetic !== true ||
      !/^ALG-[0-9A-F]{12}$/.test(allergy.id) ||
      allergy.patientId !== patient.id
    ) {
      throw new RangeError('Invalid allergy reference.');
    }

    if (allergy.clinicalStatus === 'active') {
      excludedCodes.add(allergy.code);
    }
  }

  const candidates = catalog.filter(
    (definition) =>
      (options.code === undefined || definition.code === options.code) &&
      !definition.excludedAllergyCodes.some((code) => excludedCodes.has(code)),
  );

  if (candidates.length === 0) {
    throw new RangeError('No medication matches the supplied options.');
  }

  const definition = options.code === undefined ? random.pick(candidates) : candidates[0]!;

  const status = options.status ?? 'active';

  const id = random.identifier('MED');

  const authoredDay = random.integer(earliestDay, latestDay);

  const medication: Medication = {
    id,
    patientId: patient.id,
    code: definition.code,
    codeSystem: 'healthkitos-medication',
    display: definition.display,
    status,
    authoredDate: fromEpochDay(authoredDay),
    synthetic: true,
  };

  if (encounter !== undefined) {
    medication.encounterId = encounter.id;
  }

  if (condition !== undefined) {
    medication.conditionId = condition.id;
  }

  if (status === 'completed' || status === 'stopped') {
    medication.endDate = fromEpochDay(random.integer(authoredDay, referenceDay));
  }

  return medication;
}
