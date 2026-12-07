import { describe, expect, it } from 'vitest';

import { isValidDate } from '@healthkitos/core';

import { MedMock, MEDICATION_STATUSES } from '../src/index.js';

import type { MedicationStatus } from '../src/index.js';

import catalog from '../src/datasets/medications.json';

const REFERENCE_DATE = '2026-01-01';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    referenceDate: REFERENCE_DATE,
  });
}

describe('MedMock medication generation', () => {
  it('generates a synthetic medication record', () => {
    const mock = createMock();
    const patient = mock.patient();
    const medication = mock.medication(patient);

    expect(medication.id).toMatch(/^MED-[0-9A-F]{12}$/);
    expect(medication.patientId).toBe(patient.id);
    expect(medication.synthetic).toBe(true);
    expect(medication.codeSystem).toBe('healthkitos-medication');
    expect(isValidDate(medication.authoredDate)).toBe(true);
  });

  it('selects medications from the shared catalog', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const medication = mock.medication(patient);

      expect(catalog).toContainEqual(
        expect.objectContaining({
          code: medication.code,
          display: medication.display,
        }),
      );
    }
  });

  it('supports explicit medication codes', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      const medication = mock.medication(patient, {
        code: definition.code,
      });

      expect(medication.code).toBe(definition.code);
      expect(medication.display).toBe(definition.display);
    }
  });

  it('generates active medications by default', () => {
    const mock = createMock();
    const medication = mock.medication(mock.patient());

    expect(medication.status).toBe('active');
    expect(medication).not.toHaveProperty('endDate');
    expect(medication).not.toHaveProperty('encounterId');
    expect(medication).not.toHaveProperty('conditionId');
  });

  it('supports all medication statuses', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const status of MEDICATION_STATUSES) {
      const medication = mock.medication(patient, {
        status,
      });

      expect(medication.status).toBe(status);

      if (status === 'completed' || status === 'stopped') {
        expect(medication.endDate).toBeDefined();
      } else {
        expect(medication).not.toHaveProperty('endDate');
      }
    }
  });

  it('preserves chronological consistency', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const medication = mock.medication(patient, {
        status: 'completed',
      });

      expect(medication.authoredDate >= patient.birthDate).toBe(true);

      expect(medication.endDate! >= medication.authoredDate).toBe(true);

      expect(medication.endDate! <= REFERENCE_DATE).toBe(true);
    }
  });

  it('links medications to encounters and conditions', () => {
    const mock = createMock();
    const patient = mock.patient();

    const encounter = mock.encounter(patient, {
      type: 'inpatient',
      status: 'finished',
    });

    const condition = mock.condition(patient, {
      encounter,
    });

    for (let i = 0; i < 100; i++) {
      const medication = mock.medication(patient, {
        encounter,
        condition,
      });

      expect(medication.encounterId).toBe(encounter.id);
      expect(medication.conditionId).toBe(condition.id);
      expect(medication.patientId).toBe(patient.id);

      expect(medication.authoredDate >= condition.recordedDate).toBe(true);

      expect(medication.authoredDate >= encounter.startDate).toBe(true);

      expect(medication.authoredDate <= encounter.endDate!).toBe(true);
    }
  });

  it('filters explicit active allergy catalog matches', () => {
    const mock = createMock();
    const patient = mock.patient();

    const allergy = mock.allergy(patient, {
      code: 'HK-ALG-001',
      clinicalStatus: 'active',
    });

    for (let i = 0; i < 100; i++) {
      const medication = mock.medication(patient, {
        allergies: [allergy],
      });

      expect(medication.code).not.toBe('HK-MED-004');
    }

    expect(() =>
      mock.medication(patient, {
        code: 'HK-MED-004',
        allergies: [allergy],
      }),
    ).toThrow(RangeError);
  });

  it('does not apply the filter to inactive or resolved allergies', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const clinicalStatus of ['inactive', 'resolved'] as const) {
      const allergy = mock.allergy(patient, {
        code: 'HK-ALG-001',
        clinicalStatus,
      });

      const medication = mock.medication(patient, {
        code: 'HK-MED-004',
        allergies: [allergy],
      });

      expect(medication.code).toBe('HK-MED-004');
    }
  });

  it('rejects invalid patient and related record references', () => {
    const mock = createMock();
    const patient = mock.patient();
    const otherPatient = mock.patient();

    const encounter = mock.encounter(otherPatient);
    const condition = mock.condition(otherPatient);
    const allergy = mock.allergy(otherPatient);

    expect(() =>
      mock.medication({
        ...patient,
        id: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() => mock.medication(patient, { encounter })).toThrow(RangeError);

    expect(() => mock.medication(patient, { condition })).toThrow(RangeError);

    expect(() =>
      mock.medication(patient, {
        allergies: [allergy],
      }),
    ).toThrow(RangeError);
  });

  it('rejects invalid options without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const patient = first.patient();
    const otherPatient = second.patient();

    expect(() =>
      first.medication(patient, {
        code: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      first.medication(patient, {
        status: 'invalid' as MedicationStatus,
      }),
    ).toThrow(RangeError);

    expect(first.medication(patient)).toEqual(second.medication(otherPatient));
  });

  it('generates reproducible medications and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const initial = first.medication(first.patient());

    expect(initial).toEqual(second.medication(second.patient()));

    first.reset();

    expect(first.medication(first.patient())).toEqual(initial);
  });
});
