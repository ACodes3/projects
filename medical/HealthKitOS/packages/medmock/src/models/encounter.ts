export const ENCOUNTER_TYPES = ['outpatient', 'inpatient', 'emergency'] as const;

export const ENCOUNTER_STATUSES = ['finished', 'in-progress', 'planned', 'cancelled'] as const;

export type EncounterType = (typeof ENCOUNTER_TYPES)[number];

export type EncounterStatus = (typeof ENCOUNTER_STATUSES)[number];

export interface Encounter {
  id: string;
  patientId: string;
  type: EncounterType;
  status: EncounterStatus;
  startDate: string;
  endDate?: string;
  synthetic: true;
}

export interface EncounterOptions {
  type?: EncounterType;
  status?: EncounterStatus;
}
