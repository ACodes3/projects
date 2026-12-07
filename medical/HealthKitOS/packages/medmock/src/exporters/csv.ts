import type { ScenarioDataset } from '../models/scenario.js';

export interface CSVExportOptions {
  delimiter?: ',' | ';' | '\t';
  spreadsheetSafe?: boolean;
}

export interface CSVExport {
  patients: string;
  encounters: string;
  conditions: string;
  allergies: string;
  medications: string;
  observations: string;
}

const PATIENT_COLUMNS = [
  'id',
  'givenName',
  'familyName',
  'birthDate',
  'age',
  'administrativeGender',
  'referenceDate',
  'active',
  'address',
  'contact',
  'synthetic',
] as const;

const ENCOUNTER_COLUMNS = [
  'id',
  'patientId',
  'type',
  'status',
  'startDate',
  'endDate',
  'synthetic',
] as const;

const CONDITION_COLUMNS = [
  'id',
  'patientId',
  'encounterId',
  'code',
  'codeSystem',
  'display',
  'clinicalStatus',
  'onsetDate',
  'recordedDate',
  'resolvedDate',
  'synthetic',
] as const;

const ALLERGY_COLUMNS = [
  'id',
  'patientId',
  'code',
  'codeSystem',
  'display',
  'type',
  'category',
  'clinicalStatus',
  'criticality',
  'onsetDate',
  'recordedDate',
  'resolvedDate',
  'synthetic',
] as const;

const MEDICATION_COLUMNS = [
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
  'synthetic',
] as const;

const OBSERVATION_COLUMNS = [
  'id',
  'patientId',
  'encounterId',
  'code',
  'codeSystem',
  'display',
  'category',
  'status',
  'value',
  'unit',
  'effectiveDate',
  'synthetic',
] as const;

function escapeCell(value: unknown, delimiter: string, spreadsheetSafe: boolean): string {
  if (value === undefined || value === null) {
    return '';
  }

  let text: string;

  if (typeof value === 'string') {
    text = value;

    if (spreadsheetSafe && /^(?:\s*[=+\-@]|\s*[\t\r\n])/.test(text)) {
      text = `'${text}`;
    }
  } else if (typeof value === 'object') {
    text = JSON.stringify(value);
  } else {
    text = String(value);
  }

  if (
    text.includes(delimiter) ||
    text.includes('"') ||
    text.includes('\r') ||
    text.includes('\n')
  ) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function serializeTable<T extends object>(
  records: readonly T[],
  columns: readonly (keyof T & string)[],
  delimiter: string,
  spreadsheetSafe: boolean,
): string {
  const rows = [columns.join(delimiter)];

  for (const record of records) {
    const row = columns
      .map((column) => escapeCell(record[column], delimiter, spreadsheetSafe))
      .join(delimiter);

    rows.push(row);
  }

  return `${rows.join('\r\n')}\r\n`;
}

export function exportCSV(dataset: ScenarioDataset, options: CSVExportOptions = {}): CSVExport {
  const delimiter = options.delimiter ?? ',';
  const spreadsheetSafe = options.spreadsheetSafe ?? true;

  if (delimiter !== ',' && delimiter !== ';' && delimiter !== '\t') {
    throw new RangeError('Unsupported CSV delimiter.');
  }

  if (typeof spreadsheetSafe !== 'boolean') {
    throw new TypeError('spreadsheetSafe must be a boolean.');
  }

  return {
    patients: serializeTable(dataset.patients, PATIENT_COLUMNS, delimiter, spreadsheetSafe),
    encounters: serializeTable(dataset.encounters, ENCOUNTER_COLUMNS, delimiter, spreadsheetSafe),
    conditions: serializeTable(dataset.conditions, CONDITION_COLUMNS, delimiter, spreadsheetSafe),
    allergies: serializeTable(dataset.allergies, ALLERGY_COLUMNS, delimiter, spreadsheetSafe),
    medications: serializeTable(
      dataset.medications,
      MEDICATION_COLUMNS,
      delimiter,
      spreadsheetSafe,
    ),
    observations: serializeTable(
      dataset.observations,
      OBSERVATION_COLUMNS,
      delimiter,
      spreadsheetSafe,
    ),
  };
}
