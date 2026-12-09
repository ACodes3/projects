import type {
  ClinicalAllergy,
  ClinicalConditionCode,
  ClinicalMedicationCode,
  DiseaseCourse,
  DoseInstruction,
  LabAnalyteCode,
  LabPanelCode,
  NumericRange,
  ProcedureCode,
  Severity,
  VaccineCode,
  VitalTargets,
  VitalCode,
  PhysicalSnapshot,
} from '../models/clinical.js';

// Versioned synthetic fixture phenotypes, not prescribing or diagnostic guidelines.
// The associated disease/medicine relationships follow publicly documented uses;
// numerical targets and treatment responses are deliberately bounded fixture rules.
// See specs/algorithms/clinical-engine.md for the model's scope and sources.
export const CLINICAL_RULE_VERSION = '1.0.0';

export interface TreatmentRule {
  medicationCode: ClinicalMedicationCode;
  minimumAge: number;
  maximumAge: number;
  minimumWeightKg: number;
  durationDays: number | null;
  dose: DoseInstruction;
  excludedConditionCodes: readonly ClinicalConditionCode[];
  excludedMedicationCodes: readonly ClinicalMedicationCode[];
}

export interface ConditionRule {
  display: string;
  phenotype: string;
  course: DiseaseCourse;
  severity: Severity;
  minimumAge: number;
  onsetLeadDays: NumericRange;
  episodeDays: NumericRange | null;
  followUpDays: number;
  baseWeight: number;
  ageWeightAfter: number | null;
  bmiWeightAfter: number | null;
  smokingWeight: number;
  symptoms: readonly string[];
  labPanels: readonly LabPanelCode[];
  procedures: readonly ProcedureCode[];
  vitalOffsets: Partial<Record<keyof VitalTargets, number>>;
  labOverrides: Partial<Record<LabAnalyteCode, NumericRange>>;
  regimens: readonly (readonly TreatmentRule[])[];
  treatmentRationale: string;
  inpatientDays: number;
}

export const MEDICATION_DISPLAYS: Readonly<Record<ClinicalMedicationCode, string>> = {
  'HK-MED-001': 'Amlodipine',
  'HK-MED-002': 'Metformin',
  'HK-MED-003': 'Paracetamol',
  'HK-MED-005': 'Ibuprofen',
  'HK-MED-006': 'Omeprazole',
  'HK-MED-007': 'Levothyroxine',
  'HK-MED-008': 'Cetirizine',
  'HK-MED-009': 'Salbutamol',
  'HK-MED-010': 'Atorvastatin',
  'HK-CMED-001': 'Budesonide',
  'HK-CMED-002': 'Ferrous sulfate',
};

function oral(
  amount: number,
  frequency: DoseInstruction['frequency'],
  formulation: string,
  administration: string,
  maxAdministrationsPerDay: number,
  unit: DoseInstruction['unit'] = 'mg',
): DoseInstruction {
  return {
    amount,
    unit,
    route: 'oral',
    frequency,
    formulation,
    administration,
    maxAdministrationsPerDay,
  };
}

function inhaled(
  amount: number,
  unit: DoseInstruction['unit'],
  frequency: DoseInstruction['frequency'],
  formulation: string,
  administration: string,
  maxAdministrationsPerDay: number,
): DoseInstruction {
  return {
    amount,
    unit,
    route: 'inhalation',
    frequency,
    formulation,
    administration,
    maxAdministrationsPerDay,
  };
}

function treatment(
  medicationCode: ClinicalMedicationCode,
  dose: DoseInstruction,
  durationDays: number | null,
  minimumAge = 18,
  maximumAge = 120,
  minimumWeightKg = 0,
  excludedConditionCodes: readonly ClinicalConditionCode[] = [],
  excludedMedicationCodes: readonly ClinicalMedicationCode[] = [],
): TreatmentRule {
  return {
    medicationCode,
    dose,
    durationDays,
    minimumAge,
    maximumAge,
    minimumWeightKg,
    excludedConditionCodes,
    excludedMedicationCodes,
  };
}

const paracetamol = treatment(
  'HK-MED-003',
  oral(
    500,
    'as-needed',
    'Immediate-release tablet',
    'Oral symptomatic pain or fever relief; at least six hours between recorded doses',
    4,
  ),
  5,
  18,
  120,
  50,
);
const ibuprofen = treatment(
  'HK-MED-005',
  oral(
    200,
    'as-needed',
    'Immediate-release tablet',
    'With food; at least six hours between recorded doses',
    3,
  ),
  3,
  18,
  64,
  50,
  ['HK-CON-001', 'HK-CON-002', 'HK-CON-003', 'HK-CON-007', 'HK-CON-009'],
  [],
);
const cetirizineAdult = treatment(
  'HK-MED-008',
  oral(10, 'once-daily', 'Tablet', 'Oral daily during the recorded symptomatic period', 1),
  28,
  12,
);
const cetirizineChild = treatment(
  'HK-MED-008',
  oral(
    5,
    'twice-daily',
    'Oral solution, 1 mg/mL',
    'Five millilitres per recorded administration',
    2,
  ),
  14,
  6,
  11,
);

export const CONDITION_RULES: Readonly<Record<ClinicalConditionCode, ConditionRule>> = {
  'HK-CON-001': {
    display: 'Hypertension',
    phenotype: 'uncomplicated-essential-hypertension',
    course: 'chronic',
    severity: 'moderate',
    minimumAge: 18,
    onsetLeadDays: [30, 180],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 5,
    ageWeightAfter: 40,
    bmiWeightAfter: 28,
    smokingWeight: 2,
    symptoms: [],
    labPanels: ['metabolic', 'lipids'],
    procedures: ['bp-assessment'],
    vitalOffsets: { systolic: 26, diastolic: 12 },
    labOverrides: {},
    regimens: [[treatment('HK-MED-001', oral(5, 'once-daily', 'Tablet', 'Oral daily', 1), null)]],
    treatmentRationale: 'Blood pressure monitoring and antihypertensive treatment review.',
    inpatientDays: 0,
  },
  'HK-CON-002': {
    display: 'Type 2 diabetes mellitus',
    phenotype: 'uncomplicated-type-2-diabetes',
    course: 'chronic',
    severity: 'moderate',
    minimumAge: 18,
    onsetLeadDays: [30, 180],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 4,
    ageWeightAfter: 40,
    bmiWeightAfter: 28,
    smokingWeight: 1,
    symptoms: ['increased thirst', 'fatigue'],
    labPanels: ['glycemic', 'metabolic', 'lipids'],
    procedures: ['foot-exam'],
    vitalOffsets: {},
    labOverrides: { glucose: [7.2, 10.8], hba1c: [6.8, 8.6] },
    regimens: [
      [
        treatment(
          'HK-MED-002',
          oral(500, 'once-daily', 'Immediate-release tablet', 'With the main meal', 1),
          null,
        ),
      ],
    ],
    treatmentRationale: 'Glycemic monitoring and glucose-lowering treatment review.',
    inpatientDays: 0,
  },
  'HK-CON-003': {
    display: 'Asthma',
    phenotype: 'stable-mild-persistent-asthma',
    course: 'chronic',
    severity: 'mild',
    minimumAge: 12,
    onsetLeadDays: [30, 120],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 3,
    ageWeightAfter: null,
    bmiWeightAfter: null,
    smokingWeight: 1,
    symptoms: ['intermittent wheeze', 'episodic cough'],
    labPanels: [],
    procedures: ['spirometry', 'respiratory-exam'],
    vitalOffsets: { respiratoryRate: 2, oxygenSaturation: -1 },
    labOverrides: {},
    regimens: [
      [
        treatment(
          'HK-CMED-001',
          inhaled(
            200,
            'microgram',
            'twice-daily',
            'Budesonide dry-powder inhaler, 200 micrograms per dose',
            'Maintenance inhalation; rinse mouth after administration',
            2,
          ),
          null,
          12,
        ),
        treatment(
          'HK-MED-009',
          inhaled(
            1,
            'puff',
            'as-needed',
            'Salbutamol inhaler, 100 micrograms per actuation',
            'Inhaled reliever for recorded intermittent symptoms',
            4,
          ),
          null,
          12,
        ),
      ],
    ],
    treatmentRationale: 'Respiratory assessment and review of controller and reliever therapy.',
    inpatientDays: 0,
  },
  'HK-CON-004': {
    display: 'Migraine',
    phenotype: 'episodic-migraine-without-aura',
    course: 'episodic',
    severity: 'moderate',
    minimumAge: 18,
    onsetLeadDays: [7, 90],
    episodeDays: null,
    followUpDays: 120,
    baseWeight: 3,
    ageWeightAfter: null,
    bmiWeightAfter: null,
    smokingWeight: 0,
    symptoms: ['recurrent headache', 'light sensitivity'],
    labPanels: [],
    procedures: ['neurological-exam'],
    vitalOffsets: {},
    labOverrides: {},
    regimens: [[paracetamol], [ibuprofen]],
    treatmentRationale:
      'Headache history, neurological examination and symptomatic treatment review.',
    inpatientDays: 0,
  },
  'HK-CON-005': {
    display: 'Osteoarthritis',
    phenotype: 'symptomatic-knee-osteoarthritis',
    course: 'chronic',
    severity: 'moderate',
    minimumAge: 40,
    onsetLeadDays: [60, 365],
    episodeDays: null,
    followUpDays: 180,
    baseWeight: 4,
    ageWeightAfter: 60,
    bmiWeightAfter: 28,
    smokingWeight: 0,
    symptoms: ['activity-related knee pain', 'joint stiffness'],
    labPanels: [],
    procedures: ['joint-assessment', 'physiotherapy-assessment'],
    vitalOffsets: {},
    labOverrides: {},
    regimens: [[paracetamol], [ibuprofen]],
    treatmentRationale:
      'Joint function assessment and exercise-based management with optional short symptomatic medication.',
    inpatientDays: 0,
  },
  'HK-CON-006': {
    display: 'Hypothyroidism',
    phenotype: 'primary-hypothyroidism',
    course: 'chronic',
    severity: 'mild',
    minimumAge: 18,
    onsetLeadDays: [30, 180],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 2,
    ageWeightAfter: 50,
    bmiWeightAfter: null,
    smokingWeight: 0,
    symptoms: ['fatigue', 'cold intolerance'],
    labPanels: ['thyroid'],
    procedures: [],
    vitalOffsets: { heartRate: -5 },
    labOverrides: { tsh: [5, 12], 'free-t4': [7, 11] },
    regimens: [
      [
        treatment(
          'HK-MED-007',
          oral(
            25,
            'once-daily',
            'Tablet',
            'Before breakfast; separated from oral iron by at least four hours',
            1,
            'microgram',
          ),
          null,
        ),
      ],
    ],
    treatmentRationale: 'Thyroid function monitoring and replacement therapy review.',
    inpatientDays: 0,
  },
  'HK-CON-007': {
    display: 'Anemia',
    phenotype: 'iron-deficiency-anemia',
    course: 'chronic',
    severity: 'moderate',
    minimumAge: 18,
    onsetLeadDays: [14, 90],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 2,
    ageWeightAfter: 65,
    bmiWeightAfter: null,
    smokingWeight: 0,
    symptoms: ['fatigue', 'reduced exercise tolerance'],
    labPanels: ['cbc', 'iron'],
    procedures: [],
    vitalOffsets: { heartRate: 8 },
    labOverrides: {
      hemoglobin: [9.5, 11.5],
      hematocrit: [29, 35],
      mcv: [75, 79],
      rbc: [4, 4.4],
      mch: [23, 27],
      mchc: [32, 33],
      rdw: [15, 18],
      ferritin: [5, 14],
      'serum-iron': [4, 9],
      tibc: [73, 82],
      'transferrin-saturation': [5, 13],
    },
    regimens: [
      [
        treatment(
          'HK-CMED-002',
          oral(
            200,
            'once-daily',
            'Ferrous sulfate tablet, 200 mg salt (65 mg elemental iron)',
            'Oral daily; separated from levothyroxine by at least four hours',
            1,
          ),
          120,
        ),
      ],
    ],
    treatmentRationale:
      'Investigation of iron deficiency, monitoring of response and review of iron replacement.',
    inpatientDays: 0,
  },
  'HK-CON-008': {
    display: 'Allergic rhinitis',
    phenotype: 'allergic-rhinitis-without-asthma-exacerbation',
    course: 'episodic',
    severity: 'mild',
    minimumAge: 6,
    onsetLeadDays: [7, 60],
    episodeDays: null,
    followUpDays: 180,
    baseWeight: 4,
    ageWeightAfter: null,
    bmiWeightAfter: null,
    smokingWeight: 0,
    symptoms: ['sneezing', 'nasal itching', 'rhinorrhea'],
    labPanels: [],
    procedures: ['nasal-exam'],
    vitalOffsets: {},
    labOverrides: {},
    regimens: [[cetirizineAdult], [cetirizineChild]],
    treatmentRationale: 'Nasal symptom review and antihistamine treatment assessment.',
    inpatientDays: 0,
  },
  'HK-CON-009': {
    display: 'Gastroesophageal reflux disease',
    phenotype: 'uncomplicated-acid-reflux',
    course: 'chronic',
    severity: 'mild',
    minimumAge: 18,
    onsetLeadDays: [14, 90],
    episodeDays: null,
    followUpDays: 90,
    baseWeight: 3,
    ageWeightAfter: 40,
    bmiWeightAfter: 28,
    smokingWeight: 1,
    symptoms: ['heartburn', 'acid regurgitation'],
    labPanels: [],
    procedures: ['abdominal-exam'],
    vitalOffsets: {},
    labOverrides: {},
    regimens: [
      [
        treatment(
          'HK-MED-006',
          oral(20, 'once-daily', 'Gastro-resistant capsule', 'Before breakfast', 1),
          28,
        ),
      ],
    ],
    treatmentRationale: 'Reflux symptom assessment and review after acid-suppression treatment.',
    inpatientDays: 0,
  },
  'HK-CON-010': {
    display: 'Acute upper respiratory infection',
    phenotype: 'uncomplicated-viral-upper-respiratory-infection',
    course: 'acute',
    severity: 'mild',
    minimumAge: 1,
    onsetLeadDays: [0, 3],
    episodeDays: [7, 14],
    followUpDays: 0,
    baseWeight: 5,
    ageWeightAfter: null,
    bmiWeightAfter: null,
    smokingWeight: 1,
    symptoms: ['nasal congestion', 'sore throat', 'cough'],
    labPanels: [],
    procedures: ['respiratory-exam'],
    vitalOffsets: { heartRate: 7, respiratoryRate: 2, temperature: 0.6 },
    labOverrides: {},
    regimens: [[paracetamol]],
    treatmentRationale: 'Supportive symptom management for uncomplicated viral illness.',
    inpatientDays: 0,
  },
  'HK-CCON-001': {
    display: 'Acute appendicitis',
    phenotype: 'uncomplicated-appendicitis-treated-surgically',
    course: 'acute',
    severity: 'moderate',
    minimumAge: 7,
    onsetLeadDays: [0, 1],
    episodeDays: [10, 14],
    followUpDays: 0,
    baseWeight: 1,
    ageWeightAfter: null,
    bmiWeightAfter: null,
    smokingWeight: 0,
    symptoms: ['right lower quadrant abdominal pain', 'nausea'],
    labPanels: ['cbc', 'metabolic'],
    procedures: ['abdominal-exam', 'appendectomy'],
    vitalOffsets: { heartRate: 12, temperature: 0.8, respiratoryRate: 2 },
    labOverrides: { wbc: [11, 16] },
    regimens: [],
    treatmentRationale:
      'Surgical management documented separately; no new outpatient prescription recorded.',
    inpatientDays: 1,
  },
  'HK-CCON-002': {
    display: 'Hyperlipidemia',
    phenotype: 'uncomplicated-elevated-ldl-cholesterol',
    course: 'chronic',
    severity: 'mild',
    minimumAge: 18,
    onsetLeadDays: [30, 180],
    episodeDays: null,
    followUpDays: 180,
    baseWeight: 3,
    ageWeightAfter: 40,
    bmiWeightAfter: 28,
    smokingWeight: 1,
    symptoms: [],
    labPanels: ['lipids', 'metabolic'],
    procedures: [],
    vitalOffsets: {},
    labOverrides: { 'total-cholesterol': [5.8, 7.2], ldl: [3.8, 4.8], triglycerides: [1.4, 2.3] },
    regimens: [[treatment('HK-MED-010', oral(10, 'once-daily', 'Tablet', 'Oral daily', 1), null)]],
    treatmentRationale: 'Lipid monitoring and lipid-lowering treatment review.',
    inpatientDays: 0,
  },
};

export interface AllergyRule {
  display: string;
  category: ClinicalAllergy['category'];
  type: ClinicalAllergy['type'];
  reactions: readonly string[];
  severity: Severity;
  minimumAge: number;
  minimumAgeDays?: number;
  excludedMedicationCodes: readonly string[];
  excludedVaccineCodes: readonly VaccineCode[];
}

export const ALLERGY_RULES: Readonly<Record<string, AllergyRule>> = {
  'HK-ALG-001': {
    display: 'Penicillin',
    category: 'medication',
    type: 'allergy',
    reactions: ['urticaria'],
    severity: 'moderate',
    minimumAge: 0,
    excludedMedicationCodes: ['HK-MED-004'],
    excludedVaccineCodes: [],
  },
  'HK-ALG-002': {
    display: 'Peanuts',
    category: 'food',
    type: 'allergy',
    reactions: ['urticaria', 'lip swelling'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-003': {
    display: 'Latex',
    category: 'environment',
    type: 'allergy',
    reactions: ['contact urticaria'],
    severity: 'moderate',
    minimumAge: 0,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-004': {
    display: 'Pollen',
    category: 'environment',
    type: 'allergy',
    reactions: ['sneezing', 'itchy eyes'],
    severity: 'mild',
    minimumAge: 2,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-005': {
    display: 'Shellfish',
    category: 'food',
    type: 'allergy',
    reactions: ['urticaria'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-006': {
    display: 'Lactose',
    category: 'food',
    type: 'intolerance',
    reactions: ['abdominal bloating', 'diarrhea'],
    severity: 'mild',
    minimumAge: 4,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-007': {
    display: 'Ibuprofen',
    category: 'medication',
    type: 'intolerance',
    reactions: ['epigastric discomfort'],
    severity: 'mild',
    minimumAge: 1,
    excludedMedicationCodes: ['HK-MED-005'],
    excludedVaccineCodes: [],
  },
  'HK-ALG-008': {
    display: 'Bee venom',
    category: 'environment',
    type: 'allergy',
    reactions: ['generalized urticaria'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-009': {
    display: 'Eggs',
    category: 'food',
    type: 'allergy',
    reactions: ['urticaria'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-ALG-010': {
    display: 'Tree nuts',
    category: 'food',
    type: 'allergy',
    reactions: ['urticaria', 'lip swelling'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: [],
  },
  'HK-CALG-001': {
    display: 'Paracetamol',
    category: 'medication',
    type: 'allergy',
    reactions: ['urticaria'],
    severity: 'moderate',
    minimumAge: 0,
    excludedMedicationCodes: ['HK-MED-003'],
    excludedVaccineCodes: [],
  },
  'HK-CALG-002': {
    display: 'Cetirizine',
    category: 'medication',
    type: 'allergy',
    reactions: ['urticaria'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: ['HK-MED-008'],
    excludedVaccineCodes: [],
  },
  'HK-CALG-003': {
    display: 'Budesonide',
    category: 'medication',
    type: 'allergy',
    reactions: ['rash'],
    severity: 'moderate',
    minimumAge: 1,
    excludedMedicationCodes: ['HK-CMED-001'],
    excludedVaccineCodes: [],
  },
  'HK-CALG-004': {
    display: 'Previous hepatitis B vaccine reaction',
    category: 'medication',
    type: 'allergy',
    reactions: ['anaphylaxis'],
    severity: 'severe',
    minimumAge: 0,
    minimumAgeDays: 1,
    excludedMedicationCodes: [],
    excludedVaccineCodes: ['hepatitis-b'],
  },
};

export interface LabAnalyteRule {
  display: string;
  unit: string;
  precision: number;
  adult: NumericRange;
  pediatric: NumericRange;
}

// Fixture reference intervals: deliberately method-independent, not clinical thresholds.
export const LAB_ANALYTES: Readonly<Record<LabAnalyteCode, LabAnalyteRule>> = {
  rbc: {
    display: 'Red blood cell count',
    unit: '10^12/L',
    precision: 2,
    adult: [4.1, 5.5],
    pediatric: [3.9, 5.2],
  },
  hemoglobin: {
    display: 'Hemoglobin',
    unit: 'g/dL',
    precision: 1,
    adult: [12, 16.5],
    pediatric: [11.5, 15.5],
  },
  hematocrit: {
    display: 'Hematocrit',
    unit: '%',
    precision: 1,
    adult: [36, 49],
    pediatric: [35, 45],
  },
  wbc: {
    display: 'White blood cell count',
    unit: '10^9/L',
    precision: 1,
    adult: [4, 10.5],
    pediatric: [4.5, 13],
  },
  platelets: {
    display: 'Platelet count',
    unit: '10^9/L',
    precision: 0,
    adult: [150, 400],
    pediatric: [150, 450],
  },
  mcv: {
    display: 'Mean corpuscular volume',
    unit: 'fL',
    precision: 1,
    adult: [80, 100],
    pediatric: [77, 95],
  },
  mch: {
    display: 'Mean corpuscular hemoglobin',
    unit: 'pg',
    precision: 1,
    adult: [27, 33],
    pediatric: [25, 33],
  },
  mchc: {
    display: 'Mean corpuscular hemoglobin concentration',
    unit: 'g/dL',
    precision: 1,
    adult: [32, 36],
    pediatric: [31, 36],
  },
  rdw: {
    display: 'Red cell distribution width',
    unit: '%',
    precision: 1,
    adult: [11.5, 14.5],
    pediatric: [11.5, 14.5],
  },
  glucose: {
    display: 'Glucose',
    unit: 'mmol/L',
    precision: 1,
    adult: [3.9, 5.5],
    pediatric: [3.9, 5.5],
  },
  creatinine: {
    display: 'Creatinine',
    unit: 'µmol/L',
    precision: 0,
    adult: [60, 105],
    pediatric: [35, 80],
  },
  sodium: {
    display: 'Sodium',
    unit: 'mmol/L',
    precision: 0,
    adult: [135, 145],
    pediatric: [135, 145],
  },
  potassium: {
    display: 'Potassium',
    unit: 'mmol/L',
    precision: 1,
    adult: [3.5, 5.1],
    pediatric: [3.5, 5.1],
  },
  chloride: {
    display: 'Chloride',
    unit: 'mmol/L',
    precision: 0,
    adult: [98, 107],
    pediatric: [98, 107],
  },
  bicarbonate: {
    display: 'Bicarbonate',
    unit: 'mmol/L',
    precision: 0,
    adult: [22, 29],
    pediatric: [21, 28],
  },
  calcium: {
    display: 'Total calcium',
    unit: 'mmol/L',
    precision: 2,
    adult: [2.15, 2.55],
    pediatric: [2.2, 2.65],
  },
  urea: { display: 'Urea', unit: 'mmol/L', precision: 1, adult: [2.5, 7.5], pediatric: [2.5, 6.5] },
  alt: {
    display: 'Alanine aminotransferase',
    unit: 'U/L',
    precision: 0,
    adult: [7, 45],
    pediatric: [7, 35],
  },
  ast: {
    display: 'Aspartate aminotransferase',
    unit: 'U/L',
    precision: 0,
    adult: [10, 40],
    pediatric: [15, 45],
  },
  albumin: { display: 'Albumin', unit: 'g/L', precision: 0, adult: [35, 50], pediatric: [35, 50] },
  bilirubin: {
    display: 'Total bilirubin',
    unit: 'µmol/L',
    precision: 0,
    adult: [3, 20],
    pediatric: [3, 20],
  },
  'alkaline-phosphatase': {
    display: 'Alkaline phosphatase',
    unit: 'U/L',
    precision: 0,
    adult: [40, 130],
    pediatric: [100, 350],
  },
  'total-protein': {
    display: 'Total protein',
    unit: 'g/L',
    precision: 0,
    adult: [60, 80],
    pediatric: [60, 80],
  },
  'total-cholesterol': {
    display: 'Total cholesterol',
    unit: 'mmol/L',
    precision: 2,
    adult: [3, 5.2],
    pediatric: [3, 4.4],
  },
  hdl: {
    display: 'HDL cholesterol',
    unit: 'mmol/L',
    precision: 2,
    adult: [1.1, 2],
    pediatric: [1.1, 2],
  },
  ldl: {
    display: 'LDL cholesterol',
    unit: 'mmol/L',
    precision: 2,
    adult: [1.5, 3],
    pediatric: [1.2, 2.8],
  },
  triglycerides: {
    display: 'Triglycerides',
    unit: 'mmol/L',
    precision: 2,
    adult: [0.5, 1.7],
    pediatric: [0.4, 1.1],
  },
  hba1c: {
    display: 'Hemoglobin A1c',
    unit: '%',
    precision: 1,
    adult: [4.5, 5.6],
    pediatric: [4.5, 5.6],
  },
  tsh: {
    display: 'Thyroid stimulating hormone',
    unit: 'mIU/L',
    precision: 2,
    adult: [0.4, 4],
    pediatric: [0.5, 4.5],
  },
  'free-t4': {
    display: 'Free thyroxine',
    unit: 'pmol/L',
    precision: 1,
    adult: [12, 22],
    pediatric: [12, 22],
  },
  ferritin: {
    display: 'Ferritin',
    unit: 'µg/L',
    precision: 0,
    adult: [20, 200],
    pediatric: [15, 100],
  },
  'serum-iron': {
    display: 'Serum iron',
    unit: 'µmol/L',
    precision: 1,
    adult: [10, 30],
    pediatric: [9, 25],
  },
  tibc: {
    display: 'Total iron binding capacity',
    unit: 'µmol/L',
    precision: 0,
    adult: [45, 72],
    pediatric: [45, 75],
  },
  'transferrin-saturation': {
    display: 'Transferrin saturation',
    unit: '%',
    precision: 0,
    adult: [20, 45],
    pediatric: [15, 45],
  },
};

export const LAB_PANELS: Readonly<
  Record<
    LabPanelCode,
    {
      specimen: 'whole-blood' | 'serum' | 'plasma';
      analytes: readonly LabAnalyteCode[];
      minimumAge: number;
    }
  >
> = {
  cbc: {
    specimen: 'whole-blood',
    analytes: ['rbc', 'hemoglobin', 'hematocrit', 'wbc', 'platelets', 'mcv', 'mch', 'mchc', 'rdw'],
    minimumAge: 7,
  },
  metabolic: {
    specimen: 'serum',
    analytes: [
      'glucose',
      'creatinine',
      'urea',
      'sodium',
      'potassium',
      'chloride',
      'bicarbonate',
      'calcium',
      'alt',
      'ast',
      'alkaline-phosphatase',
      'bilirubin',
      'albumin',
      'total-protein',
    ],
    minimumAge: 7,
  },
  lipids: {
    specimen: 'serum',
    analytes: ['total-cholesterol', 'hdl', 'ldl', 'triglycerides'],
    minimumAge: 18,
  },
  glycemic: { specimen: 'whole-blood', analytes: ['hba1c'], minimumAge: 18 },
  thyroid: { specimen: 'serum', analytes: ['tsh', 'free-t4'], minimumAge: 18 },
  iron: {
    specimen: 'serum',
    analytes: ['ferritin', 'serum-iron', 'tibc', 'transferrin-saturation'],
    minimumAge: 18,
  },
};

export const PROCEDURE_RULES: Readonly<
  Record<
    ProcedureCode,
    {
      display: string;
      category: 'diagnostic' | 'therapeutic' | 'surgical' | 'preventive';
      bodySite: string;
      minimumAge: number;
    }
  >
> = {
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
};

export const VACCINE_RULES: Readonly<
  Record<
    VaccineCode,
    {
      display: string;
      route: 'intramuscular' | 'subcutaneous';
      scheduledMonths: readonly number[];
      minimumAgeMonths: number;
      recordedFrom: string;
    }
  >
> = {
  'hepatitis-b': {
    display: 'Hepatitis B vaccine',
    route: 'intramuscular',
    scheduledMonths: [0, 1, 6],
    minimumAgeMonths: 0,
    recordedFrom: '2006-01-01',
  },
  dtap: {
    display: 'Diphtheria, tetanus and acellular pertussis vaccine',
    route: 'intramuscular',
    scheduledMonths: [2, 4, 6, 15, 48],
    minimumAgeMonths: 2,
    recordedFrom: '2006-01-01',
  },
  ipv: {
    display: 'Inactivated poliovirus vaccine',
    route: 'intramuscular',
    scheduledMonths: [2, 4, 6, 48],
    minimumAgeMonths: 2,
    recordedFrom: '2006-01-01',
  },
  mmr: {
    display: 'Measles, mumps and rubella vaccine',
    route: 'subcutaneous',
    scheduledMonths: [12, 48],
    minimumAgeMonths: 12,
    recordedFrom: '2006-01-01',
  },
  tdap: {
    display: 'Tetanus, diphtheria and acellular pertussis booster',
    route: 'intramuscular',
    scheduledMonths: [132],
    minimumAgeMonths: 132,
    recordedFrom: '2006-01-01',
  },
  'influenza-inactivated': {
    display: 'Inactivated seasonal influenza vaccine',
    route: 'intramuscular',
    scheduledMonths: [],
    minimumAgeMonths: 6,
    recordedFrom: '2006-01-01',
  },
};

export const VITAL_DEFINITIONS: Readonly<
  Record<
    VitalCode,
    {
      display: string;
      unit: string;
      precision: number;
      source: keyof VitalTargets | Exclude<keyof PhysicalSnapshot, 'date'>;
    }
  >
> = {
  'HK-OBS-001': { display: 'Heart rate', unit: 'bpm', precision: 0, source: 'heartRate' },
  'HK-OBS-002': {
    display: 'Systolic blood pressure',
    unit: 'mmHg',
    precision: 0,
    source: 'systolic',
  },
  'HK-OBS-003': {
    display: 'Diastolic blood pressure',
    unit: 'mmHg',
    precision: 0,
    source: 'diastolic',
  },
  'HK-OBS-004': { display: 'Body temperature', unit: '°C', precision: 1, source: 'temperature' },
  'HK-OBS-005': {
    display: 'Oxygen saturation',
    unit: '%',
    precision: 0,
    source: 'oxygenSaturation',
  },
  'HK-OBS-006': {
    display: 'Respiratory rate',
    unit: 'breaths/min',
    precision: 0,
    source: 'respiratoryRate',
  },
  'HK-OBS-007': { display: 'Body weight', unit: 'kg', precision: 1, source: 'weightKg' },
  'HK-OBS-008': { display: 'Body height', unit: 'cm', precision: 1, source: 'heightCm' },
  'HK-CVIT-001': { display: 'Body mass index', unit: 'kg/m²', precision: 1, source: 'bmi' },
};

export const LAB_DERIVED_ANALYTES: Readonly<Record<LabPanelCode, readonly LabAnalyteCode[]>> = {
  cbc: ['hematocrit', 'hemoglobin', 'mch'],
  metabolic: [],
  lipids: ['total-cholesterol'],
  glycemic: [],
  thyroid: [],
  iron: ['transferrin-saturation'],
};
