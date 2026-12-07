export const ALLERGY_TYPES = ['allergy', 'intolerance'] as const;

export const ALLERGY_CATEGORIES = ['food', 'medication', 'environment'] as const;

export const ALLERGY_STATUSES = ['active', 'inactive', 'resolved'] as const;

export const ALLERGY_CRITICALITIES = ['low', 'high', 'unable-to-assess'] as const;

export type AllergyType = (typeof ALLERGY_TYPES)[number];

export type AllergyCategory = (typeof ALLERGY_CATEGORIES)[number];

export type AllergyStatus = (typeof ALLERGY_STATUSES)[number];

export type AllergyCriticality = (typeof ALLERGY_CRITICALITIES)[number];

export interface AllergyDefinition {
  readonly code: string;
  readonly display: string;
  readonly category: AllergyCategory;
  readonly type: AllergyType;
}

export interface Allergy {
  id: string;
  patientId: string;
  code: string;
  codeSystem: 'healthkitos-allergy';
  display: string;
  type: AllergyType;
  category: AllergyCategory;
  clinicalStatus: AllergyStatus;
  criticality: AllergyCriticality;
  onsetDate: string;
  recordedDate: string;
  resolvedDate?: string;
  synthetic: true;
}

export interface AllergyOptions {
  code?: string;
  category?: AllergyCategory;
  type?: AllergyType;
  clinicalStatus?: AllergyStatus;
  criticality?: AllergyCriticality;
}
