import { describe, expect, it } from 'vitest';

import { isValidDate } from '@healthkitos/core';

import {
  MedMock,
  ALLERGY_TYPES,
  ALLERGY_CATEGORIES,
  ALLERGY_STATUSES,
  ALLERGY_CRITICALITIES,
} from '../src/index.js';

import type { AllergyOptions } from '../src/index.js';

import catalog from '../src/datasets/allergies.json';

const REFERENCE_DATE = '2026-01-01';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    referenceDate: REFERENCE_DATE,
  });
}

describe('MedMock allergy generation', () => {
  it('generates a synthetic allergy record', () => {
    const mock = createMock();
    const patient = mock.patient();
    const allergy = mock.allergy(patient);

    expect(allergy.id).toMatch(/^ALG-[0-9A-F]{12}$/);
    expect(allergy.patientId).toBe(patient.id);
    expect(allergy.synthetic).toBe(true);
    expect(allergy.codeSystem).toBe('healthkitos-allergy');
    expect(isValidDate(allergy.onsetDate)).toBe(true);
    expect(isValidDate(allergy.recordedDate)).toBe(true);
  });

  it('selects definitions from the shared catalog', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const allergy = mock.allergy(patient);

      expect(catalog).toContainEqual({
        code: allergy.code,
        display: allergy.display,
        type: allergy.type,
        category: allergy.category,
      });
    }
  });

  it('supports explicit substance codes', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const definition of catalog) {
      const allergy = mock.allergy(patient, {
        code: definition.code,
      });

      expect(allergy.code).toBe(definition.code);
      expect(allergy.display).toBe(definition.display);
      expect(allergy.category).toBe(definition.category);
      expect(allergy.type).toBe(definition.type);
    }
  });

  it('supports allergy category filters', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const category of ALLERGY_CATEGORIES) {
      for (let i = 0; i < 50; i++) {
        const allergy = mock.allergy(patient, {
          category,
        });

        expect(allergy.category).toBe(category);
      }
    }
  });

  it('supports allergy and intolerance filters', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const type of ALLERGY_TYPES) {
      for (let i = 0; i < 50; i++) {
        expect(mock.allergy(patient, { type }).type).toBe(type);
      }
    }
  });

  it('supports combined catalog filters', () => {
    const mock = createMock();
    const patient = mock.patient();

    const allergy = mock.allergy(patient, {
      category: 'food',
      type: 'intolerance',
    });

    expect(allergy.code).toBe('HK-ALG-006');
    expect(allergy.display).toBe('Lactose');
    expect(allergy.type).toBe('intolerance');
  });

  it('uses the default status and criticality', () => {
    const mock = createMock();
    const allergy = mock.allergy(mock.patient());

    expect(allergy.clinicalStatus).toBe('active');
    expect(allergy.criticality).toBe('unable-to-assess');
    expect(allergy).not.toHaveProperty('resolvedDate');
  });

  it('supports all clinical statuses', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const clinicalStatus of ALLERGY_STATUSES) {
      const allergy = mock.allergy(patient, {
        clinicalStatus,
      });

      expect(allergy.clinicalStatus).toBe(clinicalStatus);

      if (clinicalStatus === 'resolved') {
        expect(allergy.resolvedDate).toBeDefined();
      } else {
        expect(allergy).not.toHaveProperty('resolvedDate');
      }
    }
  });

  it('supports all criticality values', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (const criticality of ALLERGY_CRITICALITIES) {
      expect(mock.allergy(patient, { criticality }).criticality).toBe(criticality);
    }
  });

  it('preserves chronological consistency', () => {
    const mock = createMock();
    const patient = mock.patient();

    for (let i = 0; i < 100; i++) {
      const allergy = mock.allergy(patient, {
        clinicalStatus: 'resolved',
      });

      expect(allergy.onsetDate >= patient.birthDate).toBe(true);

      expect(allergy.recordedDate >= allergy.onsetDate).toBe(true);

      expect(allergy.resolvedDate! >= allergy.recordedDate).toBe(true);

      expect(allergy.resolvedDate! <= REFERENCE_DATE).toBe(true);
    }
  });

  it('supports newborn patient date boundaries', () => {
    const mock = createMock();

    const patient = {
      ...mock.patient({
        minAge: 0,
        maxAge: 0,
      }),
      birthDate: REFERENCE_DATE,
    };

    const allergy = mock.allergy(patient, {
      clinicalStatus: 'resolved',
    });

    expect(allergy.onsetDate).toBe(REFERENCE_DATE);
    expect(allergy.recordedDate).toBe(REFERENCE_DATE);
    expect(allergy.resolvedDate).toBe(REFERENCE_DATE);
  });

  it('rejects invalid options without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const patient = first.patient();
    const otherPatient = second.patient();

    const invalidOptions: AllergyOptions[] = [
      { code: 'invalid' },
      { code: 'HK-ALG-001', category: 'food' },
      { category: 'environment', type: 'intolerance' },
      { type: 'invalid' } as unknown as AllergyOptions,
      { category: 'invalid' } as unknown as AllergyOptions,
      { criticality: 'invalid' } as unknown as AllergyOptions,
      { clinicalStatus: 'invalid' } as unknown as AllergyOptions,
    ];

    for (const options of invalidOptions) {
      expect(() => first.allergy(patient, options)).toThrow(RangeError);
    }

    expect(first.allergy(patient)).toEqual(second.allergy(otherPatient));
  });

  it('rejects invalid patient references', () => {
    const mock = createMock();
    const patient = mock.patient();

    expect(() =>
      mock.allergy({
        ...patient,
        id: 'invalid',
      }),
    ).toThrow(RangeError);

    expect(() =>
      mock.allergy({
        ...patient,
        birthDate: '2027-01-01',
      }),
    ).toThrow(RangeError);
  });

  it('generates reproducible allergies and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const initial = first.allergy(first.patient());

    expect(initial).toEqual(second.allergy(second.patient()));

    first.reset();

    expect(first.allergy(first.patient())).toEqual(initial);
  });
});
