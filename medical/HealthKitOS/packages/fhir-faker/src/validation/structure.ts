import { isValidDate } from '@healthkitos/core';
import { isFhirLogicalId, isFhirResourceType, FHIR_SYNTHETIC_BASE } from '../references/index.js';
import type { FhirIdentity } from '../types/resource.js';
import type {
  FhirValidationCode,
  FhirValidationIssue,
  FhirValidationSeverity,
} from '../types/validation.js';

export type JsonRecord = Record<string, unknown>;
export const record = (value: unknown): value is JsonRecord =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
export const rows = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const obj = (value: unknown): JsonRecord => (record(value) ? value : {});
export function nonempty(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) return false;
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (
      (code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      (code >= 0xd800 && code <= 0xdfff) ||
      code === 0xfffe ||
      code === 0xffff
    )
      return false;
  }
  return true;
}
export const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
export const positiveInt = (value: unknown): boolean =>
  finite(value) && Number.isInteger(value) && value > 0 && value <= 2147483647;
export const unsignedInt = (value: unknown): boolean =>
  finite(value) && Number.isInteger(value) && value >= 0 && value <= 2147483647;
export const uri = (value: unknown): boolean =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z0-9+.-]*:[^\s]+$/.test(value);
export const instant = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(value) &&
  isValidDate(value.slice(0, 10)) &&
  Number.isFinite(Date.parse(value));
export const date = (value: unknown): value is string =>
  typeof value === 'string' && isValidDate(value);
export const dateTime = (value: unknown): value is string => date(value) || instant(value);
export const key = (identity: FhirIdentity): string => `${identity.resourceType}/${identity.id}`;
export const identity = (value: unknown): FhirIdentity | undefined =>
  record(value) && isFhirResourceType(value.resourceType) && isFhirLogicalId(value.id)
    ? { resourceType: value.resourceType, id: value.id }
    : undefined;
export function parseReference(value: unknown): FhirIdentity | undefined {
  if (!record(value) || typeof value.reference !== 'string') return undefined;
  const prefix = `${FHIR_SYNTHETIC_BASE}/`;
  const relative = value.reference.startsWith(prefix)
    ? value.reference.slice(prefix.length)
    : value.reference;
  const parts = relative.split('/');
  if (parts.length !== 2 || parts[0] !== value.type) return undefined;
  return identity({ resourceType: parts[0], id: parts[1] });
}
export type Emit = (
  code: FhirValidationCode,
  path: string,
  message: string,
  severity?: FhirValidationSeverity,
) => void;
export function emitter(issues: FhirValidationIssue[], resource?: FhirIdentity): Emit {
  return (code, path, message, severity = 'error') =>
    issues.push({ code, severity, path, message, ...(resource === undefined ? {} : { resource }) });
}

/** JSON input only. Reject non-JSON values, cycles, accessors and extreme nesting before traversal. */
export function checkJson(
  value: unknown,
  path: string,
  emit: Emit,
  ancestors = new Set<object>(),
  depth = 0,
): boolean {
  if (depth > 100) {
    emit('INVALID_JSON', path, 'JSON nesting exceeds 100 levels.');
    return false;
  }
  if (typeof value === 'string' || typeof value === 'boolean' || finite(value)) return true;
  if (value === null || typeof value !== 'object') {
    emit('INVALID_JSON', path, 'Expected a non-null JSON element.');
    return false;
  }
  if (ancestors.has(value)) {
    emit('INVALID_JSON', path, 'Cyclic JSON value.');
    return false;
  }
  if (!Array.isArray(value) && !record(value)) {
    emit('INVALID_JSON', path, 'Expected a plain JSON object.');
    return false;
  }
  ancestors.add(value);
  let ok = true;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !('value' in descriptor)) {
        emit('INVALID_JSON', `${path}[${i}]`, 'Sparse or accessor array element.');
        ok = false;
      } else if (!checkJson(descriptor.value, `${path}[${i}]`, emit, ancestors, depth + 1))
        ok = false;
    }
  } else {
    for (const field of Object.keys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, field);
      if (!descriptor || !('value' in descriptor)) {
        emit('INVALID_JSON', `${path}.${field}`, 'Accessor property is not supported.');
        ok = false;
      } else if (!checkJson(descriptor.value, `${path}.${field}`, emit, ancestors, depth + 1))
        ok = false;
    }
  }
  ancestors.delete(value);
  return ok;
}

export type Rule = (value: unknown, path: string, emit: Emit) => void;
export type Field = Rule | { optional: Rule };
export const opt = (rule: Rule): Field => ({ optional: rule });
export const test =
  (predicate: (value: unknown) => boolean, code: FhirValidationCode, message: string): Rule =>
  (value, path, emit) => {
    if (!predicate(value)) emit(code, path, message);
  };
export const text = test(nonempty, 'TYPE', 'Expected a nonempty string.');
export const boolean = test((value) => typeof value === 'boolean', 'TYPE', 'Expected a boolean.');
export const number = test(finite, 'TYPE', 'Expected a finite number.');
export const id = test(isFhirLogicalId, 'INVALID_ID', 'Invalid generated logical ID.');
export const dateRule = test(date, 'INVALID_DATE', 'Expected a valid YYYY-MM-DD date.');
export const dateTimeRule = test(
  dateTime,
  'INVALID_DATE',
  'Expected a full date or UTC timestamp.',
);
export const instantRule = test(instant, 'INVALID_DATE', 'Expected a valid UTC timestamp.');
export const uriRule = test(uri, 'INVALID_CODE', 'Expected an absolute URI.');
export const positive = test(positiveInt, 'TYPE', 'Expected a positive R4 integer.');
export const unsigned = test(unsignedInt, 'TYPE', 'Expected an unsigned R4 integer.');
export const enumeration = (...values: string[]): Rule =>
  test(
    (value) => typeof value === 'string' && values.includes(value),
    'INVALID_CODE',
    `Expected one of: ${values.join(', ')}.`,
  );
export function array(rule: Rule, min = 1, max = Infinity): Rule {
  return (value, path, emit) => {
    if (!Array.isArray(value)) {
      emit('TYPE', path, 'Expected an array.');
      return;
    }
    if (value.length < min || value.length > max)
      emit(
        'CARDINALITY',
        path,
        `Expected ${min} to ${max === Infinity ? 'unbounded' : max} entries.`,
      );
    value.forEach((item: unknown, index: number) => rule(item, `${path}[${index}]`, emit));
  };
}
export function shape(fields: Record<string, Field>, allowExtra = false): Rule {
  return (value, path, emit) => {
    if (!record(value)) {
      emit('TYPE', path, 'Expected an object.');
      return;
    }
    for (const [field, rule] of Object.entries(fields)) {
      if (!Object.hasOwn(value, field)) {
        if (typeof rule === 'function')
          emit('REQUIRED', `${path}.${field}`, 'Required field is missing.');
      } else
        (typeof rule === 'function' ? rule : rule.optional)(value[field], `${path}.${field}`, emit);
    }
    if (!allowExtra)
      for (const field of Object.keys(value))
        if (!Object.hasOwn(fields, field))
          emit(
            'UNSUPPORTED_FIELD',
            `${path}.${field}`,
            'Field is outside the generated R4 subset.',
          );
  };
}
export function choice(
  value: JsonRecord,
  fields: string[],
  path: string,
  emit: Emit,
  min = 1,
  max = 1,
): void {
  const found = fields.filter((field) => Object.hasOwn(value, field));
  if (found.length < min || found.length > max)
    emit('INVALID_CHOICE', path, `Expected ${min}–${max} of ${fields.join(', ')}.`);
}
export function reference(...types: string[]): Rule {
  return (value, path, emit) => {
    shape({ reference: text, type: text })(value, path, emit);
    const parsed = parseReference(value);
    if (!parsed)
      emit(
        'INVALID_REFERENCE',
        path,
        'Expected a matching typed relative or synthetic absolute reference.',
      );
    else if (types.length && !types.includes(parsed.resourceType))
      emit('REFERENCE_TYPE', path, `Expected reference to ${types.join(' or ')}.`);
  };
}
export function ordered(
  first: unknown,
  second: unknown,
  path: string,
  emit: Emit,
  message: string,
): void {
  if (dateTime(first) && dateTime(second) && Date.parse(first) > Date.parse(second))
    emit('CHRONOLOGY', path, message);
}
