import type { MedMock } from '../medmock.js';

import { MAX_SCENARIO_RECORDS } from '../models/scenario.js';

import type { ScenarioDataset, ScenarioOptions } from '../models/scenario.js';

import type { Encounter } from '../models/encounter.js';
import type { Condition } from '../models/condition.js';
import type { Allergy } from '../models/allergy.js';

function validateCount(name: string, count: number, maximum: number): void {
  if (!Number.isSafeInteger(count) || count < 0 || count > maximum) {
    throw new RangeError(`${name} must be an integer between 0 and ${maximum}.`);
  }
}

export function generateScenario(mock: MedMock, options: ScenarioOptions): ScenarioDataset {
  const {
    patientCount,
    encountersPerPatient = 1,
    conditionsPerPatient = 1,
    allergiesPerPatient = 1,
    medicationsPerPatient = 1,
    observationsPerEncounter = 3,
    includeAddress = false,
    includeContact = false,
  } = options;

  validateCount('patientCount', patientCount, MAX_SCENARIO_RECORDS);

  const counts = {
    encountersPerPatient,
    conditionsPerPatient,
    allergiesPerPatient,
    medicationsPerPatient,
    observationsPerEncounter,
  };

  for (const [name, count] of Object.entries(counts)) {
    validateCount(name, count, 1000);
  }

  if (typeof includeAddress !== 'boolean') {
    throw new TypeError('includeAddress must be a boolean.');
  }

  if (typeof includeContact !== 'boolean') {
    throw new TypeError('includeContact must be a boolean.');
  }

  const totalRecords =
    patientCount *
    (1 +
      encountersPerPatient +
      conditionsPerPatient +
      allergiesPerPatient +
      medicationsPerPatient +
      encountersPerPatient * observationsPerEncounter);

  if (totalRecords > MAX_SCENARIO_RECORDS) {
    throw new RangeError('Scenario exceeds the maximum record count.');
  }

  const dataset: ScenarioDataset = {
    patients: [],
    encounters: [],
    conditions: [],
    allergies: [],
    medications: [],
    observations: [],
    synthetic: true,
  };

  const identifiers = new Set<string>();

  function unique<T extends { id: string }>(generate: () => T): T {
    for (let attempt = 0; attempt < 33; attempt++) {
      const record = generate();

      if (!identifiers.has(record.id)) {
        identifiers.add(record.id);
        return record;
      }
    }

    throw new Error('Unable to generate a unique scenario identifier.');
  }

  for (let i = 0; i < patientCount; i++) {
    const patient = unique(() =>
      mock.patient({
        includeAddress,
        includeContact,
      }),
    );

    dataset.patients.push(patient);

    const encounters: Encounter[] = [];
    const conditions: Condition[] = [];
    const allergies: Allergy[] = [];

    for (let j = 0; j < encountersPerPatient; j++) {
      const encounter = unique(() =>
        mock.encounter(patient, {
          status: 'finished',
        }),
      );

      encounters.push(encounter);
      dataset.encounters.push(encounter);
    }

    for (let j = 0; j < conditionsPerPatient; j++) {
      const encounter = encounters[j % encounters.length];

      const condition = unique(() => mock.condition(patient, encounter ? { encounter } : {}));

      conditions.push(condition);
      dataset.conditions.push(condition);
    }

    for (let j = 0; j < allergiesPerPatient; j++) {
      const allergy = unique(() => mock.allergy(patient));

      allergies.push(allergy);
      dataset.allergies.push(allergy);
    }

    for (let j = 0; j < medicationsPerPatient; j++) {
      const condition = conditions[j % conditions.length];

      const encounter = condition
        ? encounters.find((item) => item.id === condition.encounterId)
        : encounters[j % encounters.length];

      const medication = unique(() =>
        mock.medication(patient, {
          ...(encounter ? { encounter } : {}),
          ...(condition ? { condition } : {}),
          allergies,
        }),
      );

      dataset.medications.push(medication);
    }

    for (const encounter of encounters) {
      for (let j = 0; j < observationsPerEncounter; j++) {
        const observation = unique(() =>
          mock.observation(patient, {
            encounter,
          }),
        );

        dataset.observations.push(observation);
      }
    }
  }

  return dataset;
}
