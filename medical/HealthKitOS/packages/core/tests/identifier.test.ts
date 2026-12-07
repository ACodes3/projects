import { describe, expect, it } from 'vitest';
import { RandomGenerator } from '../src/index.js';

describe('RandomGenerator UUID', () => {
  it('generates the expected UUID format', () => {
    const random = new RandomGenerator(42);

    expect(random.uuid()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('matches the reference UUID', () => {
    const random = new RandomGenerator(42);

    expect(random.uuid()).toBe('99e1ef7c-72c3-4b8a-9a3b-32c0ab73b0ad');
  });

  it('generates reproducible UUID sequences', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(42);

    for (let i = 0; i < 100; i++) {
      expect(first.uuid()).toBe(second.uuid());
    }
  });

  it('restores UUID generation after reset', () => {
    const random = new RandomGenerator(42);

    const first = random.uuid();

    random.uuid();
    random.reset();

    expect(random.uuid()).toBe(first);
  });

  it('produces distinct UUIDs in a reference sample', () => {
    const random = new RandomGenerator(42);

    const values = Array.from({ length: 1000 }, () => random.uuid());

    expect(new Set(values).size).toBe(values.length);
  });
});

describe('RandomGenerator identifier', () => {
  it('generates a prefixed identifier', () => {
    const random = new RandomGenerator(42);

    expect(random.identifier('PAT')).toMatch(/^PAT-[0-9A-F]{12}$/);
  });

  it('matches the reference identifier', () => {
    const random = new RandomGenerator(42);

    expect(random.identifier('PAT')).toBe('PAT-CA0DA341E193');
  });

  it('normalizes prefixes to uppercase', () => {
    const random = new RandomGenerator(42);

    expect(random.identifier('pat')).toMatch(/^PAT-/);
  });

  it('supports custom identifier lengths', () => {
    const random = new RandomGenerator(42);

    expect(random.identifier('ENC', 16)).toMatch(/^ENC-[0-9A-F]{16}$/);
  });

  it('supports minimum and maximum lengths', () => {
    const random = new RandomGenerator(42);

    expect(random.identifier('PAT', 1)).toMatch(/^PAT-[0-9A-F]{1}$/);

    expect(random.identifier('PAT', 64)).toMatch(/^PAT-[0-9A-F]{64}$/);
  });

  it('generates reproducible identifiers', () => {
    const first = new RandomGenerator(42);
    const second = new RandomGenerator(42);

    for (let i = 0; i < 100; i++) {
      expect(first.identifier('PAT')).toBe(second.identifier('PAT'));
    }
  });

  it('restores identifier generation after reset', () => {
    const random = new RandomGenerator(42);

    const first = random.identifier('PAT');

    random.identifier('PAT');
    random.reset();

    expect(random.identifier('PAT')).toBe(first);
  });

  it('rejects invalid prefixes', () => {
    const random = new RandomGenerator(42);

    for (const prefix of ['', 'PAT-', '123', 'PAT 1', 'A'.repeat(17)]) {
      expect(() => random.identifier(prefix)).toThrow(RangeError);
    }
  });

  it('rejects invalid lengths', () => {
    const random = new RandomGenerator(42);

    for (const length of [0, -1, 65, 1.5, NaN, Infinity]) {
      expect(() => random.identifier('PAT', length)).toThrow(RangeError);
    }
  });
});
