import type { Allergy } from './allergy.js';
import type { Condition } from './condition.js';
import type { Encounter } from './encounter.js';

export const MEDICATION_STATUSES = [
  'active',
  'completed',
  'stopped',
  'cancelled',
  'on-hold',
] as const;

export type MedicationStatus = (typeof MEDICATION_STATUSES)[number];

export interface MedicationDefinition {
  readonly code: string;
  readonly display: string;
  readonly excludedAllergyCodes: readonly string[];
}

export interface Medication {
  id: string;
  patientId: string;
  encounterId?: string;
  conditionId?: string;
  code: string;
  codeSystem: 'healthkitos-medication';
  display: string;
  status: MedicationStatus;
  authoredDate: string;
  endDate?: string;
  synthetic: true;
}

export interface MedicationOptions {
  encounter?: Encounter;
  condition?: Condition;
  allergies?: readonly Allergy[];
  code?: string;
  status?: MedicationStatus;
}
