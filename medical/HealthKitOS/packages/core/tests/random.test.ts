import { describe, expect, it } from 'vitest';
import { RandomGenerator } from '../src/index.js';

describe('RandomGenerator', () => {
  it('produces identical sequences for identical seeds', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(42);

    for (let i = 0; i < 100; i++) {
      expect(first.next()).toBe(second.next());
    }
  });

  it('produces different sequences for different seeds', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(43);

    expect(first.next()).not.toBe(second.next());
  });

  it('matches the reference test vector', () => {
    const random = new RandomGenerator(42);

    const expected = [2581720956, 1925393290, 3661312704, 2876485805, 750819978];

    const actual = expected.map(() => random.nextUint32());

    expect(actual).toEqual(expected);
  });

  it('generates decimals within the expected range', () => {
    const random = new RandomGenerator(42);

    for (let i = 0; i < 1000; i++) {
      const value = random.next();

      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('generates integers within inclusive bounds', () => {
    const random = new RandomGenerator(42);

    for (let i = 0; i < 1000; i++) {
      const value = random.integer(18, 100);

      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(18);
      expect(value).toBeLessThanOrEqual(100);
    }
  });

  it('supports identical integer bounds', () => {
    const random = new RandomGenerator(42);

    expect(random.integer(10, 10)).toBe(10);
  });

  it('selects an item from an array', () => {
    const random = new RandomGenerator(42);
    const items = ['A', 'B', 'C'];

    expect(items).toContain(random.pick(items));
  });

  it('supports boolean probability boundaries', () => {
    const random = new RandomGenerator(42);

    expect(random.boolean(0)).toBe(false);
    expect(random.boolean(1)).toBe(true);
  });

  it('restores its original sequence after reset', () => {
    const random = new RandomGenerator(42);

    const first = random.next();

    random.next();
    random.next();
    random.reset();

    expect(random.next()).toBe(first);
  });

  it('rejects invalid seeds', () => {
    expect(() => new RandomGenerator(-1)).toThrow(RangeError);
    expect(() => new RandomGenerator(1.5)).toThrow(RangeError);
    expect(() => new RandomGenerator(NaN)).toThrow(RangeError);
    expect(() => new RandomGenerator(4294967296)).toThrow(RangeError);
  });

  it('rejects invalid integer ranges', () => {
    const random = new RandomGenerator(42);

    expect(() => random.integer(10, 1)).toThrow(RangeError);
    expect(() => random.integer(1.5, 10)).toThrow(RangeError);
    expect(() => random.integer(0, 4294967296)).toThrow(RangeError);
  });

  it('rejects empty arrays', () => {
    const random = new RandomGenerator(42);

    expect(() => random.pick([])).toThrow(RangeError);
  });

  it('rejects invalid probabilities', () => {
    const random = new RandomGenerator(42);

    expect(() => random.boolean(-0.1)).toThrow(RangeError);
    expect(() => random.boolean(1.1)).toThrow(RangeError);
    expect(() => random.boolean(NaN)).toThrow(RangeError);
  });
});
