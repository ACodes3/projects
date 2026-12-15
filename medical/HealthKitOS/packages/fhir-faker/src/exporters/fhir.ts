import { checkJson, record } from '../validation/structure.js';
import {
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
} from '../validation/validate.js';
import type {
  FhirExportOptions,
  FhirJSONExportOptions,
  FhirNDJSONExportOptions,
} from '../types/export.js';
import type { FhirValidationReport } from '../types/validation.js';

export class FhirExportError extends Error {
  constructor(public readonly report: FhirValidationReport) {
    super(`FHIR export rejected: ${report.errorCount} validation error(s).`);
    this.name = 'FhirExportError';
  }
}

function checkOptions(options: FhirExportOptions, extra: string): void {
  if (
    !record(options) ||
    Object.keys(options).some(
      (field) => !['allowInvalid', 'existingTargets', extra].includes(field),
    )
  ) {
    throw new TypeError('Unsupported FHIR export options.');
  }
  if (options.allowInvalid !== undefined && typeof options.allowInvalid !== 'boolean') {
    throw new TypeError('allowInvalid must be boolean.');
  }
  if (options.existingTargets !== undefined && !Array.isArray(options.existingTargets)) {
    throw new TypeError('existingTargets must be an array.');
  }
}

function resourceObject(input: unknown): input is Record<string, unknown> {
  return record(input) && typeof input.resourceType === 'string' && input.resourceType.length > 0;
}

/** Reject own properties JSON.stringify would silently omit, including custom array fields. */
function checkEnumerableData(input: unknown): void {
  if (input === null || typeof input !== 'object') return;
  const array = Array.isArray(input);
  if (array && Object.getPrototypeOf(input) !== Array.prototype) {
    throw new TypeError('Expected an ordinary JSON array.');
  }
  for (const field of Reflect.ownKeys(input)) {
    if (array && field === 'length') continue;
    if (
      typeof field !== 'string' ||
      (array && (!/^(0|[1-9]\d*)$/.test(field) || Number(field) >= input.length))
    ) {
      throw new TypeError('Non-JSON object property.');
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, field);
    if (descriptor === undefined || !descriptor.enumerable || !('value' in descriptor)) {
      throw new TypeError('Non-enumerable or accessor property.');
    }
    checkEnumerableData(descriptor.value);
  }
}

function validate(input: unknown, options: FhirExportOptions): void {
  // Never let JSON.stringify silently discard unsupported values, even in negative fixtures.
  if (!checkJson(input, '$', () => undefined))
    throw new TypeError('Expected plain, finite, non-null JSON data.');
  checkEnumerableData(input);
  const dataset = Array.isArray(input);
  if (dataset ? !input.every(resourceObject) : !resourceObject(input)) {
    throw new TypeError(
      'Expected a FHIR resource, resource array or Bundle, not a result wrapper.',
    );
  }
  const bundle = resourceObject(input) && input.resourceType === 'Bundle';
  if (options.existingTargets !== undefined && (!bundle || input.type !== 'batch')) {
    throw new TypeError('existingTargets applies only to batch Bundles.');
  }
  if (
    dataset &&
    input.some((item: unknown) => resourceObject(item) && item.resourceType === 'Bundle')
  ) {
    throw new TypeError('Dataset arrays must contain non-Bundle resources.');
  }
  const report = bundle
    ? validateFHIRBundle(
        input,
        options.existingTargets === undefined ? {} : { existingTargets: options.existingTargets },
      )
    : dataset
      ? validateFHIRDataset(input)
      : validateFHIRResource(input);
  if (
    !report.valid &&
    (!options.allowInvalid ||
      report.issues.some(
        (issue) => issue.code === 'INVALID_JSON' || issue.path.startsWith('$options'),
      ))
  ) {
    throw new FhirExportError(report);
  }
}

/** Preserve the original JSON envelope and field order. No I/O or mutation. */
export function exportFHIRJSON(input: unknown, options: FhirJSONExportOptions = {}): string {
  checkOptions(options, 'pretty');
  if (options.pretty !== undefined && typeof options.pretty !== 'boolean')
    throw new TypeError('pretty must be boolean.');
  validate(input, options);
  return JSON.stringify(input, undefined, options.pretty === true ? 2 : undefined);
}

/** Compact JSON per line, LF terminated; empty datasets produce the empty string. */
export function exportFHIRNDJSON(input: unknown, options: FhirNDJSONExportOptions = {}): string {
  checkOptions(options, 'bundleMode');
  if (
    options.bundleMode !== undefined &&
    options.bundleMode !== 'preserve' &&
    options.bundleMode !== 'entries'
  )
    throw new TypeError('Invalid bundleMode.');
  validate(input, options);
  return ndjsonResources(input, options)
    .map((resource) => `${JSON.stringify(resource)}\n`)
    .join('');
}

function ndjsonResources(input: unknown, options: FhirNDJSONExportOptions): readonly unknown[] {
  let resources: readonly unknown[] = Array.isArray(input) ? input : [input];
  if (options.bundleMode === 'entries') {
    if (!resourceObject(input) || input.resourceType !== 'Bundle')
      throw new TypeError('Entry extraction requires a Bundle.');
    if (input.entry === undefined) resources = [];
    else {
      if (!Array.isArray(input.entry)) throw new TypeError('Bundle entry must be an array.');
      resources = input.entry.map((entry: unknown) => {
        if (
          !record(entry) ||
          !resourceObject(entry.resource) ||
          entry.resource.resourceType === 'Bundle'
        )
          throw new TypeError('Cannot extract an invalid or nested Bundle entry.');
        return entry.resource;
      });
    }
  }
  return resources;
}

/** Group by resource type, preserving order within each group, with R4 CRLF delimiters. */
export function exportFHIRNDJSONByType(
  input: unknown,
  options: FhirNDJSONExportOptions = {},
): Record<string, string> {
  checkOptions(options, 'bundleMode');
  if (
    options.bundleMode !== undefined &&
    options.bundleMode !== 'preserve' &&
    options.bundleMode !== 'entries'
  )
    throw new TypeError('Invalid bundleMode.');
  validate(input, options);
  const groups = new Map<string, string[]>();
  for (const resource of ndjsonResources(input, options)) {
    if (!resourceObject(resource)) throw new TypeError('Expected a resource object.');
    const type = resource.resourceType as string;
    const lines = groups.get(type) ?? [];
    lines.push(`${JSON.stringify(resource)}\r\n`);
    groups.set(type, lines);
  }
  return Object.fromEntries(
    [...groups.keys()].sort().map((type) => [type, groups.get(type)?.join('') ?? '']),
  );
}
