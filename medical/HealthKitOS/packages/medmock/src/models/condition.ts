import type { Encounter } from './encounter.js';

export const CONDITION_STATUSES = ['active', 'inactive', 'resolved'] as const;

export type ConditionStatus = (typeof CONDITION_STATUSES)[number];

export interface ConditionDefinition {
  readonly code: string;
  readonly display: string;
}

export interface Condition {
  id: string;
  patientId: string;
  encounterId?: string;
  code: string;
  codeSystem: 'healthkitos-condition';
  display: string;
  clinicalStatus: ConditionStatus;
  onsetDate: string;
  recordedDate: string;
  resolvedDate?: string;
  synthetic: true;
}

export interface ConditionOptions {
  encounter?: Encounter;
  code?: string;
  clinicalStatus?: ConditionStatus;
}
