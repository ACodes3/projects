import type { HealthLintEncoding } from '../types/options.js';
import type {
  HealthLintInputOptions,
  HealthLintInputRecord,
  HealthLintInputShape,
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintPreparedInput,
} from '../types/input.js';
import { detectFormat, medmockShape, scenarioCollections } from '../adapters/detect.js';
import { mapMedmockCsv, resolveMedmockCsvOptions } from '../adapters/medmock-csv.js';
import { HealthLintInputError } from './error.js';
import { parseCsv, parseJson, parseNdjson } from './text.js';
import { isJsonObject, pointer, snapshot } from './value.js';

function parseText(
  text: string,
  options: HealthLintInputOptions,
): { value: unknown; encoding: HealthLintEncoding; lines?: number[]; headers?: string[] } {
  const clean = text.startsWith('\ufeff') ? text.slice(1) : text;
  const delimiter = options.csvDelimiter ?? ',';
  if (options.encoding === 'csv' || options.medmockCsv !== undefined)
    return { ...parseCsv(clean, delimiter), encoding: 'csv' };
  if (options.encoding === 'ndjson') return { ...parseNdjson(clean), encoding: 'ndjson' };
  if (options.encoding === 'json') return { ...parseJson(clean), encoding: 'json' };
  try {
    return { ...parseJson(clean), encoding: 'json' };
  } catch {
    // Only attempt NDJSON if multiple nonblank lines begin as JSON objects.
    const lines = clean.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length > 1 && lines.every((line) => line.trimStart().startsWith('{'))) {
      return { ...parseNdjson(clean), encoding: 'ndjson' };
    }
    if (clean.trimStart().startsWith('[') || clean.trimStart().startsWith('{'))
      return { ...parseJson(clean), encoding: 'json' };
    if (lines.length > 1 && (lines[0] ?? '').includes(delimiter)) {
      return { ...parseCsv(clean, delimiter), encoding: 'csv' };
    }
    throw new HealthLintInputError('UNKNOWN_ENCODING', 'Specify JSON, CSV or NDJSON explicitly.');
  }
}

export function prepareHealthLintInput(
  input: unknown,
  options: Readonly<HealthLintInputOptions> = {},
): HealthLintPreparedInput {
  const maxDepth = options.maxDepth ?? 128;
  if (
    !Number.isSafeInteger(maxDepth) ||
    maxDepth < 1 ||
    maxDepth > 256 ||
    (options.format !== undefined &&
      !['auto', 'generic', 'medmock', 'fhir-r4'].includes(options.format)) ||
    (options.encoding !== undefined && !['json', 'csv', 'ndjson'].includes(options.encoding)) ||
    (options.csvDelimiter !== undefined && ![',', ';', '\t'].includes(options.csvDelimiter))
  ) {
    throw new HealthLintInputError('INVALID_OPTIONS', 'Invalid input preparation options.');
  }
  if (typeof input !== 'string' && options.encoding !== undefined) {
    throw new HealthLintInputError('INVALID_OPTIONS', 'Text encoding requires string input.');
  }
  const medmockCsv = resolveMedmockCsvOptions(options.medmockCsv);
  if (
    medmockCsv &&
    (typeof input !== 'string' ||
      (options.encoding !== undefined && options.encoding !== 'csv') ||
      (options.format !== undefined && options.format !== 'auto' && options.format !== 'medmock'))
  ) {
    throw new HealthLintInputError(
      'INVALID_OPTIONS',
      'MedMock CSV mapping requires CSV text and MedMock analysis.',
    );
  }
  const parsed =
    typeof input === 'string'
      ? parseText(input, options)
      : { value: input, encoding: 'object' as const };
  // A preserved Bundle is a complete FHIR document, not a stream of its entries.
  // Only unwrap explicit, single-object NDJSON; keep other streams unchanged.
  const candidate: unknown =
    parsed.encoding === 'ndjson' && Array.isArray(parsed.value) && parsed.value.length === 1
      ? parsed.value[0]
      : undefined;
  const ndjsonBundle =
    (options.format === undefined || options.format === 'auto' || options.format === 'fhir-r4') &&
    typeof candidate === 'object' &&
    candidate !== null &&
    'resourceType' in candidate &&
    candidate.resourceType === 'Bundle';
  const bundleLine = ndjsonBundle && 'lines' in parsed ? parsed.lines?.[0] : undefined;
  const root = snapshot(
    medmockCsv
      ? mapMedmockCsv(
          parsed.value,
          'headers' in parsed ? (parsed.headers ?? []) : [],
          'lines' in parsed ? (parsed.lines ?? []) : [],
          medmockCsv,
        )
      : ndjsonBundle
        ? candidate
        : parsed.value,
    maxDepth,
  );
  if (!isJsonObject(root) && !Array.isArray(root)) {
    throw new HealthLintInputError('INVALID_ROOT', 'Expected a record object or array.');
  }
  const data = root as HealthLintJsonObject | readonly HealthLintJsonValue[];
  const format = medmockCsv
    ? 'medmock'
    : options.format === undefined || options.format === 'auto'
      ? parsed.encoding === 'csv'
        ? 'generic'
        : detectFormat(data)
      : options.format;
  if (parsed.encoding === 'csv' && format !== 'generic' && !medmockCsv) {
    throw new HealthLintInputError(
      'FORMAT_MISMATCH',
      'CSV requires generic analysis until explicit semantic mapping is supplied.',
    );
  }
  let shape: HealthLintInputShape = 'record';
  const records: HealthLintInputRecord[] = [];
  function add(value: HealthLintJsonValue, path: string, line?: number, collection?: string): void {
    records.push(
      Object.freeze({
        value,
        path,
        ...(line === undefined ? {} : { line }),
        ...(collection === undefined ? {} : { collection }),
      }),
    );
  }
  if (Array.isArray(data)) {
    shape = 'array';
    const lines = 'lines' in parsed ? parsed.lines : undefined;
    for (const [index, value] of (data as readonly HealthLintJsonValue[]).entries())
      add(value, pointer('', index), lines?.[index], medmockCsv?.collection);
  } else {
    const object = data as HealthLintJsonObject;
    if (format === 'fhir-r4' && object.resourceType === 'Bundle') {
      shape = 'bundle';
      if (Array.isArray(object.entry)) {
        for (const [index, item] of (object.entry as readonly HealthLintJsonValue[]).entries()) {
          const path = `/entry/${index}`;
          if (isJsonObject(item) && Object.hasOwn(item, 'resource'))
            add(item.resource as HealthLintJsonValue, `${path}/resource`, bundleLine);
          else add(item, path, bundleLine);
        }
      }
    } else if (
      format === 'medmock' &&
      (medmockShape(object) === 'clinical-dataset' || Object.hasOwn(object, 'records'))
    ) {
      shape = 'clinical-dataset';
      if (Array.isArray(object.records)) {
        for (const [index, item] of (object.records as readonly HealthLintJsonValue[]).entries())
          add(item, `/records/${index}`);
      }
    } else if (
      format === 'medmock' &&
      (medmockShape(object) === 'scenario' || Object.hasOwn(object, 'patients'))
    ) {
      shape = 'scenario';
      for (const collection of scenarioCollections) {
        const values = object[collection];
        if (Array.isArray(values)) {
          for (const [index, item] of (values as readonly HealthLintJsonValue[]).entries())
            add(item, `/${collection}/${index}`, undefined, collection);
        }
      }
    } else add(object, '');
  }
  return Object.freeze({
    format,
    encoding: parsed.encoding,
    shape,
    ...(medmockCsv ? { medmockCsv } : {}),
    root: data,
    records: Object.freeze(records),
  });
}
