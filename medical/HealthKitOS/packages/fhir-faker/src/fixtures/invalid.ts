import {
  validateFHIRResource,
  validateFHIRDataset,
  validateFHIRBundle,
} from '../validation/validate.js';
import { identity, key, obj, parseReference, record, rows } from '../validation/structure.js';
import type { JsonRecord } from '../validation/structure.js';
import type { FhirIdentity } from '../types/resource.js';
import type { FhirValidationCode, FhirValidationReport } from '../types/validation.js';
import type {
  FhirDefectCode,
  FhirDefectManifest,
  FhirDefectOptions,
  FhirFixtureJson,
  FhirInvalidFixtureResult,
  FhirInvalidFixtureScope,
} from '../types/invalid-fixture.js';

/** Stable ordered catalog. Defects are never chosen randomly. */
export const FHIR_DEFECT_CODES: readonly FhirDefectCode[] = Object.freeze([
  'missing-id',
  'invalid-id',
  'unknown-field',
  'missing-patient-name',
  'invalid-birth-date',
  'invalid-status',
  'invalid-observation-code',
  'invalid-quantity',
  'conflicting-observation-value',
  'reversed-encounter-period',
  'reversed-lab-range',
  'invalid-vaccine-dose',
  'corrupt-soap-attachment',
  'broken-reference',
  'mismatched-reference-type',
  'wrong-reference-target',
  'cross-patient-reference',
  'duplicate-resource',
  'missing-target',
  'invalid-bundle-full-url',
  'missing-bundle-request',
  'invalid-bundle-request',
  'invalid-search-total',
  'missing-document-identifier',
  'invalid-document-narrative',
]);
interface Candidate {
  value: JsonRecord;
  path: string;
  identity: FhirIdentity;
  index: number;
  entry?: JsonRecord;
}
interface Mutation {
  parent: JsonRecord | unknown[];
  field: string | number;
  path: string;
  operation: FhirDefectManifest['operation'];
  after?: FhirFixtureJson;
  expected: { code: FhirValidationCode; path: string };
}
function copy(value: unknown): FhirFixtureJson {
  if (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
    return value;
  if (Array.isArray(value)) return value.map(copy);
  if (record(value))
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, copy(item)]));
  throw new Error('Expected validated JSON fixture data.');
}
function validate(
  scope: FhirInvalidFixtureScope,
  value: unknown,
  options: FhirDefectOptions,
): FhirValidationReport {
  if (scope === 'resource') return validateFHIRResource(value);
  if (scope === 'dataset') return validateFHIRDataset(value);
  return validateFHIRBundle(
    value,
    options.existingTargets === undefined ? {} : { existingTargets: options.existingTargets },
  );
}
function candidates(scope: FhirInvalidFixtureScope, value: unknown): Candidate[] {
  const output: Candidate[] = [];
  const input =
    scope === 'resource' ? [value] : scope === 'dataset' ? rows(value) : rows(obj(value).entry);
  for (const [index, item] of input.entries()) {
    const resource = scope === 'bundle' ? obj(item).resource : item;
    const target = identity(resource);
    if (!target || !record(resource)) continue;
    output.push({
      value: resource,
      identity: target,
      index,
      path:
        scope === 'resource'
          ? '$'
          : scope === 'dataset'
            ? `$[${index}]`
            : `$.entry[${index}].resource`,
      ...(scope === 'bundle' ? { entry: obj(item) } : {}),
    });
  }
  return output;
}
function change(
  parent: JsonRecord | unknown[],
  field: string | number,
  path: string,
  code: FhirValidationCode,
  after?: FhirFixtureJson,
  diagnosticPath = path,
  operation: Mutation['operation'] = after === undefined
    ? 'remove'
    : Object.hasOwn(parent, field)
      ? 'replace'
      : 'add',
): Mutation {
  return {
    parent,
    field,
    path,
    operation,
    ...(after === undefined ? {} : { after }),
    expected: { code, path: diagnosticPath },
  };
}
function referenceField(value: JsonRecord): string | undefined {
  return ['subject', 'patient', 'encounter'].find(
    (field) => parseReference(value[field]) !== undefined,
  );
}
function plan(
  defect: FhirDefectCode,
  scope: FhirInvalidFixtureScope,
  root: FhirFixtureJson,
  candidate: Candidate,
  all: Candidate[],
  options: FhirDefectOptions,
): Mutation | undefined {
  const { value, path, index, entry } = candidate;
  const type = candidate.identity.resourceType;
  const field = (
    name: string,
    code: FhirValidationCode,
    after?: FhirFixtureJson,
    diagnosticPath?: string,
  ) => change(value, name, `${path}.${name}`, code, after, diagnosticPath);
  switch (defect) {
    case 'missing-id':
      return field('id', 'REQUIRED');
    case 'invalid-id':
      return field('id', 'INVALID_ID', 'invalid/id');
    case 'unknown-field':
      return field('healthkitosInvalidField', 'UNSUPPORTED_FIELD', true);
    case 'missing-patient-name':
      return type === 'Patient' ? field('name', 'REQUIRED') : undefined;
    case 'invalid-birth-date':
      return type === 'Patient' ? field('birthDate', 'INVALID_DATE', '2026-02-30') : undefined;
    case 'invalid-status':
      return typeof value.status === 'string'
        ? field('status', 'INVALID_CODE', 'invalid-status')
        : undefined;
    case 'invalid-observation-code':
      return type === 'Observation'
        ? field('code', 'INVALID_CODE', {
            coding: [{ system: 'http://loinc.org', code: 'invalid-code' }],
          })
        : undefined;
    case 'invalid-quantity':
      return type === 'Observation' && record(value.valueQuantity)
        ? change(
            value.valueQuantity,
            'unit',
            `${path}.valueQuantity.unit`,
            'INVALID_QUANTITY',
            'invalid-unit',
            `${path}.valueQuantity`,
          )
        : undefined;
    case 'conflicting-observation-value':
      return type === 'Observation' && record(value.valueQuantity)
        ? field('valueString', 'INVALID_CHOICE', 'conflicting value', path)
        : undefined;
    case 'reversed-encounter-period':
      return type === 'Encounter' && typeof obj(value.period).end === 'string'
        ? field('period', 'CHRONOLOGY', { start: '2026-01-02', end: '2026-01-01' })
        : undefined;
    case 'reversed-lab-range': {
      const range = obj(rows(value.referenceRange)[0]);
      const low = obj(range.low),
        high = obj(range.high);
      return type === 'Observation' &&
        typeof high.value === 'number' &&
        typeof low.value === 'number'
        ? change(
            low,
            'value',
            `${path}.referenceRange[0].low.value`,
            'LAB_RANGE',
            high.value + 1,
            `${path}.referenceRange`,
          )
        : undefined;
    }
    case 'invalid-vaccine-dose':
      return type === 'Immunization' && record(rows(value.protocolApplied)[0])
        ? change(
            obj(rows(value.protocolApplied)[0]),
            'doseNumberPositiveInt',
            `${path}.protocolApplied[0].doseNumberPositiveInt`,
            'TYPE',
            0,
          )
        : undefined;
    case 'corrupt-soap-attachment':
      return type === 'DocumentReference' && record(obj(rows(value.content)[0]).attachment)
        ? change(
            obj(obj(rows(value.content)[0]).attachment),
            'data',
            `${path}.content[0].attachment.data`,
            'ATTACHMENT',
            'not-base64!',
            `${path}.content[0].attachment`,
          )
        : undefined;
    case 'broken-reference':
    case 'mismatched-reference-type':
    case 'wrong-reference-target': {
      const name = referenceField(value);
      if (!name) return undefined;
      const old = parseReference(value[name]);
      if (!old) return undefined;
      if (defect === 'mismatched-reference-type')
        return field(name, 'INVALID_REFERENCE', {
          reference: `${key(old)}`,
          type: old.resourceType === 'Patient' ? 'Encounter' : 'Patient',
        });
      if (defect === 'wrong-reference-target')
        return field(name, 'REFERENCE_TYPE', {
          reference: 'Organization/invalid-target',
          type: 'Organization',
        });
      if (scope === 'resource' || (scope === 'bundle' && obj(root).type === 'searchset'))
        return undefined;
      const occupied = new Set([
        ...all.map((item) => key(item.identity)),
        ...(options.existingTargets ?? []).map(key),
      ]);
      let suffix = 0;
      while (occupied.has(`${old.resourceType}/missing-test-target-${suffix}`)) suffix++;
      const missing = `missing-test-target-${suffix}`;
      const original = obj(value[name]).reference;
      const reference =
        typeof original === 'string'
          ? original.slice(0, original.lastIndexOf('/') + 1) + missing
          : `${old.resourceType}/${missing}`;
      return field(name, 'UNRESOLVED_REFERENCE', { reference, type: old.resourceType });
    }
    case 'cross-patient-reference': {
      if (scope !== 'dataset' || !parseReference(value.encounter)) return undefined;
      const subject = parseReference(value.subject);
      if (subject?.resourceType !== 'Patient') return undefined;
      const other = all.find(
        (item) => item.identity.resourceType === 'Patient' && item.identity.id !== subject.id,
      );
      return other
        ? field(
            'subject',
            'PATIENT_MISMATCH',
            { reference: key(other.identity), type: 'Patient' },
            `${path}.encounter`,
          )
        : undefined;
    }
    case 'duplicate-resource': {
      if (scope !== 'dataset' || !Array.isArray(root)) return undefined;
      return change(
        root,
        root.length,
        `$[${root.length}]`,
        'DUPLICATE_ID',
        copy(value),
        `$[${root.length}].id`,
        'append',
      );
    }
    case 'missing-target': {
      if (scope !== 'dataset' || !Array.isArray(root)) return undefined;
      // Remove only a directly referenced Patient. The referencing resource is selected deterministically.
      if (type !== 'Patient') return undefined;
      const dependent = all.find((item) =>
        ['subject', 'patient'].some((name) => {
          const target = parseReference(item.value[name]);
          return target?.resourceType === 'Patient' && target.id === candidate.identity.id;
        }),
      );
      if (!dependent) return undefined;
      const name = ['subject', 'patient'].find((item) => {
        const target = parseReference(dependent.value[item]);
        return target?.resourceType === 'Patient' && target.id === candidate.identity.id;
      });
      return name === undefined
        ? undefined
        : change(
            root,
            index,
            path,
            'UNRESOLVED_REFERENCE',
            undefined,
            `$[${dependent.index > index ? dependent.index - 1 : dependent.index}].${name}`,
          );
    }
    case 'invalid-bundle-full-url':
      return entry && typeof entry.fullUrl === 'string'
        ? change(
            entry,
            'fullUrl',
            `$.entry[${index}].fullUrl`,
            'BUNDLE_FULL_URL',
            `${entry.fullUrl}/_history/1`,
          )
        : undefined;
    case 'missing-bundle-request':
      return entry && record(entry.request)
        ? change(entry, 'request', `$.entry[${index}].request`, 'BUNDLE_REQUEST')
        : undefined;
    case 'invalid-bundle-request':
      return entry && record(entry.request)
        ? change(
            entry.request,
            'url',
            `$.entry[${index}].request.url`,
            'BUNDLE_REQUEST',
            'invalid-request-url',
          )
        : undefined;
    case 'invalid-search-total':
    case 'missing-document-identifier':
      return undefined;
    case 'invalid-document-narrative':
      return type === 'Composition' && record(value.text)
        ? change(
            value.text,
            'div',
            `${path}.text.div`,
            'NARRATIVE',
            '<div>invalid narrative</div>',
            `${path}.text`,
          )
        : undefined;
  }
}
function apply(mutation: Mutation): Pick<FhirDefectManifest, 'before' | 'after'> {
  const { parent, field, operation, after } = mutation;
  const before = Object.hasOwn(parent, field)
    ? copy(Array.isArray(parent) ? parent[Number(field)] : parent[String(field)])
    : undefined;
  if (Array.isArray(parent)) {
    if (operation === 'remove') parent.splice(Number(field), 1);
    else if (operation === 'append') parent.push(after);
    else throw new Error('Unsupported array mutation.');
  } else if (operation === 'remove') delete parent[String(field)];
  else parent[String(field)] = after;
  return {
    ...(before === undefined ? {} : { before }),
    ...(after === undefined ? {} : { after: copy(after) }),
  };
}
function inject(
  scope: FhirInvalidFixtureScope,
  input: unknown,
  defect: FhirDefectCode,
  options: FhirDefectOptions,
): FhirInvalidFixtureResult {
  if (!FHIR_DEFECT_CODES.includes(defect)) throw new Error(`Unknown fixture defect: ${defect}`);
  if (
    !record(options) ||
    Object.keys(options).some((name) => !['target', 'existingTargets'].includes(name))
  )
    throw new Error('Invalid defect options.');
  if (options.target !== undefined && !identity(options.target))
    throw new Error('Invalid fixture target identity.');
  if (scope !== 'bundle' && options.existingTargets !== undefined)
    throw new Error('Existing targets apply only to Bundles.');
  const baseline = validate(scope, input, options);
  if (!baseline.valid)
    throw new Error(`Invalid fixture baseline: ${JSON.stringify(baseline.issues)}`);
  if (scope === 'resource' && baseline.scope === 'bundle')
    throw new Error('Use createInvalidFHIRBundle for Bundles.');
  const fixture = copy(input);
  const all = candidates(scope, fixture);
  const requested = identity(options.target);
  const finish = (target: FhirIdentity, mutation: Mutation): FhirInvalidFixtureResult => {
    const delta = apply(mutation);
    const validation = validate(scope, fixture, options);
    const matchedIssues = validation.issues.filter(
      (issue) =>
        issue.severity === 'error' &&
        issue.code === mutation.expected.code &&
        issue.path === mutation.expected.path,
    );
    if (validation.valid || matchedIssues.length === 0)
      throw new Error(
        `Defect ${defect} failed its diagnostic contract: ${JSON.stringify(validation.issues)}`,
      );
    return {
      fixture,
      baseline,
      validation,
      manifest: {
        defect,
        scope,
        target,
        path: mutation.path,
        operation: mutation.operation,
        expected: mutation.expected,
        matchedIssues,
        ...delta,
      },
    };
  };
  if (
    scope === 'bundle' &&
    (defect === 'invalid-search-total' || defect === 'missing-document-identifier')
  ) {
    const bundle = obj(fixture);
    const target = identity(bundle);
    if (target && (requested === undefined || key(requested) === key(target))) {
      if (
        defect === 'invalid-search-total' &&
        bundle.type === 'searchset' &&
        all.some((item) => obj(item.entry?.search).mode === 'match')
      )
        return finish(target, change(bundle, 'total', '$.total', 'BUNDLE_SEARCH', 0));
      if (defect === 'missing-document-identifier' && bundle.type === 'document')
        return finish(target, change(bundle, 'identifier', '$.identifier', 'REQUIRED'));
    }
  } else {
    const selected =
      requested === undefined ? all : all.filter((item) => key(item.identity) === key(requested));
    for (const candidate of selected) {
      const mutation = plan(defect, scope, fixture, candidate, all, options);
      if (mutation) return finish(candidate.identity, mutation);
    }
  }
  throw new Error(`Defect ${defect} has no eligible target in ${scope}.`);
}
export function createInvalidFHIRResource(
  input: unknown,
  defect: FhirDefectCode,
  options: FhirDefectOptions = {},
): FhirInvalidFixtureResult {
  return inject('resource', input, defect, options);
}
export function createInvalidFHIRDataset(
  input: unknown,
  defect: FhirDefectCode,
  options: FhirDefectOptions = {},
): FhirInvalidFixtureResult {
  return inject('dataset', input, defect, options);
}
export function createInvalidFHIRBundle(
  input: unknown,
  defect: FhirDefectCode,
  options: FhirDefectOptions = {},
): FhirInvalidFixtureResult {
  return inject('bundle', input, defect, options);
}
