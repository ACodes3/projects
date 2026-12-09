import type { Address } from './address.js';
import type { Allergy } from './allergy.js';
import type { Condition } from './condition.js';
import type { Contact } from './contact.js';
import type { Encounter } from './encounter.js';
import type { Medication } from './medication.js';
import type { Observation } from './observation.js';
import type { Patient } from './patient.js';

export type ClinicalConditionCode =
  | 'HK-CON-001'
  | 'HK-CON-002'
  | 'HK-CON-003'
  | 'HK-CON-004'
  | 'HK-CON-005'
  | 'HK-CON-006'
  | 'HK-CON-007'
  | 'HK-CON-008'
  | 'HK-CON-009'
  | 'HK-CON-010'
  | 'HK-CCON-001'
  | 'HK-CCON-002';

export type ClinicalMedicationCode =
  | 'HK-MED-001'
  | 'HK-MED-002'
  | 'HK-MED-003'
  | 'HK-MED-005'
  | 'HK-MED-006'
  | 'HK-MED-007'
  | 'HK-MED-008'
  | 'HK-MED-009'
  | 'HK-MED-010'
  | 'HK-CMED-001'
  | 'HK-CMED-002';

export type VitalCode =
  | 'HK-OBS-001'
  | 'HK-OBS-002'
  | 'HK-OBS-003'
  | 'HK-OBS-004'
  | 'HK-OBS-005'
  | 'HK-OBS-006'
  | 'HK-OBS-007'
  | 'HK-OBS-008'
  | 'HK-CVIT-001';
export type LabPanelCode = 'cbc' | 'metabolic' | 'lipids' | 'glycemic' | 'thyroid' | 'iron';
export type LabAnalyteCode =
  | 'hemoglobin'
  | 'hematocrit'
  | 'wbc'
  | 'platelets'
  | 'mcv'
  | 'glucose'
  | 'creatinine'
  | 'sodium'
  | 'potassium'
  | 'alt'
  | 'ast'
  | 'albumin'
  | 'total-cholesterol'
  | 'hdl'
  | 'ldl'
  | 'triglycerides'
  | 'hba1c'
  | 'tsh'
  | 'free-t4'
  | 'ferritin'
  | 'rbc'
  | 'mch'
  | 'mchc'
  | 'rdw'
  | 'chloride'
  | 'bicarbonate'
  | 'calcium'
  | 'urea'
  | 'bilirubin'
  | 'alkaline-phosphatase'
  | 'total-protein'
  | 'serum-iron'
  | 'tibc'
  | 'transferrin-saturation';
export type ProcedureCode =
  | 'blood-draw'
  | 'bp-assessment'
  | 'spirometry'
  | 'foot-exam'
  | 'joint-assessment'
  | 'physiotherapy-assessment'
  | 'neurological-exam'
  | 'abdominal-exam'
  | 'nasal-exam'
  | 'respiratory-exam'
  | 'immunization-administration'
  | 'appendectomy';
export type VaccineCode = 'influenza-inactivated' | 'hepatitis-b' | 'mmr' | 'dtap' | 'tdap' | 'ipv';
export type DiseaseCourse = 'acute' | 'chronic' | 'episodic';
export type Severity = 'mild' | 'moderate' | 'severe';
export type ClinicalProfile = 'general' | 'healthy' | 'chronic-care' | 'acute-care';
export type SmokingStatus = 'never' | 'former' | 'current';
export type EncounterReason =
  | 'routine-review'
  | 'new-diagnosis'
  | 'condition-follow-up'
  | 'acute-illness'
  | 'recovery-review'
  | 'vaccination';

export interface SyntheticPatientRecord extends Patient {
  address: Address;
  contact: Contact;
}

export interface ClinicalEntity {
  id: string;
  patientId: string;
  synthetic: true;
}

export interface PhysicalSnapshot {
  date: string;
  heightCm: number;
  weightKg: number;
  bmi: number;
}

export interface PhysicalProfile extends ClinicalEntity {
  baseline: PhysicalSnapshot;
  snapshots: PhysicalSnapshot[];
}

export interface ClinicalCondition extends Condition {
  code: ClinicalConditionCode;
  course: DiseaseCourse;
  phenotype: string;
  severity: Severity;
  symptoms: string[];
}

export interface ClinicalAllergy extends Allergy {
  reactions: string[];
  severity: Severity;
  excludedMedicationCodes: string[];
  excludedVaccineCodes: VaccineCode[];
}

export interface DoseInstruction {
  amount: number;
  unit: 'mg' | 'microgram' | 'puff';
  route: 'oral' | 'inhalation';
  frequency: 'once-daily' | 'twice-daily' | 'as-needed';
  maxAdministrationsPerDay: number;
  formulation: string;
  administration: string;
}

export interface ClinicalMedication extends Medication {
  code: ClinicalMedicationCode;
  conditionId: string;
  encounterId: string;
  dose: DoseInstruction;
  intendedDurationDays: number | null;
  indication: string;
  reviewDate: string | null;
}

export interface ClinicalEncounter extends Encounter {
  endDate: string;
  status: 'finished';
  reason: EncounterReason;
  reasons: EncounterReason[];
  reasonConditionIds: string[];
  activeConditionIds: string[];
  symptoms: string[];
  outcome: 'reviewed' | 'treatment-initiated' | 'recovered' | 'vaccinated' | 'procedure-completed';
}

export interface ClinicalVital extends Observation {
  code: VitalCode;
  category: 'vital-signs';
  encounterId: string;
  measurementSetId: string;
  measuredAt: string;
}

export interface ReferenceInterval {
  low: number;
  high: number;
  unit: string;
  population: 'synthetic-adult' | 'synthetic-pediatric';
}

export interface LabResult {
  code: LabAnalyteCode;
  display: string;
  value: number;
  unit: string;
  reference: ReferenceInterval;
  interpretation: 'low' | 'within-range' | 'high';
}

export interface ClinicalLabPanel extends ClinicalEntity {
  encounterId: string;
  conditionIds: string[];
  code: LabPanelCode;
  collectedAt: string;
  reportedAt: string;
  specimen: 'whole-blood' | 'serum' | 'plasma';
  fasting: boolean;
  status: 'final';
  results: LabResult[];
}

export interface ClinicalProcedure extends ClinicalEntity {
  encounterId: string;
  conditionIds: string[];
  code: ProcedureCode;
  category: 'diagnostic' | 'therapeutic' | 'surgical' | 'preventive';
  display: string;
  performedAt: string;
  status: 'completed';
  outcome: string;
  bodySite: string;
  anesthesia: 'none' | 'local' | 'general';
  complications: string[];
}

export interface ClinicalImmunization extends ClinicalEntity {
  encounterId: string;
  code: VaccineCode;
  display: string;
  administeredAt: string;
  ageAtAdministration: number;
  ageMonthsAtAdministration: number;
  doseNumber: number;
  route: 'intramuscular' | 'subcutaneous';
  site: 'deltoid' | 'anterolateral-thigh';
  status: 'completed';
}

export interface FamilyHistoryEntry {
  relationship: 'mother' | 'father' | 'sibling' | 'maternal-grandparent' | 'paternal-grandparent';
  conditionCode: ClinicalConditionCode;
  conditionDisplay: string;
  onsetAge: number;
}

export interface ClinicalFamilyHistory extends ClinicalEntity {
  recordedDate: string;
  entries: FamilyHistoryEntry[];
}

export interface ClinicalSocialHistory extends ClinicalEntity {
  recordedDate: string;
  smokingStatus: SmokingStatus;
  cigarettesPerDay: number;
  smokingYears: number;
  smokingStartedDate: string | null;
  smokingStoppedDate: string | null;
  alcoholUnitsPerWeek: number;
  activityMinutesPerWeek: number;
  occupation: string;
  livingArrangement: 'with-family' | 'alone' | 'shared-household' | 'assisted-living';
}

export interface ClinicalNote extends ClinicalEntity {
  encounterId: string;
  authoredAt: string;
  authorRole: 'physician' | 'nurse';
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  conditionIds: string[];
  medicationIds: string[];
  observationIds: string[];
  laboratoryPanelIds: string[];
  procedureIds: string[];
  immunizationIds: string[];
}

export type ClinicalTimelineEventKind =
  | 'encounter'
  | 'encounter-end'
  | 'condition-onset'
  | 'condition-recorded'
  | 'condition-resolved'
  | 'allergy-onset'
  | 'allergy-recorded'
  | 'allergy-resolved'
  | 'medication-start'
  | 'medication-end'
  | 'vital-signs'
  | 'laboratory-panel'
  | 'laboratory-reported'
  | 'procedure'
  | 'immunization'
  | 'clinical-note'
  | 'family-history'
  | 'social-history'
  | 'physical-profile';

export interface ClinicalTimelineEvent {
  date: string;
  kind: ClinicalTimelineEventKind;
  recordId: string;
  encounterId?: string;
}

export interface ClinicalTimeline extends ClinicalEntity {
  startDate: string;
  endDate: string;
  events: ClinicalTimelineEvent[];
}

export interface ClinicalPatientRecord {
  patient: SyntheticPatientRecord;
  ruleVersion: string;
  profile: ClinicalProfile;
  physicalProfile: PhysicalProfile;
  conditions: ClinicalCondition[];
  allergies: ClinicalAllergy[];
  medications: ClinicalMedication[];
  encounters: ClinicalEncounter[];
  observations: ClinicalVital[];
  laboratoryPanels: ClinicalLabPanel[];
  procedures: ClinicalProcedure[];
  immunizations: ClinicalImmunization[];
  familyHistory: ClinicalFamilyHistory;
  socialHistory: ClinicalSocialHistory;
  clinicalNotes: ClinicalNote[];
  timeline: ClinicalTimeline;
  synthetic: true;
}

export interface ClinicalDataset {
  records: ClinicalPatientRecord[];
  synthetic: true;
}

export interface ClinicalRecordOptions {
  profile?: ClinicalProfile;
  allergyCodes?: readonly string[];
  minAge?: number;
  maxAge?: number;
  historyDays?: number;
  conditionCodes?: readonly ClinicalConditionCode[];
  maxConditions?: number;
  includeImmunizations?: boolean;
  routineVisitIntervalDays?: number;
}

export interface ClinicalScenarioOptions extends ClinicalRecordOptions {
  patientCount: number;
}

export type ClinicalValidationIssueCode =
  | 'INVALID_STRUCTURE'
  | 'DUPLICATE_ID'
  | 'MISSING_REFERENCE'
  | 'PATIENT_MISMATCH'
  | 'INVALID_DATE'
  | 'INVALID_CHRONOLOGY'
  | 'AGE_MISMATCH'
  | 'INVALID_VALUE'
  | 'CATALOG_MISMATCH'
  | 'PHYSICAL_MISMATCH'
  | 'MEDICATION_INDICATION_MISMATCH'
  | 'ALLERGY_CONFLICT'
  | 'VACCINE_AGE_MISMATCH'
  | 'VITAL_PAIR_MISMATCH'
  | 'LAB_CORRELATION_MISMATCH'
  | 'NOTE_REFERENCE_MISMATCH'
  | 'TIMELINE_MISMATCH'
  | 'RECORD_COMPLETENESS'
  | 'OVERLAPPING_ENCOUNTER';

export interface ClinicalValidationIssue {
  code: ClinicalValidationIssueCode;
  collection: keyof ClinicalCSVExport;
  recordId: string;
  field: string;
  message: string;
}

export interface ClinicalValidationReport {
  valid: boolean;
  issues: ClinicalValidationIssue[];
}

export interface ClinicalCSVExport {
  patients: string;
  physicalProfiles: string;
  physicalSnapshots: string;
  encounters: string;
  conditions: string;
  allergies: string;
  medications: string;
  observations: string;
  laboratoryPanels: string;
  laboratoryResults: string;
  procedures: string;
  immunizations: string;
  familyHistory: string;
  familyHistoryEntries: string;
  socialHistory: string;
  clinicalNotes: string;
  timelines: string;
  timelineEvents: string;
}

export interface ClinicalPlanningInput {
  patient: Patient;
  baseline: PhysicalSnapshot;
  allergies: readonly ClinicalAllergy[];
  familyHistory: ClinicalFamilyHistory;
  socialHistory: ClinicalSocialHistory;
  options?: ClinicalRecordOptions;
}

export interface PlannedTreatment {
  conditionId: string;
  medicationCode: ClinicalMedicationCode;
  encounterId: string;
  startDate: string;
  endDate: string | null;
  intendedDurationDays: number | null;
  dose: DoseInstruction;
}

export interface PlannedImmunization {
  code: VaccineCode;
  date: string;
  doseNumber: number;
}

export type NumericRange = readonly [number, number];

export interface VitalTargets {
  heartRate: NumericRange;
  systolic: NumericRange;
  diastolic: NumericRange;
  temperature: NumericRange;
  oxygenSaturation: NumericRange;
  respiratoryRate: NumericRange;
}

export interface LabAnalyteTarget {
  code: LabAnalyteCode;
  display: string;
  unit: string;
  precision: number;
  reference: ReferenceInterval;
  generationRange: NumericRange;
}

export interface PlannedLabPanel {
  code: LabPanelCode;
  date: string;
  specimen: ClinicalLabPanel['specimen'];
  fasting: boolean;
  conditionIds: string[];
  analytes: LabAnalyteTarget[];
}

export interface TreatmentDecision {
  conditionId: string;
  status: 'initiated' | 'not-indicated' | 'deferred';
  reason: string;
}

export interface PlannedVitalMeasurement {
  physical: PhysicalSnapshot;
  targets: VitalTargets;
}

export interface PlannedProcedure {
  code: ProcedureCode;
  date: string;
  conditionIds: string[];
}

export interface PlannedClinicalVisit {
  encounter: ClinicalEncounter;
  measurements: PlannedVitalMeasurement[];
  labPanels: PlannedLabPanel[];
  procedures: PlannedProcedure[];
  immunizations: PlannedImmunization[];
  treatmentDecisions: TreatmentDecision[];
  latexPrecautions: boolean;
}

export interface ClinicalPlan {
  ruleVersion: string;
  profile: ClinicalProfile;
  patientId: string;
  startDate: string;
  endDate: string;
  conditions: ClinicalCondition[];
  physicalProfile: PhysicalProfile;
  visits: PlannedClinicalVisit[];
  treatments: PlannedTreatment[];
  timeline: ClinicalTimeline;
  synthetic: true;
}
