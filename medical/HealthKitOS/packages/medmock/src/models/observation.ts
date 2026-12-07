import type { Encounter } from './encounter.js';

export const OBSERVATION_CATEGORIES = ['vital-signs', 'laboratory'] as const;

export const OBSERVATION_STATUSES = ['preliminary', 'final', 'amended'] as const;

export type ObservationCategory = (typeof OBSERVATION_CATEGORIES)[number];

export type ObservationStatus = (typeof OBSERVATION_STATUSES)[number];

export interface ObservationDefinition {
  readonly code: string;
  readonly display: string;
  readonly category: ObservationCategory;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly precision: number;
}

export interface Observation {
  id: string;
  patientId: string;
  encounterId?: string;
  code: string;
  codeSystem: 'healthkitos-observation';
  display: string;
  category: ObservationCategory;
  status: ObservationStatus;
  value: number;
  unit: string;
  effectiveDate: string;
  synthetic: true;
}

export interface ObservationOptions {
  encounter?: Encounter;
  code?: string;
  category?: ObservationCategory;
  status?: ObservationStatus;
  value?: number;
}
