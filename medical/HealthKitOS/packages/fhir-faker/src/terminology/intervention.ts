import type {
  ClinicalProcedure,
  ClinicalImmunization,
  ProcedureCode,
  VaccineCode,
} from '@healthkitos/medmock';

// Snapshot of source catalog descriptors, not a standardized clinical code system.
// Scheduling and clinical eligibility remain the responsibility of MedMock.
export const PROCEDURE_SOURCE_CATALOG = {
  'blood-draw': {
    display: 'Venous blood specimen collection',
    category: 'diagnostic',
    bodySite: 'Peripheral vein',
    minimumAge: 7,
  },
  'bp-assessment': {
    display: 'Blood pressure assessment',
    category: 'diagnostic',
    bodySite: 'Upper arm',
    minimumAge: 18,
  },
  spirometry: {
    display: 'Spirometry',
    category: 'diagnostic',
    bodySite: 'Respiratory system',
    minimumAge: 6,
  },
  'foot-exam': {
    display: 'Diabetic foot examination',
    category: 'preventive',
    bodySite: 'Both feet',
    minimumAge: 18,
  },
  'joint-assessment': {
    display: 'Knee joint examination',
    category: 'diagnostic',
    bodySite: 'Knee',
    minimumAge: 40,
  },
  'physiotherapy-assessment': {
    display: 'Physiotherapy functional assessment',
    category: 'therapeutic',
    bodySite: 'Knee',
    minimumAge: 40,
  },
  'neurological-exam': {
    display: 'Neurological examination',
    category: 'diagnostic',
    bodySite: 'Nervous system',
    minimumAge: 18,
  },
  'abdominal-exam': {
    display: 'Abdominal examination',
    category: 'diagnostic',
    bodySite: 'Abdomen',
    minimumAge: 7,
  },
  'nasal-exam': {
    display: 'Nasal examination',
    category: 'diagnostic',
    bodySite: 'Nasal cavity',
    minimumAge: 6,
  },
  'respiratory-exam': {
    display: 'Respiratory examination',
    category: 'diagnostic',
    bodySite: 'Chest',
    minimumAge: 1,
  },
  'immunization-administration': {
    display: 'Vaccine administration',
    category: 'preventive',
    bodySite: 'Intramuscular or subcutaneous injection site',
    minimumAge: 0,
  },
  appendectomy: {
    display: 'Laparoscopic appendectomy',
    category: 'surgical',
    bodySite: 'Appendix',
    minimumAge: 7,
  },
} as const satisfies Record<
  ProcedureCode,
  Pick<ClinicalProcedure, 'display' | 'category' | 'bodySite'> & { minimumAge: number }
>;

export const VACCINE_SOURCE_CATALOG = {
  'hepatitis-b': {
    display: 'Hepatitis B vaccine',
    route: 'intramuscular',
    minimumAgeMonths: 0,
    recordedFrom: '2006-01-01',
  },
  dtap: {
    display: 'Diphtheria, tetanus and acellular pertussis vaccine',
    route: 'intramuscular',
    minimumAgeMonths: 2,
    recordedFrom: '2006-01-01',
  },
  ipv: {
    display: 'Inactivated poliovirus vaccine',
    route: 'intramuscular',
    minimumAgeMonths: 2,
    recordedFrom: '2006-01-01',
  },
  mmr: {
    display: 'Measles, mumps and rubella vaccine',
    route: 'subcutaneous',
    minimumAgeMonths: 12,
    recordedFrom: '2006-01-01',
  },
  tdap: {
    display: 'Tetanus, diphtheria and acellular pertussis booster',
    route: 'intramuscular',
    minimumAgeMonths: 132,
    recordedFrom: '2006-01-01',
  },
  'influenza-inactivated': {
    display: 'Inactivated seasonal influenza vaccine',
    route: 'intramuscular',
    minimumAgeMonths: 6,
    recordedFrom: '2006-01-01',
  },
} as const satisfies Record<
  VaccineCode,
  Pick<ClinicalImmunization, 'display' | 'route'> & {
    minimumAgeMonths: number;
    recordedFrom: string;
  }
>;
