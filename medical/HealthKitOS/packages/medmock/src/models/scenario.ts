import type { Patient } from './patient.js';
import type { Encounter } from './encounter.js';
import type { Condition } from './condition.js';
import type { Allergy } from './allergy.js';
import type { Medication } from './medication.js';
import type { Observation } from './observation.js';

export const MAX_SCENARIO_RECORDS = 100_000;

export interface ScenarioOptions {
  patientCount: number;
  encountersPerPatient?: number;
  conditionsPerPatient?: number;
  allergiesPerPatient?: number;
  medicationsPerPatient?: number;
  observationsPerEncounter?: number;
  includeAddress?: boolean;
  includeContact?: boolean;
}

export interface ScenarioDataset {
  patients: Patient[];
  encounters: Encounter[];
  conditions: Condition[];
  allergies: Allergy[];
  medications: Medication[];
  observations: Observation[];
  synthetic: true;
}
