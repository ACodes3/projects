import { fromEpochDay, toEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import observations from '../datasets/observations.json' with { type: 'json' };

import { OBSERVATION_CATEGORIES, OBSERVATION_STATUSES } from '../models/observation.js';

import type {
  Observation,
  ObservationDefinition,
  ObservationOptions,
} from '../models/observation.js';

import type { Patient } from '../models/patient.js';

function validateDefinition(definition: (typeof observations)[number]): ObservationDefinition {
  const { category, min, max, precision } = definition;

  if (category !== 'vital-signs' && category !== 'laboratory') {
    throw new RangeError('Invalid observation catalog category.');
  }

  if (!Number.isInteger(precision) || precision < 0 || precision > 6) {
    throw new RangeError('Invalid observation precision.');
  }

  const scale = 10 ** precision;

  if (
    !Number.isSafeInteger(min * scale) ||
    !Number.isSafeInteger(max * scale) ||
    min > max ||
    (max - min) * scale >= 2 ** 32
  ) {
    throw new RangeError('Invalid observation catalog range.');
  }

  return {
    ...definition,
    category,
  };
}

const catalog = observations.map(validateDefinition);

export function generateObservation(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: ObservationOptions = {},
): Observation {
  if (patient.synthetic !== true || !/^PAT-[0-9A-F]{12}$/.test(patient.id)) {
    throw new RangeError('Invalid synthetic patient reference.');
  }

  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (birthDay > referenceDay) {
    throw new RangeError('Patient birth date cannot follow the reference date.');
  }

  if (options.category !== undefined && !OBSERVATION_CATEGORIES.includes(options.category)) {
    throw new RangeError('Invalid observation category.');
  }

  if (options.status !== undefined && !OBSERVATION_STATUSES.includes(options.status)) {
    throw new RangeError('Invalid observation status.');
  }

  if (options.value !== undefined) {
    if (options.code === undefined) {
      throw new RangeError('An explicit observation value requires a code.');
    }

    if (!Number.isFinite(options.value)) {
      throw new RangeError('Observation value must be finite.');
    }
  }

  let earliestDay = Math.max(birthDay, referenceDay - 365);

  let latestDay = referenceDay;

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
      throw new RangeError('Invalid observation encounter status.');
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

  const candidates = catalog.filter(
    (definition) =>
      (options.code === undefined || definition.code === options.code) &&
      (options.category === undefined || definition.category === options.category),
  );

  if (candidates.length === 0) {
    throw new RangeError('No observation matches the supplied options.');
  }

  const definition = options.code === undefined ? random.pick(candidates) : candidates[0]!;

  const scale = 10 ** definition.precision;

  const id = random.identifier('OBS');

  const effectiveDay = random.integer(earliestDay, latestDay);

  const value =
    options.value ?? random.integer(definition.min * scale, definition.max * scale) / scale;

  const observation: Observation = {
    id,
    patientId: patient.id,
    code: definition.code,
    codeSystem: 'healthkitos-observation',
    display: definition.display,
    category: definition.category,
    status: options.status ?? 'final',
    value,
    unit: definition.unit,
    effectiveDate: fromEpochDay(effectiveDay),
    synthetic: true,
  };

  if (encounter !== undefined) {
    observation.encounterId = encounter.id;
  }

  return observation;
}
