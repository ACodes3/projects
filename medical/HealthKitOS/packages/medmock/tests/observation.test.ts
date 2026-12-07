import { describe, expect, it } from 'vitest';

import { isValidDate } from '@healthkitos/core';

import { MedMock, OBSERVATION_CATEGORIES, OBSERVATION_STATUSES } from '../src/index.js';

import type { ObservationOptions } from '../src/index.js';

import catalog from '../src/datasets/observations.json';

const REFERENCE_DATE = '2026-01-01';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    referenceDate: REFERENCE_DATE,
  });
}

describe('MedMock observation generation', () => {
  it('generates a synthetic observation', () => {
    const mock = createMock();
    const patient = mock.patient();
    const observation = mock.observation(patient);

    expect(observation.id).toMatch(/^OBS-[0-9A-F]{12}$/);
    expect(observation.patientId).toBe(patient.id);
    expect(observation.synthetic).toBe(true);
    expect(observation.codeSystem).toBe('healthkitos-observation');
    expect(isValidDate(observation.effectiveDate)).toBe(true);
    expect(Number.isFinite(observation.value)).toBe(true);
  });

  it('selects observations from the shared catalog', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const observation = mock.observation(patient);

      expect(catalog).toContainEqual(
        expect.objectContaining({
          code: observation.code,
          display: observation.display,
          category: observation.category,
          unit: observation.unit,
        }),
      );
    }
  });

  it('supports explicit observation codes', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      const observation = mock.observation(patient, {
        code: definition.code,
      });

      expect(observation.code).toBe(definition.code);
      expect(observation.display).toBe(definition.display);
      expect(observation.unit).toBe(definition.unit);
    }
  });

  it('supports observation category filters', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const category of OBSERVATION_CATEGORIES) {
      for (let i = 0; i < 50; i++) {
        const observation = mock.observation(patient, {
          category,
        });

        expect(observation.category).toBe(category);
      }
    }
  });

  it('generates final observations by default', () => {
    const mock = createMock();

    expect(mock.observation(mock.patient()).status).toBe('final');
  });

  it('supports all observation statuses', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const status of OBSERVATION_STATUSES) {
      expect(mock.observation(patient, { status }).status).toBe(status);
    }
  });

  it('generates values within catalog ranges', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      for (let i = 0; i < 100; i++) {
        const observation = mock.observation(patient, {
          code: definition.code,
        });

        expect(observation.value).toBeGreaterThanOrEqual(definition.min);

        expect(observation.value).toBeLessThanOrEqual(definition.max);
      }
    }
  });

  it('respects catalog decimal precision', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      const scale = 10 ** definition.precision;

      for (let i = 0; i < 100; i++) {
        const observation = mock.observation(patient, {
          code: definition.code,
        });

        const scaled = observation.value * scale;

        expect(scaled).toBeCloseTo(Math.round(scaled), 8);
      }
    }
  });

  it('supports explicit measurement overrides', () => {
    const mock = createMock();
    const patient = mock.patient();

    const observation = mock.observation(patient, {
      code: 'HK-OBS-001',
      value: 85,
    });

    expect(observation.value).toBe(85);

    const zero = mock.observation(patient, {
      code: 'HK-OBS-001',
      value: 0,
    });

    expect(zero.value).toBe(0);
  });

  it('preserves chronological consistency', () => {
    const mock = createMock();
    const patient = mock.patient({
      minAge: 0,
      maxAge: 0,
    });

    for (let i = 0; i < 100; i++) {
      const observation = mock.observation(patient);

      expect(observation.effectiveDate >= patient.birthDate).toBe(true);

      expect(observation.effectiveDate <= REFERENCE_DATE).toBe(true);
    }
  });

  it('links observations to finished and in-progress encounters', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const status of ['finished', 'in-progress'] as const) {
      const encounter = mock.encounter(patient, {
        type: 'inpatient',
        status,
      });

      for (let i = 0; i < 100; i++) {
        const observation = mock.observation(patient, {
          encounter,
        });

        expect(observation.encounterId).toBe(encounter.id);
        expect(observation.patientId).toBe(patient.id);

        expect(observation.effectiveDate >= encounter.startDate).toBe(true);

        expect(observation.effectiveDate <= (encounter.endDate ?? REFERENCE_DATE)).toBe(true);
      }
    }
  });

  it('rejects invalid options without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const patient = first.patient();
    const otherPatient = second.patient();

    const invalidOptions: ObservationOptions[] = [
      { code: 'invalid' },
      { code: 'HK-OBS-001', category: 'laboratory' },
      { value: 85 },
      { code: 'HK-OBS-001', value: NaN },
      { code: 'HK-OBS-001', value: Infinity },
      { code: 'HK-OBS-001', value: -Infinity },
      { category: 'invalid' } as unknown as ObservationOptions,
      { status: 'invalid' } as unknown as ObservationOptions,
    ];

    for (const options of invalidOptions) {
      expect(() => first.observation(patient, options)).toThrow(RangeError);
    }

    expect(first.observation(patient)).toEqual(second.observation(otherPatient));
  });

  it('rejects invalid patient and encounter references', () => {
    const mock = createMock();
    const patient = mock.patient();
    const otherPatient = mock.patient();

    const otherEncounter = mock.encounter(otherPatient);

    expect(() =>
      mock.observation({
        ...patient,
        id: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      mock.observation(patient, {
        encounter: otherEncounter,
      }),
    ).toThrow(RangeError);

    for (const status of ['planned', 'cancelled'] as const) {
      const encounter = mock.encounter(patient, {
        status,
      });

      expect(() => mock.observation(patient, { encounter })).toThrow(RangeError);
    }
  });

  it('generates reproducible observations and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const initial = first.observation(first.patient());

    expect(initial).toEqual(second.observation(second.patient()));

    first.reset();

    expect(first.observation(first.patient())).toEqual(initial);
  });
});
