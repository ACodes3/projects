import { RandomGenerator, isValidDate } from '@healthkitos/core';

import { generatePatient } from './generators/patient.js';
import { getLocale } from './locales/index.js';

import type { LocaleDataset } from './locales/types.js';
import type { MedMockOptions } from './models/options.js';
import type { Patient, PatientOptions } from './models/patient.js';

import { generateAddress } from './generators/address.js';
import type { Address } from './models/address.js';

import { generateContact } from './generators/contact.js';
import type { Contact } from './models/contact.js';

import { generateEncounter } from './generators/encounter.js';

import type { Encounter, EncounterOptions } from './models/encounter.js';

import { generateCondition } from './generators/condition.js';

import type { Condition, ConditionOptions } from './models/condition.js';

import { generateAllergy } from './generators/allergy.js';

import type { Allergy, AllergyOptions } from './models/allergy.js';

import { generateMedication } from './generators/medication.js';

import type { Medication, MedicationOptions } from './models/medication.js';

import { generateObservation } from './generators/observation.js';

import type { Observation, ObservationOptions } from './models/observation.js';

import { generateScenario } from './generators/scenario.js';

import type { ScenarioDataset, ScenarioOptions } from './models/scenario.js';

export class MedMock {
  private readonly random: RandomGenerator;
  private readonly referenceDate: string;
  private readonly dataset: LocaleDataset;

  constructor(options: MedMockOptions) {
    if (!isValidDate(options.referenceDate)) {
      throw new RangeError('Invalid reference date.');
    }

    this.dataset = getLocale(options.locale ?? 'en');
    this.random = new RandomGenerator(options.seed);
    this.referenceDate = options.referenceDate;
  }

  patient(options: PatientOptions = {}): Patient {
    return generatePatient(this.random, this.referenceDate, this.dataset, options);
  }

  patients(count: number, options: PatientOptions = {}): Patient[] {
    if (!Number.isSafeInteger(count) || count < 0 || count > 100_000) {
      throw new RangeError('Patient count must be an integer between 0 and 100000.');
    }

    const patients: Patient[] = [];
    const identifiers = new Set<string>();

    for (let i = 0; i < count; i++) {
      const patient = this.patient(options);

      let attempts = 0;

      while (identifiers.has(patient.id)) {
        if (attempts >= 32) {
          throw new Error('Unable to generate a unique patient identifier.');
        }

        patient.id = this.random.identifier('PAT');
        attempts++;
      }

      identifiers.add(patient.id);
      patients.push(patient);
    }

    return patients;
  }

  address(): Address {
    return generateAddress(this.random, this.dataset.address);
  }

  contact(): Contact {
    return generateContact(this.random);
  }

  encounter(patient: Patient, options: EncounterOptions = {}): Encounter {
    return generateEncounter(this.random, this.referenceDate, patient, options);
  }

  condition(patient: Patient, options: ConditionOptions = {}): Condition {
    return generateCondition(this.random, this.referenceDate, patient, options);
  }

  allergy(patient: Patient, options: AllergyOptions = {}): Allergy {
    return generateAllergy(this.random, this.referenceDate, patient, options);
  }

  medication(patient: Patient, options: MedicationOptions = {}): Medication {
    return generateMedication(this.random, this.referenceDate, patient, options);
  }

  observation(patient: Patient, options: ObservationOptions = {}): Observation {
    return generateObservation(this.random, this.referenceDate, patient, options);
  }

  scenario(options: ScenarioOptions): ScenarioDataset {
    return generateScenario(this, options);
  }

  reset(): void {
    this.random.reset();
  }
}
