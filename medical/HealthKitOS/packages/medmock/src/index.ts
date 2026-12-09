// packages/medmock/src/index.ts

export { MedMock } from './medmock.js';

export { SUPPORTED_LOCALES } from './locales/index.js';

export { ADMINISTRATIVE_GENDERS } from './models/patient.js';

export type { AdministrativeGender, Patient, PatientOptions } from './models/patient.js';

export type { Locale, MedMockOptions } from './models/options.js';

export type { Address, CountryCode } from './models/address.js';

export type { Contact, ContactPoint, ContactSystem, ContactUse } from './models/contact.js';

export { ENCOUNTER_TYPES, ENCOUNTER_STATUSES } from './models/encounter.js';

export type {
  Encounter,
  EncounterOptions,
  EncounterType,
  EncounterStatus,
} from './models/encounter.js';

export { CONDITION_STATUSES } from './models/condition.js';

export type {
  Condition,
  ConditionDefinition,
  ConditionOptions,
  ConditionStatus,
} from './models/condition.js';

export {
  ALLERGY_TYPES,
  ALLERGY_CATEGORIES,
  ALLERGY_STATUSES,
  ALLERGY_CRITICALITIES,
} from './models/allergy.js';

export type {
  Allergy,
  AllergyDefinition,
  AllergyOptions,
  AllergyType,
  AllergyCategory,
  AllergyStatus,
  AllergyCriticality,
} from './models/allergy.js';

export { MEDICATION_STATUSES } from './models/medication.js';

export type {
  Medication,
  MedicationDefinition,
  MedicationOptions,
  MedicationStatus,
} from './models/medication.js';

export { OBSERVATION_CATEGORIES, OBSERVATION_STATUSES } from './models/observation.js';

export type {
  Observation,
  ObservationDefinition,
  ObservationOptions,
  ObservationCategory,
  ObservationStatus,
} from './models/observation.js';

export { MAX_SCENARIO_RECORDS } from './models/scenario.js';

export type { ScenarioDataset, ScenarioOptions } from './models/scenario.js';

export { exportJSON, exportCSV } from './exporters/index.js';

export type { JSONExportOptions, CSVExport, CSVExportOptions } from './exporters/index.js';

export { validateDataset } from './validators/dataset.js';

export type {
  ValidationIssue,
  ValidationIssueCode,
  DatasetValidationReport,
} from './validators/dataset.js';

export type * from './models/clinical.js';

export type { GeneratedSocialHistory } from './clinical/history.js';

export type { GeneratedClinicalPatientRecord } from './clinical/record.js';

export { validateClinicalPatient } from './clinical/validate.js';

export { exportClinicalPatientJSON, exportClinicalPatientCSV } from './clinical/export.js';
