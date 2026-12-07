import { describe, expect, it, vi } from 'vitest';

import { MedMock, MAX_SCENARIO_RECORDS } from '../src/index.js';

import type { ScenarioOptions } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'sl',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock scenario generation', () => {
  it('generates the default record counts', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
    });

    expect(dataset.patients).toHaveLength(10);
    expect(dataset.encounters).toHaveLength(10);
    expect(dataset.conditions).toHaveLength(10);
    expect(dataset.allergies).toHaveLength(10);
    expect(dataset.medications).toHaveLength(10);
    expect(dataset.observations).toHaveLength(30);
    expect(dataset.synthetic).toBe(true);
  });

  it('supports configurable record counts', () => {
    const dataset = createMock().scenario({
      patientCount: 100,
      encountersPerPatient: 3,
      conditionsPerPatient: 2,
      allergiesPerPatient: 1,
      medicationsPerPatient: 2,
      observationsPerEncounter: 5,
    });

    expect(dataset.patients).toHaveLength(100);
    expect(dataset.encounters).toHaveLength(300);
    expect(dataset.conditions).toHaveLength(200);
    expect(dataset.allergies).toHaveLength(100);
    expect(dataset.medications).toHaveLength(200);
    expect(dataset.observations).toHaveLength(1500);
  });

  it('generates an empty dataset without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    expect(first.scenario({ patientCount: 0 })).toEqual({
      patients: [],
      encounters: [],
      conditions: [],
      allergies: [],
      medications: [],
      observations: [],
      synthetic: true,
    });

    expect(first.patient()).toEqual(second.patient());
  });

  it('supports patient-only datasets', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
      encountersPerPatient: 0,
      conditionsPerPatient: 0,
      allergiesPerPatient: 0,
      medicationsPerPatient: 0,
      observationsPerEncounter: 0,
    });

    expect(dataset.patients).toHaveLength(10);
    expect(dataset.encounters).toHaveLength(0);
    expect(dataset.conditions).toHaveLength(0);
    expect(dataset.allergies).toHaveLength(0);
    expect(dataset.medications).toHaveLength(0);
    expect(dataset.observations).toHaveLength(0);
  });

  it('supports medical records without encounters', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
      encountersPerPatient: 0,
    });

    expect(dataset.conditions).toHaveLength(10);
    expect(dataset.medications).toHaveLength(10);
    expect(dataset.observations).toHaveLength(0);

    for (const condition of dataset.conditions) {
      expect(condition).not.toHaveProperty('encounterId');
    }

    for (const medication of dataset.medications) {
      expect(medication).not.toHaveProperty('encounterId');
      expect(medication.conditionId).toBeDefined();
    }
  });

  it('supports optional addresses and contact information', () => {
    const dataset = createMock().scenario({
      patientCount: 100,
      includeAddress: true,
      includeContact: true,
    });

    for (const patient of dataset.patients) {
      expect(patient.address?.countryCode).toBe('SI');
      expect(patient.address?.synthetic).toBe(true);
      expect(patient.contact?.synthetic).toBe(true);
    }
  });

  it('generates unique identifiers throughout the dataset', () => {
    const dataset = createMock().scenario({
      patientCount: 1000,
      encountersPerPatient: 3,
      conditionsPerPatient: 2,
      medicationsPerPatient: 2,
      observationsPerEncounter: 5,
    });

    const records = [
      ...dataset.patients,
      ...dataset.encounters,
      ...dataset.conditions,
      ...dataset.allergies,
      ...dataset.medications,
      ...dataset.observations,
    ];

    const identifiers = records.map((record) => record.id);

    expect(new Set(identifiers).size).toBe(records.length);
  });

  it('preserves patient and encounter reference integrity', () => {
    const dataset = createMock().scenario({
      patientCount: 100,
      encountersPerPatient: 3,
      conditionsPerPatient: 2,
      medicationsPerPatient: 2,
    });

    const patients = new Set(dataset.patients.map((patient) => patient.id));

    const encounters = new Map(dataset.encounters.map((encounter) => [encounter.id, encounter]));

    const conditions = new Map(dataset.conditions.map((condition) => [condition.id, condition]));

    const relatedRecords = [
      ...dataset.encounters,
      ...dataset.conditions,
      ...dataset.allergies,
      ...dataset.medications,
      ...dataset.observations,
    ];

    for (const record of relatedRecords) {
      expect(patients.has(record.patientId)).toBe(true);
    }

    for (const record of [...dataset.conditions, ...dataset.medications, ...dataset.observations]) {
      if (record.encounterId !== undefined) {
        expect(encounters.get(record.encounterId)?.patientId).toBe(record.patientId);
      }
    }

    for (const medication of dataset.medications) {
      if (medication.conditionId !== undefined) {
        const condition = conditions.get(medication.conditionId);

        expect(condition).toBeDefined();
        expect(condition?.patientId).toBe(medication.patientId);

        expect(condition?.encounterId).toBe(medication.encounterId);
      }
    }
  });

  it('applies medication allergy fixture exclusions', () => {
    const dataset = createMock().scenario({
      patientCount: 100,
      allergiesPerPatient: 5,
      medicationsPerPatient: 5,
    });

    for (const medication of dataset.medications) {
      const activeCodes = dataset.allergies
        .filter(
          (allergy) =>
            allergy.patientId === medication.patientId && allergy.clinicalStatus === 'active',
        )
        .map((allergy) => allergy.code);

      if (activeCodes.includes('HK-ALG-001')) {
        expect(medication.code).not.toBe('HK-MED-004');
      }

      if (activeCodes.includes('HK-ALG-007')) {
        expect(medication.code).not.toBe('HK-MED-005');
      }
    }
  });

  it('rejects invalid configurations without consuming randomness', () => {
    const first = createMock();
    const second = createMock();

    const invalidOptions: ScenarioOptions[] = [
      { patientCount: -1 },
      { patientCount: 1.5 },
      { patientCount: NaN },
      { patientCount: Infinity },
      { patientCount: MAX_SCENARIO_RECORDS + 1 },
      {
        patientCount: 10,
        encountersPerPatient: -1,
      },
      {
        patientCount: 10,
        observationsPerEncounter: 1001,
      },
      {
        patientCount: MAX_SCENARIO_RECORDS,
      },
      {
        patientCount: 10,
        includeAddress: 'true' as unknown as boolean,
      },
      {
        patientCount: 10,
        includeContact: 'true' as unknown as boolean,
      },
    ];

    for (const options of invalidOptions) {
      expect(() => first.scenario(options)).toThrow();
    }

    expect(first.patient()).toEqual(second.patient());
  });

  it('stops when identifier collisions cannot be resolved', () => {
    const mock = createMock();
    const patient = mock.patient();

    const spy = vi.spyOn(mock, 'patient').mockReturnValue(patient);

    try {
      expect(() =>
        mock.scenario({
          patientCount: 2,
          encountersPerPatient: 0,
          conditionsPerPatient: 0,
          allergiesPerPatient: 0,
          medicationsPerPatient: 0,
          observationsPerEncounter: 0,
        }),
      ).toThrow('Unable to generate a unique scenario identifier.');
    } finally {
      spy.mockRestore();
    }
  });

  it('generates reproducible scenarios and supports reset', () => {
    const first = createMock();
    const second = createMock();

    const options: ScenarioOptions = {
      patientCount: 20,
      encountersPerPatient: 3,
      conditionsPerPatient: 2,
      includeAddress: true,
      includeContact: true,
    };

    const initial = first.scenario(options);

    expect(initial).toEqual(second.scenario(options));

    first.reset();

    expect(first.scenario(options)).toEqual(initial);
  });
});
