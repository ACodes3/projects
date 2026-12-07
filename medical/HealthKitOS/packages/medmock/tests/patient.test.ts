import { describe, expect, it } from 'vitest';

import { ageInYears, isValidDate } from '@healthkitos/core';

import { MedMock } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'en',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock patient generation', () => {
  it('generates a synthetic patient', () => {
    const patient = createMock().patient();

    expect(patient.id).toMatch(/^PAT-[0-9A-F]{12}$/);
    expect(patient.givenName.length).toBeGreaterThan(0);
    expect(patient.familyName.length).toBeGreaterThan(0);
    expect(isValidDate(patient.birthDate)).toBe(true);
    expect(patient.synthetic).toBe(true);
  });

  it('generates reproducible patients', () => {
    const first = createMock();
    const second = createMock();

    for (let i = 0; i < 100; i++) {
      expect(first.patient()).toEqual(second.patient());
    }
  });

  it('generates different records for different seeds', () => {
    expect(createMock(42).patient()).not.toEqual(createMock(43).patient());
  });

  it('respects the default age range', () => {
    const mock = createMock();

    for (let i = 0; i < 100; i++) {
      const patient = mock.patient();

      expect(patient.age).toBeGreaterThanOrEqual(0);
      expect(patient.age).toBeLessThanOrEqual(100);
    }
  });

  it('respects custom age ranges', () => {
    const mock = createMock();

    for (let i = 0; i < 100; i++) {
      const patient = mock.patient({
        minAge: 18,
        maxAge: 65,
      });

      expect(patient.age).toBeGreaterThanOrEqual(18);
      expect(patient.age).toBeLessThanOrEqual(65);
    }
  });

  it('keeps birthdays and ages consistent', () => {
    const mock = createMock();

    for (let i = 0; i < 100; i++) {
      const patient = mock.patient();

      expect(patient.age).toBe(ageInYears(patient.birthDate, '2026-01-01'));
    }
  });

  it('restores patient generation after reset', () => {
    const mock = createMock();
    const first = mock.patient();

    mock.patient();
    mock.reset();

    expect(mock.patient()).toEqual(first);
  });

  it('rejects invalid age ranges', () => {
    const mock = createMock();

    expect(() => mock.patient({ minAge: -1 })).toThrow(RangeError);

    expect(() => mock.patient({ minAge: 65, maxAge: 18 })).toThrow(RangeError);
  });

  it('rejects invalid reference dates', () => {
    expect(
      () =>
        new MedMock({
          seed: 42,
          referenceDate: '2026-02-30',
        }),
    ).toThrow(RangeError);
  });
});
