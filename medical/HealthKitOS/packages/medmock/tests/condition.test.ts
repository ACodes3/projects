import { describe, expect, it } from 'vitest';

import { isValidDate } from '@healthkitos/core';

import { MedMock, CONDITION_STATUSES } from '../src/index.js';

import type { ConditionStatus } from '../src/index.js';

import catalog from '../src/datasets/conditions.json';

const REFERENCE_DATE = '2026-01-01';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    referenceDate: REFERENCE_DATE,
  });
}

describe('MedMock condition generation', () => {
  it('generates a synthetic medical condition', () => {
    const mock = createMock();
    const patient = mock.patient();
    const condition = mock.condition(patient);

    expect(condition.id).toMatch(/^CON-[0-9A-F]{12}$/);
    expect(condition.patientId).toBe(patient.id);
    expect(condition.synthetic).toBe(true);
    expect(condition.codeSystem).toBe('healthkitos-condition');
    expect(isValidDate(condition.onsetDate)).toBe(true);
    expect(isValidDate(condition.recordedDate)).toBe(true);
  });

  it('selects conditions from the shared catalog', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const condition = mock.condition(patient);

      expect(catalog).toContainEqual({
        code: condition.code,
        display: condition.display,
      });
    }
  });

  it('supports explicit condition codes', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      const condition = mock.condition(patient, {
        code: definition.code,
      });

      expect(condition.code).toBe(definition.code);
      expect(condition.display).toBe(definition.display);
    }
  });

  it('generates active conditions by default', () => {
    const mock = createMock();
    const condition = mock.condition(mock.patient());

    expect(condition.clinicalStatus).toBe('active');
    expect(condition).not.toHaveProperty('resolvedDate');
    expect(condition).not.toHaveProperty('encounterId');
  });

  it('supports all condition statuses', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const clinicalStatus of CONDITION_STATUSES) {
      const condition = mock.condition(patient, {
        clinicalStatus,
      });

      expect(condition.clinicalStatus).toBe(clinicalStatus);

      if (clinicalStatus === 'resolved') {
        expect(condition.resolvedDate).toBeDefined();
      } else {
        expect(condition).not.toHaveProperty('resolvedDate');
      }
    }
  });

  it('preserves chronological consistency', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const condition = mock.condition(patient, {
        clinicalStatus: 'resolved',
      });

      expect(condition.onsetDate >= patient.birthDate).toBe(true);
      expect(condition.recordedDate >= condition.onsetDate).toBe(true);
      expect(condition.resolvedDate! >= condition.recordedDate).toBe(true);
      expect(condition.resolvedDate! <= REFERENCE_DATE).toBe(true);
    }
  });

  it('supports conditions for newborn patients', () => {
    const mock = createMock();

    const patient = mock.patient({
      minAge: 0,
      maxAge: 0,
    });

    for (let i = 0; i < 100; i++) {
      const condition = mock.condition(patient);

      expect(condition.onsetDate >= patient.birthDate).toBe(true);
      expect(condition.recordedDate <= REFERENCE_DATE).toBe(true);
    }
  });

  it('links conditions to finished encounters', () => {
    const mock = createMock();
    const patient = mock.patient();

    const encounter = mock.encounter(patient, {
      type: 'inpatient',
      status: 'finished',
    });

    for (let i = 0; i < 100; i++) {
      const condition = mock.condition(patient, {
        encounter,
      });

      expect(condition.encounterId).toBe(encounter.id);
      expect(condition.patientId).toBe(patient.id);
      expect(condition.recordedDate >= encounter.startDate).toBe(true);
      expect(condition.recordedDate <= encounter.endDate!).toBe(true);
    }
  });

  it('links conditions to in-progress encounters', () => {
    const mock = createMock();
    const patient = mock.patient();

    const encounter = mock.encounter(patient, {
      status: 'in-progress',
    });

    const condition = mock.condition(patient, {
      encounter,
    });

    expect(condition.encounterId).toBe(encounter.id);
    expect(condition.recordedDate >= encounter.startDate).toBe(true);
    expect(condition.recordedDate <= REFERENCE_DATE).toBe(true);
  });

  it('rejects invalid codes and statuses without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const patient = first.patient();
    const otherPatient = second.patient();

    expect(() =>
      first.condition(patient, {
        code: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      first.condition(patient, {
        clinicalStatus: 'invalid' as ConditionStatus,
      }),
    ).toThrow(RangeError);

    expect(first.condition(patient)).toEqual(second.condition(otherPatient));
  });

  it('rejects invalid patient and encounter references', () => {
    const mock = createMock();
    const patient = mock.patient();
    const encounter = mock.encounter(patient);

    expect(() =>
      mock.condition({
        ...patient,
        id: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      mock.condition(patient, {
        encounter: {
          ...encounter,
          patientId: 'PAT-000000000000',
        },
      }),
    ).toThrow(RangeError);

    expect(() =>
      mock.condition(patient, {
        encounter: {
          ...encounter,
          startDate: '2027-01-01',
        },
      }),
    ).toThrow(RangeError);

    for (const status of ['planned', 'cancelled'] as const) {
      const invalidEncounter = mock.encounter(patient, {
        status,
      });

      expect(() =>
        mock.condition(patient, {
          encounter: invalidEncounter,
        }),
      ).toThrow(RangeError);
    }
  });

  it('generates reproducible conditions and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const firstPatient = first.patient();
    const secondPatient = second.patient();

    const initial = first.condition(firstPatient);

    expect(initial).toEqual(second.condition(secondPatient));

    first.reset();

    expect(first.condition(first.patient())).toEqual(initial);
  });
});
