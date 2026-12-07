import { describe, expect, it } from 'vitest';

import { MedMock, ADMINISTRATIVE_GENDERS } from '../src/index.js';

import type { AdministrativeGender } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'en',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock patient demographics', () => {
  it('exposes supported administrative genders', () => {
    expect(ADMINISTRATIVE_GENDERS).toEqual(['male', 'female', 'other', 'unknown']);
  });

  it('generates supported administrative genders', () => {
    const patients = createMock().patients(100);

    for (const patient of patients) {
      expect(ADMINISTRATIVE_GENDERS).toContain(patient.administrativeGender);
    }
  });

  it('supports explicit administrative gender overrides', () => {
    const mock = createMock();

    for (const gender of ADMINISTRATIVE_GENDERS) {
      const patient = mock.patient({
        administrativeGender: gender,
      });

      expect(patient.administrativeGender).toBe(gender);
    }
  });

  it('generates active records by default', () => {
    expect(createMock().patient().active).toBe(true);
  });

  it('supports inactive patient records', () => {
    const patients = createMock().patients(100, {
      active: false,
    });

    for (const patient of patients) {
      expect(patient.active).toBe(false);
    }
  });

  it('includes the reference date in generated records', () => {
    const patient = createMock().patient();

    expect(patient.referenceDate).toBe('2026-01-01');
  });

  it('rejects invalid administrative gender without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(() =>
      first.patient({
        administrativeGender: 'invalid' as AdministrativeGender,
      }),
    ).toThrow(RangeError);

    expect(first.patient()).toEqual(second.patient());
  });

  it('rejects invalid active values without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(() =>
      first.patient({
        active: 'false' as unknown as boolean,
      }),
    ).toThrow(TypeError);

    expect(first.patient()).toEqual(second.patient());
  });
});
