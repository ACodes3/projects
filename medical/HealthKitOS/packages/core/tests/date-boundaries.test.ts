import { describe, expect, it } from 'vitest';

import {
  RandomGenerator,
  ageInYears,
  addDays,
  isValidDate,
  toEpochDay,
  fromEpochDay,
} from '../src/index.js';

describe('Calendar boundary cases', () => {
  it('supports the earliest calendar birth date', () => {
    const random = new RandomGenerator(42);

    expect(random.birthDate(0, 0, '0001-01-01')).toBe('0001-01-01');
  });

  it('supports the latest calendar birth date', () => {
    const random = new RandomGenerator(42);

    const birthday = random.birthDate(0, 0, '9999-12-31');

    expect(ageInYears(birthday, '9999-12-31')).toBe(0);
  });

  it('clamps birth dates to the supported calendar', () => {
    const random = new RandomGenerator(42);

    const birthday = random.birthDate(0, 100, '0001-12-31');

    expect(birthday.startsWith('0001-')).toBe(true);
    expect(isValidDate(birthday)).toBe(true);
  });

  it('rejects impossible age ranges', () => {
    const random = new RandomGenerator(42);

    expect(() => random.birthDate(1, 10, '0001-01-01')).toThrow(RangeError);
  });

  it('rejects dates before the supported calendar', () => {
    expect(() => addDays('0001-01-01', -1)).toThrow(RangeError);
  });

  it('rejects dates after the supported calendar', () => {
    expect(() => addDays('9999-12-31', 1)).toThrow(RangeError);
  });

  it('supports the minimum epoch day', () => {
    expect(toEpochDay('0001-01-01')).toBe(-719162);
    expect(fromEpochDay(-719162)).toBe('0001-01-01');
  });

  it('supports the maximum epoch day', () => {
    expect(toEpochDay('9999-12-31')).toBe(2932896);
    expect(fromEpochDay(2932896)).toBe('9999-12-31');
  });

  it('handles Gregorian century leap year rules', () => {
    expect(isValidDate('1900-02-29')).toBe(false);
    expect(isValidDate('2000-02-29')).toBe(true);
    expect(isValidDate('2100-02-29')).toBe(false);
    expect(isValidDate('2400-02-29')).toBe(true);
  });

  it('supports very large maximum age parameters', () => {
    const random = new RandomGenerator(42);

    const birthday = random.birthDate(0, Number.MAX_SAFE_INTEGER, '2026-01-01');

    expect(isValidDate(birthday)).toBe(true);
  });
  describe('Birth date leap-year boundaries', () => {
    it('supports leap-day reference dates', () => {
      const random = new RandomGenerator(42);
      const referenceDate = '2024-02-29';

      for (let i = 0; i < 1000; i++) {
        const birthday = random.birthDate(21, 21, referenceDate);

        expect(ageInYears(birthday, referenceDate)).toBe(21);
      }
    });

    it('supports February 28 in non-leap years', () => {
      const random = new RandomGenerator(42);
      const referenceDate = '2025-02-28';

      for (let i = 0; i < 1000; i++) {
        const birthday = random.birthDate(24, 24, referenceDate);

        expect(ageInYears(birthday, referenceDate)).toBe(24);
      }
    });

    it('supports March 1 after a non-leap February', () => {
      const random = new RandomGenerator(42);
      const referenceDate = '2025-03-01';

      for (let i = 0; i < 1000; i++) {
        const birthday = random.birthDate(25, 25, referenceDate);

        expect(ageInYears(birthday, referenceDate)).toBe(25);
      }
    });

    it('supports newborns on leap-day reference dates', () => {
      const random = new RandomGenerator(42);
      const referenceDate = '2024-02-29';

      for (let i = 0; i < 1000; i++) {
        const birthday = random.birthDate(0, 0, referenceDate);

        expect(ageInYears(birthday, referenceDate)).toBe(0);
      }
    });
  });
});
