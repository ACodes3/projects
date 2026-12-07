import { fromEpochDay, toEpochDay } from '@healthkitos/core';

import type { RandomGenerator } from '@healthkitos/core';

import allergies from '../datasets/allergies.json' with { type: 'json' };

import {
  ALLERGY_TYPES,
  ALLERGY_CATEGORIES,
  ALLERGY_STATUSES,
  ALLERGY_CRITICALITIES,
} from '../models/allergy.js';

import type { Allergy, AllergyDefinition, AllergyOptions } from '../models/allergy.js';

import type { Patient } from '../models/patient.js';

function validateDefinition(definition: (typeof allergies)[number]): AllergyDefinition {
  const { type, category } = definition;

  if (type !== 'allergy' && type !== 'intolerance') {
    throw new RangeError('Invalid allergy catalog type.');
  }

  if (category !== 'food' && category !== 'medication' && category !== 'environment') {
    throw new RangeError('Invalid allergy catalog category.');
  }

  return {
    ...definition,
    type,
    category,
  };
}

const catalog = allergies.map(validateDefinition);

export function generateAllergy(
  random: RandomGenerator,
  referenceDate: string,
  patient: Patient,
  options: AllergyOptions = {},
): Allergy {
  if (patient.synthetic !== true || !/^PAT-[0-9A-F]{12}$/.test(patient.id)) {
    throw new RangeError('Invalid synthetic patient reference.');
  }

  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (birthDay > referenceDay) {
    throw new RangeError('Patient birth date cannot follow the reference date.');
  }

  if (options.type !== undefined && !ALLERGY_TYPES.includes(options.type)) {
    throw new RangeError('Invalid allergy type.');
  }

  if (options.category !== undefined && !ALLERGY_CATEGORIES.includes(options.category)) {
    throw new RangeError('Invalid allergy category.');
  }

  if (options.clinicalStatus !== undefined && !ALLERGY_STATUSES.includes(options.clinicalStatus)) {
    throw new RangeError('Invalid allergy status.');
  }

  if (options.criticality !== undefined && !ALLERGY_CRITICALITIES.includes(options.criticality)) {
    throw new RangeError('Invalid allergy criticality.');
  }

  const candidates = catalog.filter(
    (definition) =>
      (options.code === undefined || definition.code === options.code) &&
      (options.category === undefined || definition.category === options.category) &&
      (options.type === undefined || definition.type === options.type),
  );

  if (candidates.length === 0) {
    throw new RangeError('No allergy matches the supplied options.');
  }

  const definition = options.code === undefined ? random.pick(candidates) : candidates[0]!;

  const clinicalStatus = options.clinicalStatus ?? 'active';

  const criticality = options.criticality ?? 'unable-to-assess';

  const id = random.identifier('ALG');

  const recordedDay = random.integer(Math.max(birthDay, referenceDay - 365), referenceDay);

  const onsetDay = random.integer(birthDay, recordedDay);

  const allergy: Allergy = {
    id,
    patientId: patient.id,
    code: definition.code,
    codeSystem: 'healthkitos-allergy',
    display: definition.display,
    type: definition.type,
    category: definition.category,
    clinicalStatus,
    criticality,
    onsetDate: fromEpochDay(onsetDay),
    recordedDate: fromEpochDay(recordedDay),
    synthetic: true,
  };

  if (clinicalStatus === 'resolved') {
    allergy.resolvedDate = fromEpochDay(random.integer(recordedDay, referenceDay));
  }

  return allergy;
}
