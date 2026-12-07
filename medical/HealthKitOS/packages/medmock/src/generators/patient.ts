import { ageInYears } from '@healthkitos/core';
import type { RandomGenerator } from '@healthkitos/core';

import { generateAddress } from './address.js';
import { generateContact } from './contact.js';

import type { LocaleDataset } from '../locales/types.js';

import { ADMINISTRATIVE_GENDERS } from '../models/patient.js';

import type { Patient, PatientOptions } from '../models/patient.js';

export function generatePatient(
  random: RandomGenerator,
  referenceDate: string,
  dataset: LocaleDataset,
  options: PatientOptions = {},
): Patient {
  const minAge = options.minAge ?? 0;
  const maxAge = options.maxAge ?? 100;

  if (
    options.administrativeGender !== undefined &&
    !ADMINISTRATIVE_GENDERS.includes(options.administrativeGender)
  ) {
    throw new RangeError('Invalid administrative gender.');
  }

  if (options.active !== undefined && typeof options.active !== 'boolean') {
    throw new TypeError('Active must be a boolean.');
  }

  if (options.includeAddress !== undefined && typeof options.includeAddress !== 'boolean') {
    throw new TypeError('includeAddress must be a boolean.');
  }

  if (options.includeContact !== undefined && typeof options.includeContact !== 'boolean') {
    throw new TypeError('includeContact must be a boolean.');
  }

  const birthDate = random.birthDate(minAge, maxAge, referenceDate);

  const id = random.identifier('PAT');
  const givenName = random.pick(dataset.givenNames);
  const familyName = random.pick(dataset.familyNames);

  const administrativeGender = options.administrativeGender ?? random.pick(ADMINISTRATIVE_GENDERS);

  const patient: Patient = {
    id,
    givenName,
    familyName,
    birthDate,
    age: ageInYears(birthDate, referenceDate),
    administrativeGender,
    referenceDate,
    active: options.active ?? true,
    synthetic: true,
  };

  if (options.includeAddress === true) {
    patient.address = generateAddress(random, dataset.address);
  }

  if (options.includeContact === true) {
    patient.contact = generateContact(random);
  }

  return patient;
}
