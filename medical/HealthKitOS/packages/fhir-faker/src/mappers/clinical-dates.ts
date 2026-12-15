import { toEpochDay } from '@healthkitos/core';
import type { Patient } from '@healthkitos/medmock';
import { mapPatient } from './patient.js';

interface ClinicalDates {
  patientId: string;
  synthetic: true;
  onsetDate: string;
  recordedDate: string;
  resolvedDate?: string;
  clinicalStatus: string;
}

/** Validate the common dated clinical source contract, without consuming randomness. */
export function validateClinicalDates(source: ClinicalDates, patient: Patient): void {
  mapPatient(patient);
  const birth = toEpochDay(patient.birthDate);
  const reference = toEpochDay(patient.referenceDate);
  const onset = toEpochDay(source.onsetDate);
  const recorded = toEpochDay(source.recordedDate);
  const resolved = source.resolvedDate === undefined ? undefined : toEpochDay(source.resolvedDate);
  if (
    source.synthetic !== true ||
    source.patientId !== patient.id ||
    onset < birth ||
    recorded < onset ||
    recorded > reference ||
    (source.clinicalStatus === 'resolved') !== (resolved !== undefined) ||
    (resolved !== undefined && (resolved < recorded || resolved > reference))
  ) {
    throw new RangeError('Invalid synthetic clinical record chronology or patient relationship.');
  }
}

export function validateSeverity(value: unknown): void {
  if (value !== 'mild' && value !== 'moderate' && value !== 'severe') {
    throw new RangeError('Invalid modeled severity.');
  }
}

export function validateTextList(values: readonly string[]): void {
  if (
    !Array.isArray(values) ||
    !Array.from(values).every((value) => typeof value === 'string' && value.trim().length > 0)
  ) {
    throw new RangeError('Expected nonempty clinical text entries.');
  }
}
