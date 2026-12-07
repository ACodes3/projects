import { describe, expect, it } from 'vitest';
import { Ajv2020 } from 'ajv/dist/2020.js';

import { MedMock } from '../src/index.js';
import type { Locale, MedMockOptions } from '../src/index.js';

import patientSchema from '../../../specs/schemas/patient.schema.json';
import addressSchema from '../../../specs/schemas/address.schema.json';
import contactSchema from '../../../specs/schemas/contact.schema.json';

import specification from '../../../specs/test-vectors/medmock-patient.json';

const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
});

ajv.addSchema(addressSchema);
ajv.addSchema(contactSchema);

const validatePatient = ajv.compile(patientSchema);

function createMock(locale: Locale = 'en'): MedMock {
  return new MedMock({
    seed: 42,
    locale,
    referenceDate: '2026-01-01',
  });
}

describe('MedMock patient contract', () => {
  it('validates basic patient records', () => {
    const patients = createMock().patients(100);

    for (const patient of patients) {
      expect(validatePatient(patient), JSON.stringify(validatePatient.errors)).toBe(true);
    }
  });

  it('validates complete localized patient records', () => {
    for (const locale of ['en', 'sl'] as const) {
      const patients = createMock(locale).patients(100, {
        includeAddress: true,
        includeContact: true,
      });

      for (const patient of patients) {
        expect(validatePatient(patient), JSON.stringify(validatePatient.errors)).toBe(true);
      }
    }
  });

  it('rejects records that violate the patient contract', () => {
    const patient = createMock().patient();

    expect(
      validatePatient({
        ...patient,
        synthetic: false,
      }),
    ).toBe(false);

    expect(
      validatePatient({
        ...patient,
        id: 'invalid',
      }),
    ).toBe(false);

    expect(
      validatePatient({
        ...patient,
        age: -1,
      }),
    ).toBe(false);

    expect(
      validatePatient({
        ...patient,
        unexpectedProperty: true,
      }),
    ).toBe(false);
  });

  it('matches the shared patient reference fixtures', () => {
    for (const vector of specification.vectors) {
      const mock = new MedMock(vector.options as MedMockOptions);

      const patient = mock.patient(vector.patientOptions);

      expect(patient).toEqual(vector.expected);
      expect(validatePatient(patient)).toBe(true);
    }
  });
});
