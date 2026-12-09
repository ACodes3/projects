// packages/medmock/src/clinical/export.ts

import type { ClinicalCSVExport, ClinicalPatientRecord } from '../models/clinical.js';

import type { CSVExportOptions, JSONExportOptions } from '../exporters/index.js';

export function exportClinicalPatientJSON(
  record: ClinicalPatientRecord,
  options: JSONExportOptions = {},
): string {
  const pretty = options.pretty === undefined ? true : options.pretty;

  if (typeof pretty !== 'boolean') {
    throw new TypeError('pretty must be a boolean.');
  }

  return JSON.stringify(record, null, pretty ? 2 : 0);
}

function escapeCell(value: unknown, delimiter: string, safe: boolean): string {
  if (value === undefined || value === null) {
    return '';
  }

  let text = typeof value === 'object' ? JSON.stringify(value) : String(value);

  if (safe && typeof value === 'string' && /^(?:\s*[=+\-@]|\s*[\t\r\n])/.test(text)) {
    text = `'${text}`;
  }

  return text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportClinicalPatientCSV(
  record: ClinicalPatientRecord,
  options: CSVExportOptions = {},
): ClinicalCSVExport {
  const delimiter = options.delimiter === undefined ? ',' : options.delimiter;

  const safe = options.spreadsheetSafe === undefined ? true : options.spreadsheetSafe;

  if (delimiter !== ',' && delimiter !== ';' && delimiter !== '\t') {
    throw new RangeError('Unsupported CSV delimiter.');
  }

  if (typeof safe !== 'boolean') {
    throw new TypeError('spreadsheetSafe must be a boolean.');
  }

  function table<T extends object>(
    rows: readonly T[],
    columns: readonly (keyof T & string)[],
  ): string {
    const lines = [columns.join(delimiter)];

    for (const row of rows) {
      lines.push(columns.map((key) => escapeCell(row[key], delimiter, safe)).join(delimiter));
    }

    return `${lines.join('\r\n')}\r\n`;
  }

  const { patient, physicalProfile, familyHistory, socialHistory, timeline } = record;

  const demographics = Object.assign({}, patient, {
    ruleVersion: record.ruleVersion,
    profile: record.profile,
    recordSynthetic: record.synthetic,

    addressLine: patient.address.line,
    city: patient.address.city,
    postalCode: patient.address.postalCode,
    country: patient.address.country,
    countryCode: patient.address.countryCode,
    addressSynthetic: patient.address.synthetic,

    email: patient.contact.email.value,
    emailUse: patient.contact.email.use,
    emailSystem: patient.contact.email.system,
    emailSynthetic: patient.contact.email.synthetic,

    phone: patient.contact.phone.value,
    phoneUse: patient.contact.phone.use,
    phoneSystem: patient.contact.phone.system,
    phoneSynthetic: patient.contact.phone.synthetic,

    contactSynthetic: patient.contact.synthetic,
  });

  return {
    patients: table(
      [demographics],
      [
        'id',
        'givenName',
        'familyName',
        'birthDate',
        'age',
        'administrativeGender',
        'referenceDate',
        'active',
        'addressLine',
        'city',
        'postalCode',
        'country',
        'countryCode',
        'addressSynthetic',
        'email',
        'emailUse',
        'emailSystem',
        'emailSynthetic',
        'phone',
        'phoneUse',
        'phoneSystem',
        'phoneSynthetic',
        'contactSynthetic',
        'ruleVersion',
        'profile',
        'synthetic',
        'recordSynthetic',
      ],
    ),

    physicalProfiles: table(
      [
        Object.assign({}, physicalProfile, {
          baselineDate: physicalProfile.baseline.date,
          heightCm: physicalProfile.baseline.heightCm,
          weightKg: physicalProfile.baseline.weightKg,
          bmi: physicalProfile.baseline.bmi,
        }),
      ],
      ['id', 'patientId', 'baselineDate', 'heightCm', 'weightKg', 'bmi', 'synthetic'],
    ),

    physicalSnapshots: table(
      physicalProfile.snapshots.map((snapshot) =>
        Object.assign({}, snapshot, {
          physicalProfileId: physicalProfile.id,
          patientId: patient.id,
        }),
      ),
      ['physicalProfileId', 'patientId', 'date', 'heightCm', 'weightKg', 'bmi'],
    ),

    encounters: table(record.encounters, [
      'id',
      'patientId',
      'type',
      'status',
      'startDate',
      'endDate',
      'reason',
      'reasons',
      'reasonConditionIds',
      'activeConditionIds',
      'symptoms',
      'outcome',
      'synthetic',
    ]),

    conditions: table(record.conditions, [
      'id',
      'patientId',
      'encounterId',
      'code',
      'codeSystem',
      'display',
      'clinicalStatus',
      'course',
      'phenotype',
      'severity',
      'symptoms',
      'onsetDate',
      'recordedDate',
      'resolvedDate',
      'synthetic',
    ]),

    allergies: table(record.allergies, [
      'id',
      'patientId',
      'code',
      'codeSystem',
      'display',
      'type',
      'category',
      'clinicalStatus',
      'criticality',
      'severity',
      'reactions',
      'excludedMedicationCodes',
      'excludedVaccineCodes',
      'onsetDate',
      'recordedDate',
      'resolvedDate',
      'synthetic',
    ]),

    medications: table(
      record.medications.map((medication) =>
        Object.assign({}, medication, {
          doseAmount: medication.dose.amount,
          doseUnit: medication.dose.unit,
          route: medication.dose.route,
          frequency: medication.dose.frequency,
          maxAdministrationsPerDay: medication.dose.maxAdministrationsPerDay,
          formulation: medication.dose.formulation,
          administration: medication.dose.administration,
        }),
      ),
      [
        'id',
        'patientId',
        'encounterId',
        'conditionId',
        'code',
        'codeSystem',
        'display',
        'status',
        'authoredDate',
        'endDate',
        'doseAmount',
        'doseUnit',
        'route',
        'frequency',
        'maxAdministrationsPerDay',
        'formulation',
        'administration',
        'intendedDurationDays',
        'indication',
        'reviewDate',
        'synthetic',
      ],
    ),

    observations: table(record.observations, [
      'id',
      'patientId',
      'encounterId',
      'measurementSetId',
      'code',
      'codeSystem',
      'display',
      'category',
      'status',
      'value',
      'unit',
      'effectiveDate',
      'measuredAt',
      'synthetic',
    ]),

    laboratoryPanels: table(record.laboratoryPanels, [
      'id',
      'patientId',
      'encounterId',
      'conditionIds',
      'code',
      'collectedAt',
      'reportedAt',
      'specimen',
      'fasting',
      'status',
      'synthetic',
    ]),

    laboratoryResults: table(
      record.laboratoryPanels.flatMap((panel) =>
        panel.results.map((result) =>
          Object.assign({}, result, {
            panelId: panel.id,
            patientId: panel.patientId,
            encounterId: panel.encounterId,

            referenceLow: result.reference.low,
            referenceHigh: result.reference.high,
            referenceUnit: result.reference.unit,
            referencePopulation: result.reference.population,
          }),
        ),
      ),
      [
        'panelId',
        'patientId',
        'encounterId',
        'code',
        'display',
        'value',
        'unit',
        'referenceLow',
        'referenceHigh',
        'referenceUnit',
        'referencePopulation',
        'interpretation',
      ],
    ),

    procedures: table(record.procedures, [
      'id',
      'patientId',
      'encounterId',
      'conditionIds',
      'code',
      'category',
      'display',
      'performedAt',
      'status',
      'outcome',
      'bodySite',
      'anesthesia',
      'complications',
      'synthetic',
    ]),

    immunizations: table(record.immunizations, [
      'id',
      'patientId',
      'encounterId',
      'code',
      'display',
      'administeredAt',
      'ageAtAdministration',
      'ageMonthsAtAdministration',
      'doseNumber',
      'route',
      'site',
      'status',
      'synthetic',
    ]),

    familyHistory: table([familyHistory], ['id', 'patientId', 'recordedDate', 'synthetic']),

    familyHistoryEntries: table(
      familyHistory.entries.map((entry, index) =>
        Object.assign({}, entry, {
          familyHistoryId: familyHistory.id,
          patientId: patient.id,
          entryNumber: index + 1,
        }),
      ),
      [
        'familyHistoryId',
        'patientId',
        'entryNumber',
        'relationship',
        'conditionCode',
        'conditionDisplay',
        'onsetAge',
      ],
    ),

    socialHistory: table(
      [
        Object.assign({}, socialHistory, {
          historicalCigarettesPerDay:
            'historicalCigarettesPerDay' in socialHistory
              ? socialHistory.historicalCigarettesPerDay
              : undefined,

          packYears: 'packYears' in socialHistory ? socialHistory.packYears : undefined,
        }),
      ],
      [
        'id',
        'patientId',
        'recordedDate',
        'smokingStatus',
        'cigarettesPerDay',
        'historicalCigarettesPerDay',
        'smokingYears',
        'packYears',
        'smokingStartedDate',
        'smokingStoppedDate',
        'alcoholUnitsPerWeek',
        'activityMinutesPerWeek',
        'occupation',
        'livingArrangement',
        'synthetic',
      ],
    ),

    clinicalNotes: table(record.clinicalNotes, [
      'id',
      'patientId',
      'encounterId',
      'authoredAt',
      'authorRole',
      'subjective',
      'objective',
      'assessment',
      'plan',
      'conditionIds',
      'medicationIds',
      'observationIds',
      'laboratoryPanelIds',
      'procedureIds',
      'immunizationIds',
      'synthetic',
    ]),

    timelines: table([timeline], ['id', 'patientId', 'startDate', 'endDate', 'synthetic']),

    timelineEvents: table(
      timeline.events.map((event, index) =>
        Object.assign({}, event, {
          timelineId: timeline.id,
          patientId: patient.id,
          sequence: index + 1,
        }),
      ),
      ['timelineId', 'patientId', 'sequence', 'date', 'kind', 'recordId', 'encounterId'],
    ),
  };
}
