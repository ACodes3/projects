import { fromEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import conditions from '../datasets/conditions.json' with { type: 'json' };

import { validatePatientReference, validateEncounterReference } from '../validators/references.js';

import { CONDITION_STATUSES } from '../models/condition.js';

import type { Condition, ConditionDefinition, ConditionOptions } from '../models/condition.js';

import type { Patient } from '../models/patient.js';

export function generateCondition(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: ConditionOptions = {},
): Condition {
  const bounds = validatePatientReference(patient, referenceDate);

  const { birthDay, referenceDay } = bounds;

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
    const encounterBounds = validateEncounterReference(encounter, patient, bounds);

    earliestRecordedDay = encounterBounds.earliestDay;
    latestRecordedDay = encounterBounds.latestDay;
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
