import { describe, expect, it } from 'vitest';

import { daysBetween, isValidDate } from '@healthkitos/core';

import { MedMock, ENCOUNTER_TYPES, ENCOUNTER_STATUSES } from '../src/index.js';

import type { EncounterType, EncounterStatus } from '../src/index.js';

const REFERENCE_DATE = '2026-01-01';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    referenceDate: REFERENCE_DATE,
  });
}

describe('MedMock encounter generation', () => {
  it('generates a synthetic encounter', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);

    expect(encounter.id).toMatch(/^ENC-[0-9A-F]{12}$/);
    expect(encounter.patientId).toBe(patient.id);
    expect(encounter.synthetic).toBe(true);
    expect(isValidDate(encounter.startDate)).toBe(true);
  });

  it('supports all encounter types', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const type of ENCOUNTER_TYPES) {
      expect(mock.encounter(patient, { type }).type).toBe(type);
    }
  });

  it('supports all encounter statuses', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const status of ENCOUNTER_STATUSES) {
      expect(mock.encounter(patient, { status }).status).toBe(status);
    }
  });

  it('generates finished encounters by default', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);

    expect(encounter.status).toBe('finished');
    expect(encounter.endDate).toBeDefined();

    expect(encounter.startDate <= encounter.endDate!).toBe(true);
    expect(encounter.endDate! <= REFERENCE_DATE).toBe(true);
  });

  it('limits inpatient duration', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const encounter = mock.encounter(patient, {
        type: 'inpatient',
        status: 'finished',
      });

      const duration = daysBetween(encounter.startDate, encounter.endDate!);

      expect(duration).toBeGreaterThanOrEqual(0);
      expect(duration).toBeLessThanOrEqual(14);
    }
  });

  it('generates same-day outpatient and emergency encounters', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const type of ['outpatient', 'emergency'] as const) {
      const encounter = mock.encounter(patient, {
        type,
        status: 'finished',
      });

      expect(encounter.endDate).toBe(encounter.startDate);
    }
  });

  it('generates planned encounters in the future', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const encounter = mock.encounter(patient, {
        status: 'planned',
      });

      const offset = daysBetween(REFERENCE_DATE, encounter.startDate);

      expect(offset).toBeGreaterThanOrEqual(1);
      expect(offset).toBeLessThanOrEqual(30);
      expect(encounter).not.toHaveProperty('endDate');
    }
  });

  it('preserves chronological consistency and omits unfinished end dates', () => {
    const mock = createMock();
    const patient = mock.patient({
      minAge: 0,
      maxAge: 0,
    });

    for (const status of ['in-progress', 'cancelled'] as const) {
      for (let i = 0; i < 100; i++) {
        const encounter = mock.encounter(patient, {
          status,
        });

        expect(encounter.startDate >= patient.birthDate).toBe(true);
        expect(encounter.startDate <= REFERENCE_DATE).toBe(true);
        expect(encounter).not.toHaveProperty('endDate');
      }
    }
  });

  it('generates reproducible encounters and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const firstPatient = first.patient();
    const secondPatient = second.patient();

    const initial = first.encounter(firstPatient);

    expect(initial).toEqual(second.encounter(secondPatient));

    first.reset();

    expect(first.encounter(first.patient())).toEqual(initial);
  });

  it('rejects invalid inputs without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const patient = first.patient();
    const otherPatient = second.patient();

    expect(() =>
      first.encounter(patient, {
        type: 'invalid' as EncounterType,
      }),
    ).toThrow(RangeError);

    expect(() =>
      first.encounter(patient, {
        status: 'invalid' as EncounterStatus,
      }),
    ).toThrow(RangeError);

    expect(() =>
      first.encounter({
        ...patient,
        id: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      first.encounter({
        ...patient,
        birthDate: '2027-01-01',
      }),
    ).toThrow(RangeError);

    expect(first.encounter(patient)).toEqual(second.encounter(otherPatient));
  });
});
