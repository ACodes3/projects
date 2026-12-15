# FHIR Faker public API reference

Version `0.0.1` · generated R4 subset · ESM / TypeScript. Import public names from
`@healthkitos/fhir-faker`, not internal module paths. The table covers all 169 exported names
(71 runtime exports and 98 type-only exports) from the retained compiled declaration entry point.
Type-only names do not exist at runtime. Linked source files define the authoritative types.
See [usage](USAGE.md) and [architecture](ARCHITECTURE.md) for behavioral contracts.

## Runtime exports

| Name                                     | Declaring source                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| `convertClinicalPatient`                 | [mappers/clinical.ts](../src/mappers/clinical.ts)                       |
| `convertClinicalPopulation`              | [mappers/clinical.ts](../src/mappers/clinical.ts)                       |
| `createBloodPressurePanelConcept`        | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)         |
| `createBundle`                           | [bundles/bundle.ts](../src/bundles/bundle.ts)                           |
| `createBusinessIdentifier`               | [references/identity.ts](../src/references/identity.ts)                 |
| `createComposition`                      | [bundles/bundle.ts](../src/bundles/bundle.ts)                           |
| `createDocumentBundle`                   | [bundles/bundle.ts](../src/bundles/bundle.ts)                           |
| `createFhirFullUrl`                      | [references/reference.ts](../src/references/reference.ts)               |
| `createFhirIdentity`                     | [references/identity.ts](../src/references/identity.ts)                 |
| `createFhirReference`                    | [references/reference.ts](../src/references/reference.ts)               |
| `createInternalConcept`                  | [terminology/concepts.ts](../src/terminology/concepts.ts)               |
| `createInvalidFHIRBundle`                | [fixtures/invalid.ts](../src/fixtures/invalid.ts)                       |
| `createInvalidFHIRDataset`               | [fixtures/invalid.ts](../src/fixtures/invalid.ts)                       |
| `createInvalidFHIRResource`              | [fixtures/invalid.ts](../src/fixtures/invalid.ts)                       |
| `createSyntheticMeta`                    | [references/identity.ts](../src/references/identity.ts)                 |
| `deriveFhirId`                           | [references/identity.ts](../src/references/identity.ts)                 |
| `exportFHIRJSON`                         | [exporters/fhir.ts](../src/exporters/fhir.ts)                           |
| `exportFHIRNDJSON`                       | [exporters/fhir.ts](../src/exporters/fhir.ts)                           |
| `exportFHIRNDJSONByType`                 | [exporters/fhir.ts](../src/exporters/fhir.ts)                           |
| `FHIR_ALLERGY_CLINICAL_SYSTEM`           | [mappers/allergy-intolerance.ts](../src/mappers/allergy-intolerance.ts) |
| `FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION`  | [mappers/document.ts](../src/mappers/document.ts)                       |
| `FHIR_CODE_SYSTEMS`                      | [terminology/systems.ts](../src/terminology/systems.ts)                 |
| `FHIR_CONDITION_CLINICAL_SYSTEM`         | [mappers/condition.ts](../src/mappers/condition.ts)                     |
| `FHIR_DATA_ABSENT_REASON_SYSTEM`         | [mappers/observation.ts](../src/mappers/observation.ts)                 |
| `FHIR_DEFECT_CODES`                      | [fixtures/invalid.ts](../src/fixtures/invalid.ts)                       |
| `FHIR_DIAGNOSTIC_SERVICE_SYSTEM`         | [mappers/laboratory.ts](../src/mappers/laboratory.ts)                   |
| `FHIR_ENCOUNTER_CLASS_SYSTEM`            | [mappers/encounter.ts](../src/mappers/encounter.ts)                     |
| `FHIR_FASTING_STATUS_SYSTEM`             | [mappers/laboratory.ts](../src/mappers/laboratory.ts)                   |
| `FHIR_IDENTITY_VERSION`                  | [references/identity.ts](../src/references/identity.ts)                 |
| `FHIR_OBSERVATION_CATEGORY_SYSTEM`       | [mappers/observation.ts](../src/mappers/observation.ts)                 |
| `FHIR_OBSERVATION_INTERPRETATION_SYSTEM` | [mappers/laboratory.ts](../src/mappers/laboratory.ts)                   |
| `FHIR_R4_VERSION`                        | [terminology/systems.ts](../src/terminology/systems.ts)                 |
| `FHIR_RESOURCE_TYPES`                    | [types/resource.ts](../src/types/resource.ts)                           |
| `FHIR_SYNTHETIC_BASE`                    | [references/identity.ts](../src/references/identity.ts)                 |
| `FHIR_TERMINOLOGY_MAPPING_VERSION`       | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)         |
| `FhirExportError`                        | [exporters/fhir.ts](../src/exporters/fhir.ts)                           |
| `FhirFaker`                              | [fhir-faker.ts](../src/fhir-faker.ts)                                   |
| `FhirIdentityRegistry`                   | [references/registry.ts](../src/references/registry.ts)                 |
| `getInternalCodeSystem`                  | [terminology/systems.ts](../src/terminology/systems.ts)                 |
| `getUcumCode`                            | [terminology/units.ts](../src/terminology/units.ts)                     |
| `getVitalMapping`                        | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)         |
| `HEALTHKITOS_CODE_SYSTEMS`               | [terminology/systems.ts](../src/terminology/systems.ts)                 |
| `HEALTHKITOS_IDENTIFIER_SYSTEM`          | [references/identity.ts](../src/references/identity.ts)                 |
| `HEALTHKITOS_TAG_SYSTEM`                 | [references/identity.ts](../src/references/identity.ts)                 |
| `isFhirLogicalId`                        | [references/identity.ts](../src/references/identity.ts)                 |
| `isFhirResourceType`                     | [references/identity.ts](../src/references/identity.ts)                 |
| `mapAllergyIntolerance`                  | [mappers/allergy-intolerance.ts](../src/mappers/allergy-intolerance.ts) |
| `mapBloodPressure`                       | [mappers/observation.ts](../src/mappers/observation.ts)                 |
| `mapClinicalDocuments`                   | [mappers/document.ts](../src/mappers/document.ts)                       |
| `mapClinicalHistory`                     | [mappers/history.ts](../src/mappers/history.ts)                         |
| `mapClinicalInterventions`               | [mappers/intervention.ts](../src/mappers/intervention.ts)               |
| `mapClinicalLaboratories`                | [mappers/laboratory.ts](../src/mappers/laboratory.ts)                   |
| `mapClinicalNote`                        | [mappers/document.ts](../src/mappers/document.ts)                       |
| `mapClinicalObservations`                | [mappers/observation.ts](../src/mappers/observation.ts)                 |
| `mapCondition`                           | [mappers/condition.ts](../src/mappers/condition.ts)                     |
| `mapEncounter`                           | [mappers/encounter.ts](../src/mappers/encounter.ts)                     |
| `mapFamilyHistory`                       | [mappers/history.ts](../src/mappers/history.ts)                         |
| `mapImmunization`                        | [mappers/intervention.ts](../src/mappers/intervention.ts)               |
| `mapLaboratoryPanel`                     | [mappers/laboratory.ts](../src/mappers/laboratory.ts)                   |
| `mapMedicationRequest`                   | [mappers/medication-request.ts](../src/mappers/medication-request.ts)   |
| `mapObservation`                         | [mappers/observation.ts](../src/mappers/observation.ts)                 |
| `mapPatient`                             | [mappers/patient.ts](../src/mappers/patient.ts)                         |
| `mapProcedure`                           | [mappers/intervention.ts](../src/mappers/intervention.ts)               |
| `mapSocialHistory`                       | [mappers/history.ts](../src/mappers/history.ts)                         |
| `mapVitalMeasurement`                    | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)         |
| `MAX_CLINICAL_POPULATION_SIZE`           | [mappers/clinical.ts](../src/mappers/clinical.ts)                       |
| `resolveBundleReference`                 | [bundles/bundle.ts](../src/bundles/bundle.ts)                           |
| `toFhirQuantity`                         | [terminology/units.ts](../src/terminology/units.ts)                     |
| `validateFHIRBundle`                     | [validation/validate.ts](../src/validation/validate.ts)                 |
| `validateFHIRDataset`                    | [validation/validate.ts](../src/validation/validate.ts)                 |
| `validateFHIRResource`                   | [validation/validate.ts](../src/validation/validate.ts)                 |

## Type-only exports

| Name                              | Declaring source                                                    |
| --------------------------------- | ------------------------------------------------------------------- |
| `FhirAddress`                     | [types/patient.ts](../src/types/patient.ts)                         |
| `FhirAllergyIntolerance`          | [types/allergy-intolerance.ts](../src/types/allergy-intolerance.ts) |
| `FhirAllergyReaction`             | [types/allergy-intolerance.ts](../src/types/allergy-intolerance.ts) |
| `FhirBatchBundleOptions`          | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundle`                      | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleEntry`                 | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleLink`                  | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleMethod`                | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleOptions`               | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleRequest`               | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleSearch`                | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleType`                  | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirBundleValidationOptions`     | [types/validation.ts](../src/types/validation.ts)                   |
| `FhirClinicalConversionOptions`   | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalDocumentResult`      | [mappers/document.ts](../src/mappers/document.ts)                   |
| `FhirClinicalHistoryResult`       | [mappers/history.ts](../src/mappers/history.ts)                     |
| `FhirClinicalInterventionResult`  | [mappers/intervention.ts](../src/mappers/intervention.ts)           |
| `FhirClinicalLaboratoryResult`    | [mappers/laboratory.ts](../src/mappers/laboratory.ts)               |
| `FhirClinicalNoteAttachment`      | [types/document.ts](../src/types/document.ts)                       |
| `FhirClinicalObservationResult`   | [mappers/observation.ts](../src/mappers/observation.ts)             |
| `FhirClinicalPatientOptions`      | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalPatientResult`       | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalPopulationResult`    | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalResource`            | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalSourceCollection`    | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalSourceCoverage`      | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirClinicalTimelineCoverage`    | [types/clinical.ts](../src/types/clinical.ts)                       |
| `FhirCodeableConcept`             | [types/datatypes.ts](../src/types/datatypes.ts)                     |
| `FhirCoding`                      | [types/datatypes.ts](../src/types/datatypes.ts)                     |
| `FhirCollectionBundleOptions`     | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirComposition`                 | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirCompositionOptions`          | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirCompositionSection`          | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirCompositionSectionOptions`   | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirCondition`                   | [types/condition.ts](../src/types/condition.ts)                     |
| `FhirConditionOptions`            | [fhir-faker.ts](../src/fhir-faker.ts)                               |
| `FhirContactPoint`                | [types/patient.ts](../src/types/patient.ts)                         |
| `FhirCreateDocumentBundleOptions` | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirDefectCode`                  | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirDefectManifest`              | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirDefectOptions`               | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirDiagnosticReport`            | [types/laboratory.ts](../src/types/laboratory.ts)                   |
| `FhirDocumentBundleOptions`       | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirDocumentReference`           | [types/document.ts](../src/types/document.ts)                       |
| `FhirDosage`                      | [types/medication-request.ts](../src/types/medication-request.ts)   |
| `FhirEncounter`                   | [types/encounter.ts](../src/types/encounter.ts)                     |
| `FhirExportOptions`               | [types/export.ts](../src/types/export.ts)                           |
| `FhirFakerOptions`                | [models/options.ts](../src/models/options.ts)                       |
| `FhirFamilyHistoryResult`         | [mappers/history.ts](../src/mappers/history.ts)                     |
| `FhirFamilyMemberHistory`         | [types/history.ts](../src/types/history.ts)                         |
| `FhirFixtureJson`                 | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirHistoryCoverage`             | [types/history.ts](../src/types/history.ts)                         |
| `FhirHistoryResource`             | [types/history.ts](../src/types/history.ts)                         |
| `FhirHumanName`                   | [types/patient.ts](../src/types/patient.ts)                         |
| `FhirIdentifier`                  | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirIdentity`                    | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirImmunization`                | [types/intervention.ts](../src/types/intervention.ts)               |
| `FhirInterventionResource`        | [types/intervention.ts](../src/types/intervention.ts)               |
| `FhirInvalidFixtureResult`        | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirInvalidFixtureScope`         | [types/invalid-fixture.ts](../src/types/invalid-fixture.ts)         |
| `FhirJSONExportOptions`           | [types/export.ts](../src/types/export.ts)                           |
| `FhirLabObservation`              | [types/laboratory.ts](../src/types/laboratory.ts)                   |
| `FhirLaboratoryPanelResult`       | [mappers/laboratory.ts](../src/mappers/laboratory.ts)               |
| `FhirLaboratoryResource`          | [types/laboratory.ts](../src/types/laboratory.ts)                   |
| `FhirLabReferenceRange`           | [types/laboratory.ts](../src/types/laboratory.ts)                   |
| `FhirMedicationRequest`           | [types/medication-request.ts](../src/types/medication-request.ts)   |
| `FhirMedicationRequestOptions`    | [fhir-faker.ts](../src/fhir-faker.ts)                               |
| `FhirMeta`                        | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirNarrative`                   | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirNDJSONExportOptions`         | [types/export.ts](../src/types/export.ts)                           |
| `FhirObservation`                 | [types/observation.ts](../src/types/observation.ts)                 |
| `FhirObservationComponent`        | [types/observation.ts](../src/types/observation.ts)                 |
| `FhirObservationOptions`          | [fhir-faker.ts](../src/fhir-faker.ts)                               |
| `FhirPatient`                     | [types/patient.ts](../src/types/patient.ts)                         |
| `FhirPeriod`                      | [types/encounter.ts](../src/types/encounter.ts)                     |
| `FhirProcedure`                   | [types/intervention.ts](../src/types/intervention.ts)               |
| `FhirQuantity`                    | [types/datatypes.ts](../src/types/datatypes.ts)                     |
| `FhirReference`                   | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirReferenceMode`               | [references/reference.ts](../src/references/reference.ts)           |
| `FhirResource`                    | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirResourceType`                | [types/resource.ts](../src/types/resource.ts)                       |
| `FhirSearchEntryMode`             | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirSearchEntryOptions`          | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirSearchsetBundleOptions`      | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirSocialHistoryObservation`    | [types/history.ts](../src/types/history.ts)                         |
| `FhirSocialHistoryResult`         | [mappers/history.ts](../src/mappers/history.ts)                     |
| `FhirSocialHistoryValue`          | [types/history.ts](../src/types/history.ts)                         |
| `FhirSpecimen`                    | [types/laboratory.ts](../src/types/laboratory.ts)                   |
| `FhirTextConcept`                 | [types/condition.ts](../src/types/condition.ts)                     |
| `FhirTransactionBundleOptions`    | [types/bundle.ts](../src/types/bundle.ts)                           |
| `FhirValidationCode`              | [types/validation.ts](../src/types/validation.ts)                   |
| `FhirValidationIssue`             | [types/validation.ts](../src/types/validation.ts)                   |
| `FhirValidationReport`            | [types/validation.ts](../src/types/validation.ts)                   |
| `FhirValidationSeverity`          | [types/validation.ts](../src/types/validation.ts)                   |
| `HealthKitOSCodeSystem`           | [terminology/systems.ts](../src/terminology/systems.ts)             |
| `MappedVitalMeasurement`          | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)     |
| `VitalMapping`                    | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)     |
| `VitalMeasurementInput`           | [terminology/vital-signs.ts](../src/terminology/vital-signs.ts)     |

## Runtime signatures

Signatures below are taken from the compiled declarations. Private class members are omitted.
Constants retain their authoritative declaration in the linked source above.

### convertClinicalPatient

```ts
declare function convertClinicalPatient<T extends ClinicalPatientRecord>(
  source: T,
  options?: FhirClinicalConversionOptions,
): FhirClinicalPatientResult<T>;
```

### convertClinicalPopulation

```ts
declare function convertClinicalPopulation<T extends ClinicalPatientRecord>(
  sources: readonly T[],
  options?: FhirClinicalConversionOptions,
): FhirClinicalPopulationResult<T>;
```

### createBloodPressurePanelConcept

```ts
declare function createBloodPressurePanelConcept(): FhirCodeableConcept;
```

### createBundle

```ts
declare function createBundle<T extends FhirResource>(
  resources: readonly T[],
  options: FhirBundleOptions,
): FhirBundle<T>;
```

### createBusinessIdentifier

```ts
declare function createBusinessIdentifier(sourceId: string): FhirIdentifier;
```

### createComposition

```ts
declare function createComposition(options: FhirCompositionOptions): FhirComposition;
```

### createDocumentBundle

```ts
declare function createDocumentBundle<T extends FhirResource>(
  resources: readonly T[],
  options: FhirCreateDocumentBundleOptions,
): FhirBundle<T | FhirComposition>;
```

### createFhirFullUrl

```ts
declare function createFhirFullUrl(identity: FhirIdentity): string;
```

### createFhirIdentity

```ts
declare function createFhirIdentity<T extends FhirResourceType>(
  resourceType: T,
  id: string,
): FhirIdentity<T>;
```

### createFhirReference

```ts
declare function createFhirReference(
  identity: FhirIdentity,
  mode?: FhirReferenceMode,
): FhirReference;
```

### createInternalConcept

```ts
declare function createInternalConcept(
  sourceSystem: HealthKitOSCodeSystem,
  code: string,
  display?: string,
): FhirCodeableConcept;
```

### createInvalidFHIRBundle

```ts
declare function createInvalidFHIRBundle(
  input: unknown,
  defect: FhirDefectCode,
  options?: FhirDefectOptions,
): FhirInvalidFixtureResult;
```

### createInvalidFHIRDataset

```ts
declare function createInvalidFHIRDataset(
  input: unknown,
  defect: FhirDefectCode,
  options?: FhirDefectOptions,
): FhirInvalidFixtureResult;
```

### createInvalidFHIRResource

```ts
declare function createInvalidFHIRResource(
  input: unknown,
  defect: FhirDefectCode,
  options?: FhirDefectOptions,
): FhirInvalidFixtureResult;
```

### createSyntheticMeta

```ts
declare function createSyntheticMeta(): FhirMeta;
```

### deriveFhirId

```ts
declare function deriveFhirId(namespace: string, ...parts: string[]): string;
```

### exportFHIRJSON

```ts
declare function exportFHIRJSON(input: unknown, options?: FhirJSONExportOptions): string;
```

### exportFHIRNDJSON

```ts
declare function exportFHIRNDJSON(input: unknown, options?: FhirNDJSONExportOptions): string;
```

### exportFHIRNDJSONByType

```ts
declare function exportFHIRNDJSONByType(
  input: unknown,
  options?: FhirNDJSONExportOptions,
): Record<string, string>;
```

### FhirExportError

```ts
declare class FhirExportError extends Error {
  readonly report: FhirValidationReport;
  constructor(report: FhirValidationReport);
}
```

### FhirFaker

```ts
declare class FhirFaker {
  constructor(options: FhirFakerOptions);
  patient(options?: PatientOptions): FhirPatient;
  encounter(patient: FhirPatient, options?: EncounterOptions): FhirEncounter;
  condition(patient: FhirPatient, options?: FhirConditionOptions): FhirCondition;
  allergyIntolerance(patient: FhirPatient, options?: AllergyOptions): FhirAllergyIntolerance;
  medicationRequest(
    patient: FhirPatient,
    options?: FhirMedicationRequestOptions,
  ): FhirMedicationRequest;
  observation(patient: FhirPatient, options?: FhirObservationOptions): FhirObservation;
  clinicalPatient(
    options?: FhirClinicalPatientOptions,
  ): FhirClinicalPatientResult<GeneratedClinicalPatientRecord>;
  clinicalPopulation(
    count: number,
    options?: FhirClinicalPatientOptions,
  ): FhirClinicalPopulationResult<GeneratedClinicalPatientRecord>;
  reset(): void;
}
```

### FhirIdentityRegistry

```ts
declare class FhirIdentityRegistry {
  get size(): number;
  register<T extends FhirResourceType>(
    resourceType: T,
    id: string,
    sourceKeys?: readonly string[],
  ): FhirIdentity<T>;
  resolve(reference: string): FhirIdentity | undefined;
  targets(sourceKey: string): readonly FhirIdentity[];
  entries(): readonly FhirIdentity[];
  /** Snapshot of all source aliases, including one-to-many mappings. */
  sourceEntries(): readonly (readonly [string, readonly FhirIdentity[]])[];
  reference(resourceType: FhirResourceType, id: string, mode?: FhirReferenceMode): FhirReference;
  /** Reject ambiguous source mappings rather than selecting an arbitrary target. */
  referenceForSource(
    sourceKey: string,
    resourceType?: FhirResourceType,
    mode?: FhirReferenceMode,
  ): FhirReference;
}
```

### getInternalCodeSystem

```ts
declare function getInternalCodeSystem(sourceSystem: HealthKitOSCodeSystem): string;
```

### getUcumCode

```ts
declare function getUcumCode(unit: string): string | undefined;
```

### getVitalMapping

```ts
declare function getVitalMapping(code: string): VitalMapping | undefined;
```

### isFhirLogicalId

```ts
declare function isFhirLogicalId(value: unknown): value is string;
```

### isFhirResourceType

```ts
declare function isFhirResourceType(value: unknown): value is FhirResourceType;
```

### mapAllergyIntolerance

```ts
declare function mapAllergyIntolerance(
  source: Allergy | ClinicalAllergy,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirAllergyIntolerance;
```

### mapBloodPressure

```ts
declare function mapBloodPressure(
  systolic: ClinicalVital,
  diastolic: ClinicalVital,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirObservation;
```

### mapClinicalDocuments

```ts
declare function mapClinicalDocuments(
  source: NoteRecord,
  mode?: FhirReferenceMode,
): FhirClinicalDocumentResult;
```

### mapClinicalHistory

```ts
declare function mapClinicalHistory(
  source: ClinicalPatientRecord,
  mode?: FhirReferenceMode,
): FhirClinicalHistoryResult;
```

### mapClinicalInterventions

```ts
declare function mapClinicalInterventions(
  record: Pick<
    ClinicalPatientRecord,
    'patient' | 'encounters' | 'conditions' | 'allergies' | 'procedures' | 'immunizations'
  >,
  mode?: FhirReferenceMode,
): FhirClinicalInterventionResult;
```

### mapClinicalLaboratories

```ts
declare function mapClinicalLaboratories(
  record: Pick<ClinicalPatientRecord, 'patient' | 'encounters' | 'conditions' | 'laboratoryPanels'>,
  mode?: FhirReferenceMode,
): FhirClinicalLaboratoryResult;
```

### mapClinicalNote

```ts
declare function mapClinicalNote(
  note: ClinicalNote,
  source: NoteSource,
  mode?: FhirReferenceMode,
): FhirDocumentReference;
```

### mapClinicalObservations

```ts
declare function mapClinicalObservations(
  record: Pick<
    ClinicalPatientRecord,
    'patient' | 'encounters' | 'observations' | 'physicalProfile'
  >,
  mode?: FhirReferenceMode,
): FhirClinicalObservationResult;
```

### mapCondition

```ts
declare function mapCondition(
  source: Condition | ClinicalCondition,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirCondition;
```

### mapEncounter

```ts
declare function mapEncounter(
  source: Encounter | ClinicalEncounter,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirEncounter;
```

### mapFamilyHistory

```ts
declare function mapFamilyHistory(
  source: ClinicalFamilyHistory,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirFamilyHistoryResult;
```

### mapImmunization

```ts
declare function mapImmunization(
  source: ClinicalImmunization,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirImmunization;
```

### mapLaboratoryPanel

```ts
declare function mapLaboratoryPanel(
  panel: ClinicalLabPanel,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirLaboratoryPanelResult;
```

### mapMedicationRequest

```ts
declare function mapMedicationRequest(
  source: Medication | ClinicalMedication,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirMedicationRequest;
```

### mapObservation

```ts
declare function mapObservation(
  source: Observation,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirObservation;
```

### mapPatient

```ts
declare function mapPatient(source: Patient): FhirPatient;
```

### mapProcedure

```ts
declare function mapProcedure(
  source: ClinicalProcedure,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirProcedure;
```

### mapSocialHistory

```ts
declare function mapSocialHistory(
  source: SocialHistorySource,
  patient: Patient,
  mode?: FhirReferenceMode,
): FhirSocialHistoryResult;
```

### mapVitalMeasurement

```ts
declare function mapVitalMeasurement(input: VitalMeasurementInput): MappedVitalMeasurement;
```

### resolveBundleReference

```ts
declare function resolveBundleReference<T extends FhirResource>(
  bundle: FhirBundle<T>,
  reference: string | FhirReference,
): T | undefined;
```

### toFhirQuantity

```ts
declare function toFhirQuantity(value: number, unit: string): FhirQuantity;
```

### validateFHIRBundle

```ts
declare function validateFHIRBundle(
  input: unknown,
  options?: FhirBundleValidationOptions,
): FhirValidationReport;
```

### validateFHIRDataset

```ts
declare function validateFHIRDataset(input: unknown): FhirValidationReport;
```

### validateFHIRResource

```ts
declare function validateFHIRResource(input: unknown): FhirValidationReport;
```

## Options and results

| Contract                        | Meaning                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `FhirFakerOptions`              | Required `seed` and `referenceDate`; optional `locale` defaults to `en` (also supports `sl`).                                                          |
| `FhirClinicalPatientOptions`    | MedMock clinical profile, age/history, condition/allergy selection, immunization and visit options; optional administrative gender and reference mode. |
| `FhirClinicalConversionOptions` | `referenceMode: 'relative'` (default) or `'absolute'`.                                                                                                 |
| `FhirClinicalPatientResult`     | `synthetic`, `referenceMode`, `patient`, `resources`, `registry`, `source`, `coverage`, `timeline`.                                                    |
| `FhirClinicalPopulationResult`  | `synthetic`, `referenceMode`, per-patient `patients`, flattened `resources`, combined `registry`.                                                      |
| `FhirBundleOptions`             | Discriminated union of collection, transaction, batch, searchset and document options; explicit Bundle `id`.                                           |
| `FhirBundleValidationOptions`   | Optional `existingTargets` identity declarations for batch dependencies.                                                                               |
| `FhirValidationReport`          | `valid`, `scope`, `issues`, `errorCount`, `warningCount`, `resourceCount`, `referenceCount`.                                                           |
| `FhirDefectOptions`             | Optional explicit `target` identity, plus batch `existingTargets`.                                                                                     |
| `FhirInvalidFixtureResult`      | `fixture`, `manifest`, `baseline`, `validation`; fixture intentionally not typed as valid FHIR.                                                        |
| `FhirJSONExportOptions`         | `pretty` (default false), `allowInvalid` (default false), batch `existingTargets`.                                                                     |
| `FhirNDJSONExportOptions`       | `bundleMode` (`preserve` by default, or `entries`), `allowInvalid`, batch `existingTargets`.                                                           |

Clinical profiles are `general`, `healthy`, `chronic-care` and `acute-care`. The population limit is
`MAX_CLINICAL_POPULATION_SIZE` (1,000). Clinical options inherit the MedMock rules described in the
[clinical engine specification](../../../specs/algorithms/clinical-engine.md).
The [Bundle specification](../../../specs/algorithms/fhir-bundles.md) defines required per-workflow
options, and the [invalid fixture specification](../../../specs/algorithms/fhir-invalid-fixtures.md)
contains all 25 defect codes and applicability constraints.

## Results and error contracts

- Clinical results contain resource arrays and sidecars; serialize `.resources`, not the registry.
- Resource validation checks syntax and structure; datasets enforce closed graphs; Bundle validation
  follows workflow-specific policies. Reports include severity, code, path, message and optional resource identity.
- Fixture injection throws on invalid baselines, incompatible targets or missing predicted diagnostics.
- Export validation failures throw `FhirExportError` with `.report`; malformed JSON and invalid options
  may throw `TypeError`. `allowInvalid` never permits non-JSON data.
- Generation and conversion reject unsupported inputs instead of rewriting conflicting identities.
- `FhirFaker.reset()` restores seeded state and clears independent fixture identity tracking.
