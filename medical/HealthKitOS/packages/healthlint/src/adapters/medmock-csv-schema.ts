import type {
  HealthLintMedMockCsvCollection,
  HealthLintMedMockCsvOptions,
} from '../types/input.js';

// Snapshot of MedMock's two CSV exporters. Keep this catalog independent of MedMock.
// A CSV table is a projection, never a complete patient graph.
type CellKind = 'text' | 'number' | 'boolean' | 'object' | 'strings';
type Presence = 'required' | 'optional' | 'nullable';
export interface MedMockCsvColumn {
  readonly name: string;
  readonly path: readonly string[];
  readonly kind: CellKind;
  readonly presence: Presence;
}
interface ColumnOptions {
  numbers?: string;
  booleans?: string;
  objects?: string;
  arrays?: string;
  optional?: string;
  nullable?: string;
  paths?: Readonly<Record<string, string>>;
}
function words(value?: string): readonly string[] {
  return value === undefined ? [] : value.split(' ');
}
function table(names: string, options: ColumnOptions = {}): readonly MedMockCsvColumn[] {
  const numbers = words(options.numbers);
  const booleans = words(options.booleans);
  const objects = words(options.objects);
  const arrays = words(options.arrays);
  const optional = words(options.optional);
  const nullable = words(options.nullable);
  return Object.freeze(
    words(names).map((name): MedMockCsvColumn =>
      Object.freeze({
        name,
        path: Object.freeze((options.paths?.[name] ?? name).split('.')),
        kind: numbers.includes(name)
          ? 'number'
          : booleans.includes(name)
            ? 'boolean'
            : objects.includes(name)
              ? 'object'
              : arrays.includes(name)
                ? 'strings'
                : 'text',
        presence: optional.includes(name)
          ? 'optional'
          : nullable.includes(name)
            ? 'nullable'
            : 'required',
      }),
    ),
  );
}
const scenario = Object.freeze({
  patients: table(
    'id givenName familyName birthDate age administrativeGender referenceDate active address contact synthetic',
    {
      numbers: 'age',
      booleans: 'active synthetic',
      objects: 'address contact',
      optional: 'address contact',
    },
  ),
  encounters: table('id patientId type status startDate endDate synthetic', {
    booleans: 'synthetic',
    optional: 'endDate',
  }),
  conditions: table(
    'id patientId encounterId code codeSystem display clinicalStatus onsetDate recordedDate resolvedDate synthetic',
    {
      booleans: 'synthetic',
      optional: 'encounterId resolvedDate',
    },
  ),
  allergies: table(
    'id patientId code codeSystem display type category clinicalStatus criticality onsetDate recordedDate resolvedDate synthetic',
    {
      booleans: 'synthetic',
      optional: 'resolvedDate',
    },
  ),
  medications: table(
    'id patientId encounterId conditionId code codeSystem display status authoredDate endDate synthetic',
    {
      booleans: 'synthetic',
      optional: 'encounterId conditionId endDate',
    },
  ),
  observations: table(
    'id patientId encounterId code codeSystem display category status value unit effectiveDate synthetic',
    {
      numbers: 'value',
      booleans: 'synthetic',
      optional: 'encounterId',
    },
  ),
});
const clinical = Object.freeze({
  patients: table(
    'id givenName familyName birthDate age administrativeGender referenceDate active addressLine city postalCode country countryCode addressSynthetic email emailUse emailSystem emailSynthetic phone phoneUse phoneSystem phoneSynthetic contactSynthetic ruleVersion profile synthetic recordSynthetic',
    {
      numbers: 'age',
      booleans:
        'active addressSynthetic emailSynthetic phoneSynthetic contactSynthetic synthetic recordSynthetic',
      arrays: 'addressLine',
      paths: {
        addressLine: 'address.line',
        city: 'address.city',
        postalCode: 'address.postalCode',
        country: 'address.country',
        countryCode: 'address.countryCode',
        addressSynthetic: 'address.synthetic',
        email: 'contact.email.value',
        emailUse: 'contact.email.use',
        emailSystem: 'contact.email.system',
        emailSynthetic: 'contact.email.synthetic',
        phone: 'contact.phone.value',
        phoneUse: 'contact.phone.use',
        phoneSystem: 'contact.phone.system',
        phoneSynthetic: 'contact.phone.synthetic',
        contactSynthetic: 'contact.synthetic',
        ruleVersion: 'recordMetadata.ruleVersion',
        profile: 'recordMetadata.profile',
        recordSynthetic: 'recordMetadata.synthetic',
      },
    },
  ),
  physicalProfiles: table('id patientId baselineDate heightCm weightKg bmi synthetic', {
    numbers: 'heightCm weightKg bmi',
    booleans: 'synthetic',
    paths: {
      baselineDate: 'baseline.date',
      heightCm: 'baseline.heightCm',
      weightKg: 'baseline.weightKg',
      bmi: 'baseline.bmi',
    },
  }),
  physicalSnapshots: table('physicalProfileId patientId date heightCm weightKg bmi', {
    numbers: 'heightCm weightKg bmi',
  }),
  encounters: table(
    'id patientId type status startDate endDate reason reasons reasonConditionIds activeConditionIds symptoms outcome synthetic',
    {
      booleans: 'synthetic',
      arrays: 'reasons reasonConditionIds activeConditionIds symptoms',
    },
  ),
  conditions: table(
    'id patientId encounterId code codeSystem display clinicalStatus course phenotype severity symptoms onsetDate recordedDate resolvedDate synthetic',
    {
      booleans: 'synthetic',
      arrays: 'symptoms',
      optional: 'encounterId resolvedDate',
    },
  ),
  allergies: table(
    'id patientId code codeSystem display type category clinicalStatus criticality severity reactions excludedMedicationCodes excludedVaccineCodes onsetDate recordedDate resolvedDate synthetic',
    {
      booleans: 'synthetic',
      arrays: 'reactions excludedMedicationCodes excludedVaccineCodes',
      optional: 'resolvedDate',
    },
  ),
  medications: table(
    'id patientId encounterId conditionId code codeSystem display status authoredDate endDate doseAmount doseUnit route frequency maxAdministrationsPerDay formulation administration intendedDurationDays indication reviewDate synthetic',
    {
      numbers: 'doseAmount maxAdministrationsPerDay intendedDurationDays',
      booleans: 'synthetic',
      optional: 'endDate',
      nullable: 'intendedDurationDays reviewDate',
      paths: {
        doseAmount: 'dose.amount',
        doseUnit: 'dose.unit',
        route: 'dose.route',
        frequency: 'dose.frequency',
        maxAdministrationsPerDay: 'dose.maxAdministrationsPerDay',
        formulation: 'dose.formulation',
        administration: 'dose.administration',
      },
    },
  ),
  observations: table(
    'id patientId encounterId measurementSetId code codeSystem display category status value unit effectiveDate measuredAt synthetic',
    {
      numbers: 'value',
      booleans: 'synthetic',
    },
  ),
  laboratoryPanels: table(
    'id patientId encounterId conditionIds code collectedAt reportedAt specimen fasting status synthetic',
    {
      booleans: 'fasting synthetic',
      arrays: 'conditionIds',
    },
  ),
  laboratoryResults: table(
    'panelId patientId encounterId code display value unit referenceLow referenceHigh referenceUnit referencePopulation interpretation',
    {
      numbers: 'value referenceLow referenceHigh',
      paths: {
        referenceLow: 'reference.low',
        referenceHigh: 'reference.high',
        referenceUnit: 'reference.unit',
        referencePopulation: 'reference.population',
      },
    },
  ),
  procedures: table(
    'id patientId encounterId conditionIds code category display performedAt status outcome bodySite anesthesia complications synthetic',
    {
      booleans: 'synthetic',
      arrays: 'conditionIds complications',
    },
  ),
  immunizations: table(
    'id patientId encounterId code display administeredAt ageAtAdministration ageMonthsAtAdministration doseNumber route site status synthetic',
    {
      numbers: 'ageAtAdministration ageMonthsAtAdministration doseNumber',
      booleans: 'synthetic',
    },
  ),
  familyHistory: table('id patientId recordedDate synthetic', { booleans: 'synthetic' }),
  familyHistoryEntries: table(
    'familyHistoryId patientId entryNumber relationship conditionCode conditionDisplay onsetAge',
    { numbers: 'entryNumber onsetAge' },
  ),
  socialHistory: table(
    'id patientId recordedDate smokingStatus cigarettesPerDay historicalCigarettesPerDay smokingYears packYears smokingStartedDate smokingStoppedDate alcoholUnitsPerWeek activityMinutesPerWeek occupation livingArrangement synthetic',
    {
      numbers:
        'cigarettesPerDay historicalCigarettesPerDay smokingYears packYears alcoholUnitsPerWeek activityMinutesPerWeek',
      booleans: 'synthetic',
      optional: 'historicalCigarettesPerDay packYears',
      nullable: 'smokingStartedDate smokingStoppedDate',
    },
  ),
  clinicalNotes: table(
    'id patientId encounterId authoredAt authorRole subjective objective assessment plan conditionIds medicationIds observationIds laboratoryPanelIds procedureIds immunizationIds synthetic',
    {
      booleans: 'synthetic',
      arrays:
        'conditionIds medicationIds observationIds laboratoryPanelIds procedureIds immunizationIds',
    },
  ),
  timelines: table('id patientId startDate endDate synthetic', { booleans: 'synthetic' }),
  timelineEvents: table('timelineId patientId sequence date kind recordId encounterId', {
    numbers: 'sequence',
    optional: 'encounterId',
  }),
});
const tables: Readonly<
  Record<
    HealthLintMedMockCsvOptions['schema'],
    Readonly<Partial<Record<HealthLintMedMockCsvCollection, readonly MedMockCsvColumn[]>>>
  >
> = Object.freeze({ scenario, clinical });

export function medmockCsvColumns(
  options: Readonly<HealthLintMedMockCsvOptions>,
): readonly MedMockCsvColumn[] | undefined {
  if (!Object.hasOwn(tables, options.schema)) return undefined;
  const entries = tables[options.schema];
  return Object.hasOwn(entries, options.collection) ? entries[options.collection] : undefined;
}
