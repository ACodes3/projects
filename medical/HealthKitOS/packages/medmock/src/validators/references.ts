import { toEpochDay } from '@healthkitos/core';

import type { Patient } from '../models/patient.js';
import type { Encounter } from '../models/encounter.js';

export interface PatientDateBounds {
  birthDay: number;
  referenceDay: number;
}

export interface EncounterDateBounds {
  earliestDay: number;
  latestDay: number;
}

export function validatePatientReference(
  patient: Patient,
  referenceDate: string,
): PatientDateBounds {
  if (
    patient === null ||
    typeof patient !== 'object' ||
    patient.synthetic !== true ||
    typeof patient.id !== 'string' ||
    !/^PAT-[0-9A-F]{12}$/.test(patient.id)
  ) {
    throw new RangeError('Invalid synthetic patient reference.');
  }

  if (typeof patient.birthDate !== 'string' || typeof referenceDate !== 'string') {
    throw new RangeError('Invalid patient or reference date.');
  }

  const birthDay = toEpochDay(patient.birthDate);
  const referenceDay = toEpochDay(referenceDate);

  if (birthDay > referenceDay) {
    throw new RangeError('Patient birth date cannot follow the reference date.');
  }

  return {
    birthDay,
    referenceDay,
  };
}

export function validateEncounterReference(
  encounter: Encounter,
  patient: Patient,
  bounds: PatientDateBounds,
): EncounterDateBounds {
  if (
    encounter === null ||
    typeof encounter !== 'object' ||
    encounter.synthetic !== true ||
    typeof encounter.id !== 'string' ||
    !/^ENC-[0-9A-F]{12}$/.test(encounter.id) ||
    encounter.patientId !== patient.id
  ) {
    throw new RangeError('Invalid encounter reference.');
  }

  if (encounter.status !== 'finished' && encounter.status !== 'in-progress') {
    throw new RangeError('Encounter must be finished or in-progress.');
  }

  if (typeof encounter.startDate !== 'string') {
    throw new RangeError('Invalid encounter start date.');
  }

  const earliestDay = toEpochDay(encounter.startDate);

  let latestDay = bounds.referenceDay;

  if (encounter.status === 'finished') {
    if (typeof encounter.endDate !== 'string') {
      throw new RangeError('Finished encounter requires an end date.');
    }

    latestDay = toEpochDay(encounter.endDate);
  } else if (encounter.endDate !== undefined) {
    throw new RangeError('In-progress encounter cannot have an end date.');
  }

  if (earliestDay < bounds.birthDay || earliestDay > latestDay || latestDay > bounds.referenceDay) {
    throw new RangeError('Invalid encounter chronology.');
  }

  return {
    earliestDay,
    latestDay,
  };
}
