import { fromEpochDay, toEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import conditions from '../datasets/conditions.json' with { type: 'json' };

import { CONDITION_STATUSES } from '../models/condition.js';

import type { Condition, ConditionDefinition, ConditionOptions } from '../models/condition.js';

import type { Patient } from '../models/patient.js';

export function generateCondition(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: ConditionOptions = {},
): Condition {
  if (patient.synthetic !== true || !/^PAT-[0-9A-F]{12}$/.test(patient.id)) {
    throw new RangeError('Invalid synthetic patient reference.');
  }

  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (birthDay > referenceDay) {
    throw new RangeError('Patient birth date cannot follow the reference date.');
  }

  if (
    options.clinicalStatus !== undefined &&
    !CONDITION_STATUSES.includes(options.clinicalStatus)
  ) {
    throw new RangeError('Invalid condition status.');
  }

  let selected: ConditionDefinition | undefined;

  if (options.code !== undefined) {
    selected = conditions.find((condition) => condition.code === options.code);

    if (!selected) {
      throw new RangeError('Unknown condition code.');
    }
  }

  let earliestRecordedDay = Math.max(birthDay, referenceDay - 365);

  let latestRecordedDay = referenceDay;

  const encounter = options.encounter;

  if (encounter !== undefined) {
    if (
      encounter.synthetic !== true ||
      !/^ENC-[0-9A-F]{12}$/.test(encounter.id) ||
      encounter.patientId !== patient.id
    ) {
      throw new RangeError('Invalid encounter reference.');
    }

    if (encounter.status !== 'finished' && encounter.status !== 'in-progress') {
      throw new RangeError('Conditions require a finished or in-progress encounter.');
    }

    const startDay = toEpochDay(encounter.startDate);

    if (encounter.status === 'finished') {
      if (encounter.endDate === undefined) {
        throw new RangeError('Finished encounter requires an end date.');
      }

      latestRecordedDay = toEpochDay(encounter.endDate);
    } else {
      if (encounter.endDate !== undefined) {
        throw new RangeError('In-progress encounter cannot have an end date.');
      }

      latestRecordedDay = referenceDay;
    }

    if (startDay < birthDay || startDay > latestRecordedDay || latestRecordedDay > referenceDay) {
      throw new RangeError('Invalid encounter chronology.');
    }

    earliestRecordedDay = startDay;
  }

  const definition = selected ?? random.pick(conditions);

  const clinicalStatus = options.clinicalStatus ?? 'active';

  const id = random.identifier('CON');

  const recordedDay = random.integer(earliestRecordedDay, latestRecordedDay);

  const onsetDay = random.integer(Math.max(birthDay, recordedDay - 365), recordedDay);

  const condition: Condition = {
    id,
    patientId: patient.id,
    code: definition.code,
    codeSystem: 'healthkitos-condition',
    display: definition.display,
    clinicalStatus,
    onsetDate: fromEpochDay(onsetDay),
    recordedDate: fromEpochDay(recordedDay),
    synthetic: true,
  };

  if (encounter !== undefined) {
    condition.encounterId = encounter.id;
  }

  if (clinicalStatus === 'resolved') {
    condition.resolvedDate = fromEpochDay(random.integer(recordedDay, referenceDay));
  }

  return condition;
}
