import { describe, expect, it } from 'vitest';
import { toEpochDay } from '@healthkitos/core';
import { MedMock } from '../src/index.js';
import type { Patient, Encounter } from '../src/index.js';
import {
  validatePatientReference,
  validateEncounterReference,
} from '../src/validators/references.js';

const referenceDate = '2026-01-01';
const createMock = () => new MedMock({ seed: 42, referenceDate });

describe('Shared reference validation', () => {
  it('returns patient date bounds', () => {
    const patient = createMock().patient();
    expect(validatePatientReference(patient, referenceDate)).toEqual({
      birthDay: toEpochDay(patient.birthDate),
      referenceDay: toEpochDay(referenceDate),
    });
  });

  it('rejects malformed patients', () => {
    for (const value of [null, undefined, {}, 42, 'patient']) {
      expect(() => validatePatientReference(value as unknown as Patient, referenceDate)).toThrow(
        RangeError,
      );
    }
  });

  it('rejects invalid patient identifiers', () => {
    const patient = createMock().patient();
    for (const id of ['', 'PAT-123', 'PAT-aaaaaaaaaaaa']) {
      expect(() => validatePatientReference({ ...patient, id }, referenceDate)).toThrow(RangeError);
    }
  });

  it('rejects non-synthetic patients', () => {
    const patient = { ...createMock().patient(), synthetic: false } as unknown as Patient;
    expect(() => validatePatientReference(patient, referenceDate)).toThrow(RangeError);
  });

  it('rejects invalid birth dates', () => {
    const patient = createMock().patient();
    for (const birthDate of ['2025-02-29', '2025-13-01', 'invalid']) {
      expect(() => validatePatientReference({ ...patient, birthDate }, referenceDate)).toThrow(
        RangeError,
      );
    }
  });

  it('rejects future birth dates', () => {
    const patient = { ...createMock().patient(), birthDate: '2027-01-01' };
    expect(() => validatePatientReference(patient, referenceDate)).toThrow(RangeError);
  });

  it('returns finished encounter bounds', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);
    const bounds = validatePatientReference(patient, referenceDate);
    expect(validateEncounterReference(encounter, patient, bounds)).toEqual({
      earliestDay: toEpochDay(encounter.startDate),
      latestDay: toEpochDay(encounter.endDate!),
    });
  });

  it('uses the reference date for ongoing encounters', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient, { status: 'in-progress' });
    const bounds = validatePatientReference(patient, referenceDate);
    expect(validateEncounterReference(encounter, patient, bounds).latestDay).toBe(
      bounds.referenceDay,
    );
  });

  it('rejects encounters belonging to another patient', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(mock.patient());
    const bounds = validatePatientReference(patient, referenceDate);
    expect(() => validateEncounterReference(encounter, patient, bounds)).toThrow(RangeError);
  });

  it('rejects planned and cancelled encounter references', () => {
    const mock = createMock();
    const patient = mock.patient();
    const bounds = validatePatientReference(patient, referenceDate);
    for (const status of ['planned', 'cancelled'] as const) {
      const encounter = mock.encounter(patient, { status });
      expect(() => validateEncounterReference(encounter, patient, bounds)).toThrow(RangeError);
    }
  });

  it('rejects invalid encounter chronology', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);
    const bounds = validatePatientReference(patient, referenceDate);
    for (const invalid of [
      { ...encounter, startDate: '0001-01-01' },
      { ...encounter, endDate: '9999-12-31' },
      { ...encounter, startDate: referenceDate, endDate: '2025-12-31' },
    ]) {
      expect(() => validateEncounterReference(invalid, patient, bounds)).toThrow(RangeError);
    }
  });

  it('rejects malformed encounters', () => {
    const patient = createMock().patient();
    const bounds = validatePatientReference(patient, referenceDate);
    for (const value of [null, undefined, {}, 'encounter']) {
      expect(() =>
        validateEncounterReference(value as unknown as Encounter, patient, bounds),
      ).toThrow(RangeError);
    }
  });

  it('enforces status-dependent end dates', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);
    const bounds = validatePatientReference(patient, referenceDate);
    const withoutEnd = { ...encounter };
    delete withoutEnd.endDate;
    expect(() => validateEncounterReference(withoutEnd, patient, bounds)).toThrow(RangeError);
    const ongoing = { ...encounter, status: 'in-progress' as const };
    expect(() => validateEncounterReference(ongoing, patient, bounds)).toThrow(RangeError);
  });

  it('rejects malformed patients before drawing randomness in all medical generators', () => {
    const mock = createMock();
    const control = createMock();
    const patient = null as unknown as Patient;
    expect(() => mock.encounter(patient)).toThrow(RangeError);
    expect(() => mock.condition(patient)).toThrow(RangeError);
    expect(() => mock.allergy(patient)).toThrow(RangeError);
    expect(() => mock.medication(patient)).toThrow(RangeError);
    expect(() => mock.observation(patient)).toThrow(RangeError);
    expect(mock.patient()).toEqual(control.patient());
  });

  it('rejects malformed encounter references before drawing randomness', () => {
    const mock = createMock();
    const control = createMock();
    const patient = mock.patient();
    const controlPatient = control.patient();
    const encounter = null as unknown as Encounter;
    expect(() => mock.condition(patient, { encounter })).toThrow(RangeError);
    expect(() => mock.medication(patient, { encounter })).toThrow(RangeError);
    expect(() => mock.observation(patient, { encounter })).toThrow(RangeError);
    expect(mock.encounter(patient)).toEqual(control.encounter(controlPatient));
  });
});
