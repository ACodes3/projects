import { HealthLintInputError } from '../input/error.js';
import { parseJson } from '../input/text.js';
import { isJsonObject, pointer, snapshot } from '../input/value.js';
import type {
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintMedMockCsvOptions,
  HealthLintPreparedInput,
} from '../types/input.js';
import type { HealthLintCsvLocation } from '../types/diagnostic.js';
import { medmockCsvColumns } from './medmock-csv-schema.js';
import type { MedMockCsvColumn } from './medmock-csv-schema.js';

export function resolveMedmockCsvOptions(
  value: unknown,
): Readonly<HealthLintMedMockCsvOptions> | undefined {
  if (value === undefined) return undefined;
  let copy: HealthLintJsonValue;
  try {
    copy = snapshot(value, 8);
  } catch {
    throw new HealthLintInputError('INVALID_OPTIONS', 'Invalid MedMock CSV mapping options.');
  }
  if (
    !isJsonObject(copy) ||
    Object.keys(copy).some((name) => !['schema', 'collection', 'spreadsheetSafe'].includes(name)) ||
    (copy.schema !== 'scenario' && copy.schema !== 'clinical') ||
    typeof copy.collection !== 'string' ||
    (copy.spreadsheetSafe !== undefined && typeof copy.spreadsheetSafe !== 'boolean')
  ) {
    throw new HealthLintInputError('INVALID_OPTIONS', 'Invalid MedMock CSV mapping options.');
  }
  const options = copy as unknown as Readonly<HealthLintMedMockCsvOptions>;
  if (!medmockCsvColumns(options))
    throw new HealthLintInputError('INVALID_OPTIONS', 'Unknown MedMock CSV schema or collection.');
  return options;
}

function readCell(
  raw: string,
  column: MedMockCsvColumn,
  options: Readonly<HealthLintMedMockCsvOptions>,
  path: string,
  line: number,
): HealthLintJsonValue | undefined {
  function fail(): never {
    throw new HealthLintInputError(
      'INVALID_CSV',
      `Invalid ${column.kind} cell for MedMock CSV column ${column.name}.`,
      path,
      line,
    );
  }
  if (raw === '') return column.presence === 'nullable' ? null : undefined;
  if (column.kind === 'text') {
    // The exporter's apostrophe escape is not generally reversible. Only reverse it
    // when the caller explicitly identifies the exporter policy (default: preserve).
    return options.spreadsheetSafe === true && /^'(?:\s*[=+\-@]|\s*[\t\r\n])/.test(raw)
      ? raw.slice(1)
      : raw;
  }
  if (column.kind === 'number') {
    if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(raw)) return fail();
    const numericValue = Number(raw);
    if (
      !Number.isFinite(numericValue) ||
      (numericValue === 0 && !/^-?0(?:\.0+)?(?:[eE][+-]?\d+)?$/.test(raw))
    )
      return fail();
    return numericValue;
  }
  if (column.kind === 'boolean') {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fail();
  }
  let value: HealthLintJsonValue;
  try {
    // Reject duplicate members and non-JSON data before mapping. The final input
    // snapshot still applies the caller's configured depth to the whole table.
    value = snapshot(parseJson(raw).value, 256);
  } catch {
    return fail();
  }
  if (
    column.kind === 'object'
      ? !isJsonObject(value)
      : !Array.isArray(value) || value.some((item) => typeof item !== 'string')
  )
    return fail();
  return value;
}

export function mapMedmockCsv(
  rows: unknown,
  headers: readonly string[],
  lines: readonly number[],
  options: Readonly<HealthLintMedMockCsvOptions>,
): unknown {
  const columns = medmockCsvColumns(options);
  if (
    !columns ||
    !Array.isArray(rows) ||
    headers.length !== columns.length ||
    columns.some((column) => !headers.includes(column.name))
  ) {
    throw new HealthLintInputError(
      'INVALID_CSV',
      'CSV header does not match the selected MedMock export table.',
      '',
      1,
    );
  }
  return (rows as readonly Record<string, string>[]).map((row, index) => {
    const mapped: Record<string, HealthLintJsonValue> = {};
    for (const column of columns) {
      const raw = row[column.name];
      if (raw === undefined)
        throw new HealthLintInputError(
          'INVALID_CSV',
          'Missing CSV cell.',
          pointer(pointer('', index), column.name),
          lines[index],
        );
      const value = readCell(
        raw,
        column,
        options,
        pointer(pointer('', index), column.name),
        lines[index] ?? index + 2,
      );
      if (value === undefined) continue;
      let target = mapped;
      for (const segment of column.path.slice(0, -1)) {
        const existing = target[segment];
        if (existing === undefined) target[segment] = {};
        target = target[segment] as Record<string, HealthLintJsonValue>;
      }
      const field = column.path[column.path.length - 1];
      if (field !== undefined) target[field] = value;
    }
    return mapped;
  });
}

export function csvColumnPath(column: MedMockCsvColumn, base = ''): string {
  return column.path.reduce((path, field) => pointer(path, field), base);
}
export function csvColumnValue(
  row: HealthLintJsonObject,
  column: MedMockCsvColumn,
): HealthLintJsonValue | undefined {
  let value: HealthLintJsonValue | undefined = row;
  for (const field of column.path)
    value =
      value !== undefined && isJsonObject(value) && Object.hasOwn(value, field)
        ? value[field]
        : undefined;
  return value;
}

export function medmockCsvLocation(
  input: HealthLintPreparedInput,
  path: string,
): HealthLintCsvLocation | undefined {
  if (!input.medmockCsv) return undefined;
  const match = /^\/(0|[1-9]\d*)(?:\/|$)/.exec(path);
  if (!match) return undefined;
  const record = input.records[Number(match[1])];
  if (!record || record.line === undefined) return undefined;
  const relative = path.slice(record.path.length);
  const column = medmockCsvColumns(input.medmockCsv)?.find((item) => {
    const location = csvColumnPath(item);
    return relative === location || relative.startsWith(`${location}/`);
  });
  return { line: record.line, ...(column ? { column: column.name } : {}) };
}
