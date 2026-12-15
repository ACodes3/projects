import type { ClinicalConditionCode, FamilyHistoryEntry } from '@healthkitos/medmock';

// Snapshot of MedMock's clinical condition displays. No standardized equivalence asserted.
export const FAMILY_CONDITION_DISPLAYS = {
  'HK-CON-001': 'Hypertension',
  'HK-CON-002': 'Type 2 diabetes mellitus',
  'HK-CON-003': 'Asthma',
  'HK-CON-004': 'Migraine',
  'HK-CON-005': 'Osteoarthritis',
  'HK-CON-006': 'Hypothyroidism',
  'HK-CON-007': 'Anemia',
  'HK-CON-008': 'Allergic rhinitis',
  'HK-CON-009': 'Gastroesophageal reflux disease',
  'HK-CON-010': 'Acute upper respiratory infection',
  'HK-CCON-001': 'Acute appendicitis',
  'HK-CCON-002': 'Hyperlipidemia',
} as const satisfies Record<ClinicalConditionCode, string>;

export const FAMILY_RELATIONSHIPS = [
  'mother',
  'father',
  'sibling',
  'maternal-grandparent',
  'paternal-grandparent',
] as const satisfies readonly FamilyHistoryEntry['relationship'][];

export const SOCIAL_HISTORY_DISPLAYS = {
  'smoking-status': 'Smoking status',
  'cigarettes-per-day': 'Current cigarettes per day',
  'historical-cigarettes-per-day': 'Historical cigarettes per day',
  'smoking-years': 'Smoking exposure duration',
  'pack-years': 'Cumulative smoking exposure',
  'smoking-started-date': 'Smoking start date',
  'smoking-stopped-date': 'Smoking stop date',
  'alcohol-units-per-week': 'Alcohol consumption per week',
  'activity-minutes-per-week': 'Physical activity per week',
  occupation: 'Occupation',
  'living-arrangement': 'Living arrangement',
} as const;

export type SocialHistoryCode = keyof typeof SOCIAL_HISTORY_DISPLAYS;
