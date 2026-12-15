export type { FhirFakerOptions } from './models/options.js';

export type { FhirCoding, FhirCodeableConcept, FhirQuantity } from './types/datatypes.js';

export * from './terminology/index.js';

export { FHIR_RESOURCE_TYPES } from './types/resource.js';
export type {
  FhirResourceType,
  FhirIdentifier,
  FhirMeta,
  FhirResource,
  FhirReference,
  FhirIdentity,
} from './types/resource.js';
export * from './references/index.js';
export type { FhirPatient, FhirHumanName, FhirAddress, FhirContactPoint } from './types/patient.js';
export type { FhirEncounter, FhirPeriod } from './types/encounter.js';
export { mapPatient } from './mappers/patient.js';
export { mapEncounter, FHIR_ENCOUNTER_CLASS_SYSTEM } from './mappers/encounter.js';
export { FhirFaker } from './fhir-faker.js';
export type { FhirCondition, FhirTextConcept } from './types/condition.js';
export type { FhirAllergyIntolerance, FhirAllergyReaction } from './types/allergy-intolerance.js';
export type { FhirConditionOptions } from './fhir-faker.js';
export { mapCondition, FHIR_CONDITION_CLINICAL_SYSTEM } from './mappers/condition.js';
export {
  mapAllergyIntolerance,
  FHIR_ALLERGY_CLINICAL_SYSTEM,
} from './mappers/allergy-intolerance.js';

export type { FhirMedicationRequestOptions } from './fhir-faker.js';
export type { FhirMedicationRequest, FhirDosage } from './types/medication-request.js';
export { mapMedicationRequest } from './mappers/medication-request.js';

export type { FhirObservationOptions } from './fhir-faker.js';
export type { FhirObservation, FhirObservationComponent } from './types/observation.js';
export type { FhirClinicalObservationResult } from './mappers/observation.js';
export {
  mapObservation,
  mapBloodPressure,
  mapClinicalObservations,
  FHIR_OBSERVATION_CATEGORY_SYSTEM,
  FHIR_DATA_ABSENT_REASON_SYSTEM,
} from './mappers/observation.js';

export type {
  FhirDiagnosticReport,
  FhirSpecimen,
  FhirLabReferenceRange,
  FhirLabObservation,
  FhirLaboratoryResource,
} from './types/laboratory.js';
export type {
  FhirLaboratoryPanelResult,
  FhirClinicalLaboratoryResult,
} from './mappers/laboratory.js';
export {
  mapLaboratoryPanel,
  mapClinicalLaboratories,
  FHIR_DIAGNOSTIC_SERVICE_SYSTEM,
  FHIR_FASTING_STATUS_SYSTEM,
  FHIR_OBSERVATION_INTERPRETATION_SYSTEM,
} from './mappers/laboratory.js';

export type {
  FhirProcedure,
  FhirImmunization,
  FhirInterventionResource,
} from './types/intervention.js';
export type { FhirClinicalInterventionResult } from './mappers/intervention.js';
export { mapProcedure, mapImmunization, mapClinicalInterventions } from './mappers/intervention.js';

export type {
  FhirFamilyMemberHistory,
  FhirSocialHistoryValue,
  FhirSocialHistoryObservation,
  FhirHistoryResource,
  FhirHistoryCoverage,
} from './types/history.js';
export type {
  FhirFamilyHistoryResult,
  FhirSocialHistoryResult,
  FhirClinicalHistoryResult,
} from './mappers/history.js';
export { mapFamilyHistory, mapSocialHistory, mapClinicalHistory } from './mappers/history.js';

export type { FhirClinicalNoteAttachment, FhirDocumentReference } from './types/document.js';
export type { FhirClinicalDocumentResult } from './mappers/document.js';
export {
  mapClinicalNote,
  mapClinicalDocuments,
  FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION,
} from './mappers/document.js';

export {
  convertClinicalPatient,
  convertClinicalPopulation,
  MAX_CLINICAL_POPULATION_SIZE,
} from './mappers/clinical.js';
export type {
  FhirClinicalResource,
  FhirClinicalConversionOptions,
  FhirClinicalPatientOptions,
  FhirClinicalSourceCollection,
  FhirClinicalSourceCoverage,
  FhirClinicalTimelineCoverage,
  FhirClinicalPatientResult,
  FhirClinicalPopulationResult,
} from './types/clinical.js';

export {
  createBundle,
  createComposition,
  createDocumentBundle,
  resolveBundleReference,
} from './bundles/bundle.js';
export type {
  FhirBundleType,
  FhirBundleMethod,
  FhirSearchEntryMode,
  FhirBundleRequest,
  FhirBundleSearch,
  FhirBundleLink,
  FhirBundleEntry,
  FhirBundle,
  FhirBundleOptions,
  FhirCollectionBundleOptions,
  FhirTransactionBundleOptions,
  FhirBatchBundleOptions,
  FhirSearchEntryOptions,
  FhirSearchsetBundleOptions,
  FhirDocumentBundleOptions,
  FhirNarrative,
  FhirCompositionSection,
  FhirComposition,
  FhirCompositionSectionOptions,
  FhirCompositionOptions,
  FhirCreateDocumentBundleOptions,
} from './types/bundle.js';

export {
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
} from './validation/validate.js';
export type {
  FhirValidationSeverity,
  FhirValidationCode,
  FhirValidationIssue,
  FhirValidationReport,
  FhirBundleValidationOptions,
} from './types/validation.js';

export {
  FHIR_DEFECT_CODES,
  createInvalidFHIRResource,
  createInvalidFHIRDataset,
  createInvalidFHIRBundle,
} from './fixtures/invalid.js';
export type {
  FhirDefectCode,
  FhirInvalidFixtureScope,
  FhirFixtureJson,
  FhirDefectOptions,
  FhirDefectManifest,
  FhirInvalidFixtureResult,
} from './types/invalid-fixture.js';

export {
  exportFHIRJSON,
  exportFHIRNDJSON,
  exportFHIRNDJSONByType,
  FhirExportError,
} from './exporters/fhir.js';
export type {
  FhirExportOptions,
  FhirJSONExportOptions,
  FhirNDJSONExportOptions,
} from './types/export.js';
