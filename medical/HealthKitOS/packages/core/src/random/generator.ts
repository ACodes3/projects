import {
  addDays,
  fromEpochDay,
  subtractYears,
  toEpochDay,
  toUtcTimestamp,
} from '../date/calendar.js';

const UINT32_RANGE = 0x100000000;
const UINT32_MAX = UINT32_RANGE - 1;

export class RandomGenerator {
  private state: number;
  private readonly initialSeed: number;

  constructor(seed: number) {
    if (!Number.isInteger(seed) || seed < 0 || seed > UINT32_MAX) {
      throw new RangeError('Seed must be an unsigned 32-bit integer.');
    }

    this.initialSeed = seed;
    this.state = seed;
  }

  nextUint32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;

    let value = this.state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return (value ^ (value >>> 14)) >>> 0;
  }

  next(): number {
    return this.nextUint32() / UINT32_RANGE;
  }

  integer(min: number, max: number): number {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
      throw new RangeError('Invalid integer range.');
    }

    const range = max - min + 1;

    if (range > UINT32_RANGE) {
      throw new RangeError('Integer range is too large.');
    }

    const limit = UINT32_RANGE - (UINT32_RANGE % range);

    let value: number;

    do {
      value = this.nextUint32();
    } while (value >= limit);

    return min + (value % range);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array.');
    }

    return items[this.integer(0, items.length - 1)] as T;
  }

  boolean(probability = 0.5): boolean {
    if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
      throw new RangeError('Probability must be between 0 and 1.');
    }

    return this.next() < probability;
  }

  uuid(): string {
    const hex = Array.from({ length: 4 }, () =>
      this.nextUint32().toString(16).padStart(8, '0'),
    ).join('');

    const variant = ((Number.parseInt(hex.charAt(16), 16) & 0x3) | 0x8).toString(16);

    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      `4${hex.slice(13, 16)}`,
      `${variant}${hex.slice(17, 20)}`,
      hex.slice(20, 32),
    ].join('-');
  }

  identifier(prefix: string, length = 12): string {
    if (!/^[A-Za-z]{1,16}$/.test(prefix)) {
      throw new RangeError('Prefix must contain between 1 and 16 ASCII letters.');
    }

    if (!Number.isInteger(length) || length < 1 || length > 64) {
      throw new RangeError('Identifier length must be between 1 and 64.');
    }

    let suffix = '';

    for (let i = 0; i < length; i++) {
      suffix += this.integer(0, 15).toString(16).toUpperCase();
    }

    return `${prefix.toUpperCase()}-${suffix}`;
  }

  date(start: string, end: string): string {
    const min = toEpochDay(start);
    const max = toEpochDay(end);

    if (min > max) {
      throw new RangeError('Start date cannot be after end date.');
    }

    return fromEpochDay(this.integer(min, max));
  }

  dateTime(start: string, end: string): string {
    const min = toUtcTimestamp(start);
    const max = toUtcTimestamp(end);

    if (min > max) {
      throw new RangeError('Start timestamp cannot be after end timestamp.');
    }

    const range = max - min + 1;
    const randomRange = 0x20000000000000;

    const limit = randomRange - (randomRange % range);

    let value: number;

    do {
      const high = this.nextUint32() & 0x1fffff;
      const low = this.nextUint32();

      value = high * 0x100000000 + low;
    } while (value >= limit);

    return new Date(min + (value % range)).toISOString();
  }

  birthDate(minAge: number, maxAge: number, referenceDate: string): string {
    if (
      !Number.isSafeInteger(minAge) ||
      !Number.isSafeInteger(maxAge) ||
      minAge < 0 ||
      maxAge < minAge
    ) {
      throw new RangeError('Invalid age range.');
    }

    toEpochDay(referenceDate);

    const referenceYear = Number(referenceDate.slice(0, 4));
    const maximumPossibleAge = referenceYear - 1;

    if (minAge > maximumPossibleAge) {
      throw new RangeError('Requested age range is outside the supported calendar.');
    }

    const earliest =
      maxAge >= maximumPossibleAge
        ? '0001-01-01'
        : addDays(subtractYears(referenceDate, maxAge + 1), 1);

    const latest = subtractYears(referenceDate, minAge);

    return this.date(earliest, latest);
  }

  reset(): void {
    this.state = this.initialSeed;
  }
}
