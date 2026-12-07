import { describe, expect, it } from 'vitest';
import { Ajv2020 } from 'ajv/dist/2020.js';

import { MedMock } from '../src/index.js';

import addressSchema from '../../../specs/schemas/address.schema.json';
import contactSchema from '../../../specs/schemas/contact.schema.json';
import patientSchema from '../../../specs/schemas/patient.schema.json';
import encounterSchema from '../../../specs/schemas/encounter.schema.json';
import conditionSchema from '../../../specs/schemas/condition.schema.json';
import allergySchema from '../../../specs/schemas/allergy.schema.json';
import medicationSchema from '../../../specs/schemas/medication.schema.json';
import observationSchema from '../../../specs/schemas/observation.schema.json';
import scenarioSchema from '../../../specs/schemas/scenario.schema.json';
import fixture from '../../../specs/test-vectors/medmock-medical-records.json';

const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const schema of [
  addressSchema,
  contactSchema,
  patientSchema,
  encounterSchema,
  conditionSchema,
  allergySchema,
  medicationSchema,
  observationSchema,
]) {
  ajv.addSchema(schema);
}
const validate = ajv.compile(scenarioSchema);

function createMock() {
  return new MedMock({ seed: 42, locale: 'sl', referenceDate: '2026-01-01' });
}

describe('MedMock medical record contracts', () => {
  it('validates complete scenarios', () => {
    const dataset = createMock().scenario({
      patientCount: 100,
      encountersPerPatient: 3,
      includeAddress: true,
      includeContact: true,
    });
    expect(validate(dataset), JSON.stringify(validate.errors)).toBe(true);
  });

  it('validates empty scenarios', () => {
    expect(validate(createMock().scenario({ patientCount: 0 }))).toBe(true);
  });

  it('validates records without encounters', () => {
    const dataset = createMock().scenario({ patientCount: 10, encountersPerPatient: 0 });
    expect(validate(dataset), JSON.stringify(validate.errors)).toBe(true);
  });

  it('accepts all supported encounter statuses', () => {
    const mock = createMock();
    const dataset = mock.scenario({ patientCount: 1 });
    const patient = dataset.patients[0]!;
    for (const status of ['finished', 'in-progress', 'planned', 'cancelled'] as const) {
      dataset.encounters.push(mock.encounter(patient, { status }));
    }
    expect(validate(dataset), JSON.stringify(validate.errors)).toBe(true);
  });

  it('accepts resolved conditions and allergies and ended medications', () => {
    const mock = createMock();
    const dataset = mock.scenario({ patientCount: 1 });
    const patient = dataset.patients[0]!;
    dataset.conditions.push(mock.condition(patient, { clinicalStatus: 'resolved' }));
    dataset.allergies.push(mock.allergy(patient, { clinicalStatus: 'resolved' }));
    for (const status of ['completed', 'stopped'] as const) {
      dataset.medications.push(mock.medication(patient, { status }));
    }
    expect(validate(dataset), JSON.stringify(validate.errors)).toBe(true);
  });

  it('rejects missing and unexpected properties', () => {
    const dataset = createMock().scenario({ patientCount: 1 });
    const { observations, ...incomplete } = dataset;
    expect(observations.length).toBeGreaterThan(0);
    expect(validate(incomplete)).toBe(false);
    expect(validate({ ...dataset, unexpected: true })).toBe(false);
    expect(
      validate({ ...dataset, encounters: [{ ...dataset.encounters[0], unexpected: true }] }),
    ).toBe(false);
  });

  it('rejects invalid identifiers, terminology and markers', () => {
    const dataset = createMock().scenario({ patientCount: 1 });
    const condition = dataset.conditions[0]!;
    for (const change of [
      { id: 'invalid' },
      { patientId: 'invalid' },
      { code: 'HK-CON-999' },
      { codeSystem: 'invalid' },
      { synthetic: false },
    ]) {
      expect(validate({ ...dataset, conditions: [{ ...condition, ...change }] })).toBe(false);
    }
  });

  it('enforces status-dependent date fields', () => {
    const dataset = createMock().scenario({ patientCount: 1 });
    const encounter = dataset.encounters[0]!;
    const condition = dataset.conditions[0]!;
    const allergy = dataset.allergies[0]!;
    const medication = dataset.medications[0]!;
    const missingEndDate = { ...encounter };
    delete missingEndDate.endDate;
    expect(validate({ ...dataset, encounters: [missingEndDate] })).toBe(false);
    expect(validate({ ...dataset, encounters: [{ ...encounter, status: 'planned' }] })).toBe(false);
    expect(
      validate({ ...dataset, conditions: [{ ...condition, clinicalStatus: 'resolved' }] }),
    ).toBe(false);
    expect(
      validate({
        ...dataset,
        conditions: [{ ...condition, resolvedDate: condition.recordedDate }],
      }),
    ).toBe(false);
    expect(validate({ ...dataset, allergies: [{ ...allergy, clinicalStatus: 'resolved' }] })).toBe(
      false,
    );
    expect(
      validate({ ...dataset, allergies: [{ ...allergy, resolvedDate: allergy.recordedDate }] }),
    ).toBe(false);
    expect(validate({ ...dataset, medications: [{ ...medication, status: 'completed' }] })).toBe(
      false,
    );
    expect(
      validate({ ...dataset, medications: [{ ...medication, endDate: medication.authoredDate }] }),
    ).toBe(false);
  });

  it('requires numeric observation values but permits test overrides', () => {
    const dataset = createMock().scenario({ patientCount: 1 });
    const observation = dataset.observations[0]!;
    expect(validate({ ...dataset, observations: [{ ...observation, value: '85' }] })).toBe(false);
    expect(validate({ ...dataset, observations: [{ ...observation, value: -123 }] })).toBe(true);
  });

  it('reproduces the verified medical record fixture', () => {
    const mock = createMock();
    const patient = mock.patient({ includeAddress: true, includeContact: true });
    const encounter = mock.encounter(patient, { type: 'inpatient', status: 'finished' });
    const condition = mock.condition(patient, {
      encounter,
      code: 'HK-CON-001',
      clinicalStatus: 'active',
    });
    const allergy = mock.allergy(patient, {
      code: 'HK-ALG-001',
      clinicalStatus: 'active',
      criticality: 'high',
    });
    const medication = mock.medication(patient, {
      encounter,
      condition,
      allergies: [allergy],
      code: 'HK-MED-001',
      status: 'active',
    });
    const observations = ['HK-OBS-001', 'HK-OBS-004', 'HK-OBS-005', 'HK-OBS-009'].map((code) =>
      mock.observation(patient, { encounter, code }),
    );
    expect({ patient, encounter, condition, allergy, medication, observations }).toEqual(
      fixture.expected,
    );
    expect(
      validate({
        patients: [patient],
        encounters: [encounter],
        conditions: [condition],
        allergies: [allergy],
        medications: [medication],
        observations,
        synthetic: true,
      }),
      JSON.stringify(validate.errors),
    ).toBe(true);
  });
});
