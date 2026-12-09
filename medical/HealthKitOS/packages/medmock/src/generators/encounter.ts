import { toEpochDay, fromEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import { ENCOUNTER_TYPES, ENCOUNTER_STATUSES } from '../models/encounter.js';

import type { Encounter, EncounterOptions } from '../models/encounter.js';

import type { Patient } from '../models/patient.js';

import { validatePatientReference } from '../validators/references.js';

export function generateEncounter(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: EncounterOptions = {},
): Encounter {
  const { birthDay, referenceDay } = validatePatientReference(patient, referenceDate);

  if (options.type !== undefined && !ENCOUNTER_TYPES.includes(options.type)) {
    throw new RangeError('Invalid encounter type.');
  }

  if (options.status !== undefined && !ENCOUNTER_STATUSES.includes(options.status)) {
    throw new RangeError('Invalid encounter status.');
  }

  const status = options.status ?? 'finished';

  const maximumDay = toEpochDay('9999-12-31');

  if (status === 'planned' && referenceDay === maximumDay) {
    throw new RangeError('No future dates exist within the supported calendar.');
  }

  const type = options.type ?? random.pick(ENCOUNTER_TYPES);

  const id = random.identifier('ENC');

  let startDay: number;

  if (status === 'planned') {
    startDay = random.integer(referenceDay + 1, Math.min(referenceDay + 30, maximumDay));
  } else {
    startDay = random.integer(Math.max(birthDay, referenceDay - 365), referenceDay);
  }

  const encounter: Encounter = {
    id,
    patientId: patient.id,
    type,
    status,
    startDate: fromEpochDay(startDay),
    synthetic: true,
  };

  if (status === 'finished') {
    const availableDays = referenceDay - startDay;

    const duration =
      type === 'inpatient' && availableDays > 0
        ? random.integer(1, Math.min(14, availableDays))
        : 0;

    encounter.endDate = fromEpochDay(startDay + duration);
  }

  return encounter;
}
