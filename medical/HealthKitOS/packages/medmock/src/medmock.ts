import { RandomGenerator, isValidDate, toEpochDay } from '@healthkitos/core';

import { generatePatient } from './generators/patient.js';
import { getLocale } from './locales/index.js';

import type { LocaleDataset } from './locales/types.js';
import type { MedMockOptions } from './models/options.js';
import { ADMINISTRATIVE_GENDERS } from './models/patient.js';
import type { AdministrativeGender, Patient, PatientOptions } from './models/patient.js';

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

import { CONDITION_RULES } from './datasets/clinical-rules.js';
import { generateClinicalRecord } from './clinical/record.js';
import type { GeneratedClinicalPatientRecord } from './clinical/record.js';
import type { ClinicalRecordOptions } from './models/clinical.js';
import {
  earliestClinicalAllergyDay,
  earliestConditionDay,
  resolveClinicalOptions,
} from './clinical/rules.js';

// Gender metadata for the existing synthetic English and Slovenian given-name catalogs.
const CLINICAL_MALE_NAMES: ReadonlySet<string> = new Set([
  'Luka',
  'Jan',
  'Miha',
  'Žan',
  'Nejc',
  'Matej',
  'Marko',
  'Andrej',
  'Jure',
  'Tomaž',
  'Blaž',
  'Rok',
  'Peter',
  'David',
  'Jakob',
  'James',
  'Oliver',
  'William',
  'Noah',
  'Henry',
  'Lucas',
  'Benjamin',
  'Ethan',
  'Daniel',
  'Alexander',
]);

const CLINICAL_FEMALE_NAMES: ReadonlySet<string> = new Set([
  'Ana',
  'Marija',
  'Maja',
  'Nika',
  'Lana',
  'Eva',
  'Sara',
  'Nina',
  'Tina',
  'Petra',
  'Katja',
  'Urška',
  'Špela',
  'Maša',
  'Zala',
  'Emma',
  'Olivia',
  'Amelia',
  'Charlotte',
  'Sophia',
  'Isabella',
  'Mia',
  'Grace',
  'Alice',
  'Emily',
]);

function clinicalAdministrativeGender(givenName: string): AdministrativeGender {
  if (CLINICAL_MALE_NAMES.has(givenName)) return 'male';
  if (CLINICAL_FEMALE_NAMES.has(givenName)) return 'female';
  return 'unknown';
}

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

  clinicalPatient(
    options: ClinicalRecordOptions & Pick<PatientOptions, 'administrativeGender'> = {},
  ): GeneratedClinicalPatientRecord {
    const resolved = resolveClinicalOptions(options);
    const requestedGender = options.administrativeGender;
    if (requestedGender !== undefined && !ADMINISTRATIVE_GENDERS.includes(requestedGender)) {
      throw new RangeError('Invalid administrative gender.');
    }
    const referenceDay = toEpochDay(this.referenceDate);

    for (let attempt = 0; attempt < 128; attempt++) {
      const patient = this.patient({
        minAge: resolved.minAge,
        maxAge: resolved.maxAge,
        includeAddress: true,
        includeContact: true,
      });
      const startDay = Math.max(toEpochDay(patient.birthDate), referenceDay - resolved.historyDays);
      const conditionsFit =
        resolved.conditionCodes?.every((code) => {
          const rule = CONDITION_RULES[code];
          const earliest = earliestConditionDay(patient, rule, startDay);
          return earliest !== null && earliest <= referenceDay - rule.inpatientDays;
        }) ?? true;
      const allergiesFit =
        resolved.allergyCodes?.every((code) => {
          const earliest = earliestClinicalAllergyDay(patient, code);
          return earliest !== null && earliest <= referenceDay;
        }) ?? true;

      if (!conditionsFit || !allergiesFit) continue;
      if (patient.address === undefined || patient.contact === undefined) {
        throw new Error('Clinical patient generation requires an address and contact information.');
      }
      const completePatient = Object.assign({}, patient, {
        address: patient.address,
        contact: patient.contact,
        administrativeGender: requestedGender ?? clinicalAdministrativeGender(patient.givenName),
      });
      return generateClinicalRecord(this.random, completePatient, options);
    }
    throw new RangeError(
      'Unable to generate a patient eligible for the requested clinical options.',
    );
  }

  reset(): void {
    this.random.reset();
  }
}
