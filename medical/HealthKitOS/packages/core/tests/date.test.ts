import { describe, expect, it } from 'vitest';

import {
  RandomGenerator,
  isValidDate,
  toEpochDay,
  fromEpochDay,
  addDays,
  daysBetween,
  ageInYears,
  subtractYears,
  toUtcTimestamp,
} from '../src/index.js';

describe('Calendar utilities', () => {
  it('accepts valid calendar dates', () => {
    expect(isValidDate('2026-01-01')).toBe(true);
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('0001-01-01')).toBe(true);
    expect(isValidDate('9999-12-31')).toBe(true);
  });

  it('rejects invalid calendar dates', () => {
    for (const value of [
      '',
      '2026-02-29',
      '2026-02-30',
      '2026-13-01',
      '2026-00-01',
      '2026-1-1',
      '0000-01-01',
      'invalid',
    ]) {
      expect(isValidDate(value)).toBe(false);
    }
  });

  it('converts the Unix epoch correctly', () => {
    expect(toEpochDay('1970-01-01')).toBe(0);
    expect(toEpochDay('1969-12-31')).toBe(-1);
    expect(fromEpochDay(0)).toBe('1970-01-01');
  });

  it('supports date conversion round trips', () => {
    for (const value of ['0001-01-01', '1900-01-01', '1970-01-01', '2024-02-29', '9999-12-31']) {
      expect(fromEpochDay(toEpochDay(value))).toBe(value);
    }
  });

  it('handles leap years when adding days', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('supports negative day offsets', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('calculates differences between dates', () => {
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetween('2024-03-01', '2024-02-28')).toBe(-2);
  });

  it('calculates completed years of age', () => {
    expect(ageInYears('1990-06-15', '2026-06-14')).toBe(35);
    expect(ageInYears('1990-06-15', '2026-06-15')).toBe(36);
  });

  it('handles February 29 birthdays consistently', () => {
    expect(ageInYears('2000-02-29', '2025-02-28')).toBe(24);
    expect(ageInYears('2000-02-29', '2025-03-01')).toBe(25);
  });

  it('clamps leap days when subtracting years', () => {
    expect(subtractYears('2024-02-29', 1)).toBe('2023-02-28');
  });

  it('rejects invalid calendar operations', () => {
    expect(() => toEpochDay('invalid')).toThrow(RangeError);
    expect(() => fromEpochDay(Infinity)).toThrow(RangeError);
    expect(() => addDays('2026-01-01', 1.5)).toThrow(RangeError);
    expect(() => addDays('9999-12-31', 1)).toThrow(RangeError);
    expect(() => subtractYears('0001-01-01', 1)).toThrow(RangeError);
    expect(() => ageInYears('2026-01-01', '2025-01-01')).toThrow(RangeError);
  });

  it('validates canonical UTC timestamps', () => {
    expect(toUtcTimestamp('1970-01-01T00:00:00.000Z')).toBe(0);

    expect(() => toUtcTimestamp('2026-02-30T00:00:00.000Z')).toThrow(RangeError);

    expect(() => toUtcTimestamp('2026-01-01T12:00:00+01:00')).toThrow(RangeError);
  });
});

describe('RandomGenerator dates', () => {
  it('generates dates within inclusive bounds', () => {
    const random = new RandomGenerator(42);
    const start = '2020-01-01';
    const end = '2025-12-31';

    for (let i = 0; i < 1000; i++) {
      const value = random.date(start, end);

      expect(isValidDate(value)).toBe(true);
      expect(toEpochDay(value)).toBeGreaterThanOrEqual(toEpochDay(start));
      expect(toEpochDay(value)).toBeLessThanOrEqual(toEpochDay(end));
    }
  });

  it('supports identical date bounds', () => {
    const random = new RandomGenerator(42);

    expect(random.date('2026-01-01', '2026-01-01')).toBe('2026-01-01');
  });

  it('generates reproducible date sequences', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(42);

    for (let i = 0; i < 100; i++) {
      expect(first.date('1900-01-01', '2026-01-01')).toBe(second.date('1900-01-01', '2026-01-01'));
    }
  });

  it('restores date generation after reset', () => {
    const random = new RandomGenerator(42);

    const first = random.date('2020-01-01', '2026-01-01');

    random.next();
    random.reset();

    expect(random.date('2020-01-01', '2026-01-01')).toBe(first);
  });

  it('generates valid timestamps within long ranges', () => {
    const random = new RandomGenerator(42);
    const start = '1900-01-01T00:00:00.000Z';
    const end = '2026-12-31T23:59:59.999Z';

    for (let i = 0; i < 100; i++) {
      const value = random.dateTime(start, end);

      expect(toUtcTimestamp(value)).toBeGreaterThanOrEqual(toUtcTimestamp(start));

      expect(toUtcTimestamp(value)).toBeLessThanOrEqual(toUtcTimestamp(end));
    }
  });

  it('generates reproducible timestamps', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(42);

    const start = '2020-01-01T00:00:00.000Z';
    const end = '2026-01-01T00:00:00.000Z';

    expect(first.dateTime(start, end)).toBe(second.dateTime(start, end));
  });

  it('supports identical timestamp bounds', () => {
    const random = new RandomGenerator(42);
    const timestamp = '2026-01-01T00:00:00.000Z';

    expect(random.dateTime(timestamp, timestamp)).toBe(timestamp);
  });

  it('generates birth dates within the requested age range', () => {
    const random = new RandomGenerator(42);
    const reference = '2026-01-01';

    for (let i = 0; i < 1000; i++) {
      const birthDate = random.birthDate(18, 65, reference);
      const age = ageInYears(birthDate, reference);

      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(65);
    }
  });

  it('supports age ranges around leap days', () => {
    const random = new RandomGenerator(42);

    for (let i = 0; i < 100; i++) {
      const value = random.birthDate(24, 24, '2025-02-28');

      expect(ageInYears(value, '2025-02-28')).toBe(24);
    }
  });

  it('supports zero-year-old patients', () => {
    const random = new RandomGenerator(42);

    const birthDate = random.birthDate(0, 0, '2026-01-01');

    expect(ageInYears(birthDate, '2026-01-01')).toBe(0);
  });

  it('rejects invalid date ranges', () => {
    const random = new RandomGenerator(42);

    expect(() => random.date('2026-01-01', '2020-01-01')).toThrow(RangeError);

    expect(() => random.date('invalid', '2026-01-01')).toThrow(RangeError);

    expect(() => random.dateTime('2026-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')).toThrow(
      RangeError,
    );
  });

  it('rejects invalid age ranges', () => {
    const random = new RandomGenerator(42);

    expect(() => random.birthDate(-1, 65, '2026-01-01')).toThrow(RangeError);

    expect(() => random.birthDate(65, 18, '2026-01-01')).toThrow(RangeError);

    expect(() => random.birthDate(1.5, 65, '2026-01-01')).toThrow(RangeError);
  });
});
