import { describe, expect, it, vi } from 'vitest';
import { RandomGenerator } from '@healthkitos/core';

import { MedMock } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'en',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock bulk patient generation', () => {
  it('generates the requested number of patients', () => {
    const mock = createMock();

    expect(mock.patients(100)).toHaveLength(100);
  });

  it('returns an empty array without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(first.patients(0)).toEqual([]);
    expect(first.patient()).toEqual(second.patient());
  });

  it('generates unique identifiers within a batch', () => {
    const patients = createMock().patients(10_000);

    const identifiers = patients.map((patient) => patient.id);

    expect(new Set(identifiers).size).toBe(patients.length);
  });

  it('generates reproducible patient batches', () => {
    const first = createMock();
    const second = createMock();

    expect(first.patients(100)).toEqual(second.patients(100));
  });

  it('respects patient age options throughout a batch', () => {
    const patients = createMock().patients(1000, {
      minAge: 18,
      maxAge: 65,
    });

    for (const patient of patients) {
      expect(patient.age).toBeGreaterThanOrEqual(18);
      expect(patient.age).toBeLessThanOrEqual(65);
      expect(patient.synthetic).toBe(true);
    }
  });

  it('rejects invalid patient counts', () => {
    const mock = createMock();

    for (const count of [-1, 1.5, NaN, Infinity, 100_001]) {
      expect(() => mock.patients(count)).toThrow(RangeError);
    }
  });

  it('regenerates duplicate identifiers', () => {
    const spy = vi.spyOn(RandomGenerator.prototype, 'identifier');

    try {
      spy
        .mockReturnValueOnce('PAT-000000000001')
        .mockReturnValueOnce('PAT-000000000001')
        .mockReturnValueOnce('PAT-000000000002');

      const patients = createMock().patients(2);

      expect(patients.map((patient) => patient.id)).toEqual([
        'PAT-000000000001',
        'PAT-000000000002',
      ]);
    } finally {
      spy.mockRestore();
    }
  });

  it('stops retrying when identifiers cannot be unique', () => {
    const spy = vi
      .spyOn(RandomGenerator.prototype, 'identifier')
      .mockReturnValue('PAT-000000000001');

    try {
      expect(() => createMock().patients(2)).toThrow(
        'Unable to generate a unique patient identifier.',
      );
    } finally {
      spy.mockRestore();
    }
  });
});
