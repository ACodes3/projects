import { medmockAddress, medmockContact, scenarioCollections } from '../adapters/detect.js';
import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintPreparedInput,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

// Structural checks deliberately do not infer missing clinical facts or validate identifiers.
type Value = HealthLintJsonValue | undefined;
type ObjectVisitor = (object: HealthLintJsonObject, path: string) => void;
type Finding = (path: string, message: string, expected: string, actual: string) => void;

function own(object: HealthLintJsonObject, key: string): Value {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

function objectValue(value: Value): value is HealthLintJsonObject {
  return value !== undefined && isJsonObject(value);
}

function kind(value: Value): string {
  if (value === undefined) return 'missing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function rootObjects(input: HealthLintPreparedInput, visit: ObjectVisitor): void {
  if (isJsonObject(input.root)) visit(input.root, '');
  else {
    for (const [index, value] of input.root.entries()) {
      if (isJsonObject(value)) visit(value, pointer('', index));
    }
  }
}

function findingSink(
  ruleId: string,
  context: HealthLintContext,
  issues: HealthLintIssue[],
): Finding {
  const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
  return (path, message, expected, actual) => {
    let candidate = path;
    while (!indices.has(candidate) && candidate !== '') {
      candidate = candidate.slice(0, candidate.lastIndexOf('/'));
    }
    const recordIndex = indices.get(candidate);
    issues.push({
      ruleId,
      category: 'structure',
      severity: 'error',
      message,
      path,
      ...(recordIndex === undefined ? {} : { recordIndex }),
      ...(context.includeEvidence ? { expected, actual } : {}),
    });
  };
}

function rule(
  id: string,
  description: string,
  formats: readonly HealthLintResolvedFormat[],
  evaluate: (input: HealthLintPreparedInput, emit: Finding) => void,
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'structure' as const,
    severity: 'error' as const,
    formats: Object.freeze([...formats]),
    evaluate(context: HealthLintContext): readonly HealthLintIssue[] {
      const issues: HealthLintIssue[] = [];
      evaluate(context.input, findingSink(id, context, issues));
      return issues;
    },
  });
}

function objectField(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  emit: Finding,
  visit?: ObjectVisitor,
  required = false,
): void {
  const value = own(object, key);
  if (value === undefined && !required) return;
  const location = pointer(path, key);
  if (!objectValue(value)) {
    emit(location, 'Expected a record object.', 'object', kind(value));
  } else {
    visit?.(value, location);
  }
}

function objectArrayField(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  emit: Finding,
  visit?: ObjectVisitor,
  required = false,
  alreadyChecked?: ReadonlySet<string>,
): void {
  const value = own(object, key);
  if (value === undefined && !required) return;
  const location = pointer(path, key);
  if (!Array.isArray(value)) {
    emit(location, 'Expected an array of record objects.', 'array', kind(value));
    return;
  }
  for (const [index, item] of (value as readonly HealthLintJsonValue[]).entries()) {
    const itemPath = pointer(location, index);
    if (!objectValue(item)) {
      if (!alreadyChecked?.has(itemPath)) {
        emit(itemPath, 'Expected a record object.', 'object', kind(item));
      }
    } else {
      visit?.(item, itemPath);
    }
  }
}

function scalarField(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  expected: 'string' | 'number' | 'boolean',
  emit: Finding,
): void {
  const value = own(object, key);
  if (value !== undefined && typeof value !== expected) {
    emit(pointer(path, key), 'Field has an unexpected JSON type.', expected, kind(value));
  }
}

function nonblankField(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  emit: Finding,
  required = false,
): void {
  const value = own(object, key);
  if (value === undefined && !required) return;
  if (typeof value !== 'string' || value.trim() === '') {
    emit(
      pointer(path, key),
      'Expected a nonblank string.',
      'nonblank string',
      typeof value === 'string' ? 'blank string' : kind(value),
    );
  }
}

const recordObject = rule(
  'structure.record-object',
  'Require each prepared record to be a JSON object.',
  ['generic', 'medmock', 'fhir-r4'],
  (input, emit) => {
    // Bundle entries (including request-only entries) belong to the Bundle rule.
    if (input.shape === 'bundle') return;
    for (const record of input.records) {
      if (!objectValue(record.value)) {
        emit(record.path, 'Expected a record object.', 'object', kind(record.value));
      }
    }
  },
);

function wrapper(object: HealthLintJsonObject): 'clinical-dataset' | 'scenario' | undefined {
  if (Object.hasOwn(object, 'records')) return 'clinical-dataset';
  if (Object.hasOwn(object, 'patients')) return 'scenario';
  return undefined;
}

const medmockCollections = rule(
  'structure.medmock-collections',
  'Check MedMock wrapper collections against their documented array shapes.',
  ['medmock'],
  (input, emit) => {
    const extracted = new Set(input.records.map((record) => record.path));
    rootObjects(input, (object, path) => {
      const shape = wrapper(object);
      if (shape === 'clinical-dataset') {
        objectArrayField(object, path, 'records', emit, undefined, true, extracted);
      } else if (shape === 'scenario') {
        for (const key of scenarioCollections) {
          objectArrayField(object, path, key, emit, undefined, true, extracted);
        }
      }
    });
  },
);

const clinicalArrays = [
  'conditions',
  'allergies',
  'medications',
  'encounters',
  'observations',
  'laboratoryPanels',
  'procedures',
  'immunizations',
  'clinicalNotes',
] as const;

function patientFields(patient: HealthLintJsonObject, path: string, emit: Finding): void {
  for (const key of [
    'givenName',
    'familyName',
    'birthDate',
    'referenceDate',
    'administrativeGender',
  ]) {
    scalarField(patient, path, key, 'string', emit);
  }
  scalarField(patient, path, 'age', 'number', emit);
  scalarField(patient, path, 'active', 'boolean', emit);
  objectField(patient, path, 'address', emit, (address, location) =>
    addressFields(address, location, emit),
  );
  objectField(patient, path, 'contact', emit, (contact, location) =>
    contactFields(contact, location, emit),
  );
}

function addressFields(address: HealthLintJsonObject, path: string, emit: Finding): void {
  const lines = own(address, 'line');
  const linePath = pointer(path, 'line');
  if (lines === undefined) return;
  if (!Array.isArray(lines)) {
    emit(linePath, 'Expected an array of strings.', 'array', kind(lines));
  } else {
    for (const [index, value] of (lines as readonly HealthLintJsonValue[]).entries()) {
      if (typeof value !== 'string') {
        emit(pointer(linePath, index), 'Expected a string.', 'string', kind(value));
      }
    }
  }
}

function contactFields(contact: HealthLintJsonObject, path: string, emit: Finding): void {
  objectField(contact, path, 'email', emit);
  objectField(contact, path, 'phone', emit);
}

function clinicalFields(record: HealthLintJsonObject, path: string, emit: Finding): void {
  scalarField(record, path, 'ruleVersion', 'string', emit);
  scalarField(record, path, 'profile', 'string', emit);
  objectField(
    record,
    path,
    'patient',
    emit,
    (patient, patientPath) => {
      scalarField(patient, patientPath, 'synthetic', 'boolean', emit);
      patientFields(patient, patientPath, emit);
    },
    true,
  );
  for (const key of clinicalArrays) {
    objectArrayField(
      record,
      path,
      key,
      emit,
      key === 'laboratoryPanels'
        ? (panel, panelPath) => objectArrayField(panel, panelPath, 'results', emit)
        : undefined,
    );
  }
  objectField(record, path, 'physicalProfile', emit, (profile, profilePath) => {
    objectField(profile, profilePath, 'baseline', emit);
    objectArrayField(profile, profilePath, 'snapshots', emit);
  });
  objectField(record, path, 'familyHistory', emit, (history, historyPath) => {
    objectArrayField(history, historyPath, 'entries', emit);
  });
  objectField(record, path, 'socialHistory', emit);
  objectField(record, path, 'timeline', emit, (timeline, timelinePath) => {
    objectArrayField(timeline, timelinePath, 'events', emit);
  });
}

function visitArrayObjects(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  visit: ObjectVisitor,
): void {
  const value = own(object, key);
  if (!Array.isArray(value)) return;
  const location = pointer(path, key);
  for (const [index, item] of (value as readonly HealthLintJsonValue[]).entries()) {
    if (objectValue(item)) visit(item, pointer(location, index));
  }
}

const medmockFields = rule(
  'structure.medmock-fields',
  'Check recognized MedMock record field and nested container types.',
  ['medmock'],
  (input, emit) => {
    rootObjects(input, (object, path) => {
      scalarField(object, path, 'synthetic', 'boolean', emit);
      if (input.medmockCsv) {
        // Cell types and nested column shapes are enforced by the explicit adapter.
        if (input.medmockCsv.collection === 'patients') patientFields(object, path, emit);
        return;
      }
      const shape = wrapper(object);
      if (shape === 'clinical-dataset') {
        visitArrayObjects(object, path, 'records', (record, recordPath) => {
          scalarField(record, recordPath, 'synthetic', 'boolean', emit);
          clinicalFields(record, recordPath, emit);
        });
      } else if (shape === 'scenario') {
        for (const key of scenarioCollections) {
          visitArrayObjects(object, path, key, (record, recordPath) => {
            scalarField(record, recordPath, 'synthetic', 'boolean', emit);
            if (key === 'patients') patientFields(record, recordPath, emit);
          });
        }
      } else if (
        ['patient', 'ruleVersion', 'physicalProfile', 'clinicalNotes', 'timeline'].some((key) =>
          Object.hasOwn(object, key),
        )
      ) {
        clinicalFields(object, path, emit);
      } else if (
        ['givenName', 'familyName', 'birthDate'].some((key) => Object.hasOwn(object, key))
      ) {
        patientFields(object, path, emit);
      } else if (medmockAddress(object)) {
        addressFields(object, path, emit);
      } else if (medmockContact(object)) {
        contactFields(object, path, emit);
      } else if (!Object.hasOwn(object, 'patientId')) {
        emit(
          path,
          'Unrecognized MedMock record structure.',
          'MedMock record markers',
          'unrecognized object',
        );
      }
    });
  },
);

// Walk only actual resource positions. Do not interpret arbitrary nested objects or extensions
// containing a property named resourceType as independent resources.
function walkFhir(input: HealthLintPreparedInput, visit: ObjectVisitor): void {
  function resource(object: HealthLintJsonObject, path: string): void {
    visit(object, path);
    visitArrayObjects(object, path, 'contained', resource);
    if (own(object, 'resourceType') === 'Bundle') {
      visitArrayObjects(object, path, 'entry', (entry, entryPath) => {
        const body = own(entry, 'resource');
        if (objectValue(body)) resource(body, pointer(entryPath, 'resource'));
      });
    }
  }
  rootObjects(input, resource);
}

const fhirResourceType = rule(
  'structure.fhir-resource-type',
  'Require a nonblank resource type at each FHIR resource position.',
  ['fhir-r4'],
  (input, emit) =>
    walkFhir(input, (object, path) => nonblankField(object, path, 'resourceType', emit, true)),
);

// Closed R4 status value sets for the resource types modeled by FHIR Faker.
const statuses: Readonly<Record<string, readonly string[]>> = Object.freeze({
  Encounter: [
    'planned',
    'arrived',
    'triaged',
    'in-progress',
    'onleave',
    'finished',
    'cancelled',
    'entered-in-error',
    'unknown',
  ],
  MedicationRequest: [
    'active',
    'on-hold',
    'cancelled',
    'completed',
    'entered-in-error',
    'stopped',
    'draft',
    'unknown',
  ],
  Observation: [
    'registered',
    'preliminary',
    'final',
    'amended',
    'corrected',
    'cancelled',
    'entered-in-error',
    'unknown',
  ],
  DiagnosticReport: [
    'registered',
    'partial',
    'preliminary',
    'final',
    'amended',
    'corrected',
    'appended',
    'cancelled',
    'entered-in-error',
    'unknown',
  ],
  Specimen: ['available', 'unavailable', 'unsatisfactory', 'entered-in-error'],
  Procedure: [
    'preparation',
    'in-progress',
    'not-done',
    'on-hold',
    'stopped',
    'completed',
    'entered-in-error',
    'unknown',
  ],
  Immunization: ['completed', 'entered-in-error', 'not-done'],
  FamilyMemberHistory: ['partial', 'completed', 'entered-in-error', 'health-unknown'],
  DocumentReference: ['current', 'superseded', 'entered-in-error'],
  Composition: ['preliminary', 'final', 'amended', 'entered-in-error'],
});

function hasXhtmlEnvelope(value: string): boolean {
  const root =
    /^\s*(?:<\?xml\s+[^?]*\?>\s*)?<((?:[A-Za-z_][\w.-]*:)?div)(?=\s|>)([^>]*)>[\s\S]*<\/\1\s*>\s*$/.exec(
      value,
    );
  if (!root) return false;
  const prefix = root[1]!.includes(':') ? root[1]!.slice(0, -4) : '';
  const namespace = prefix ? `xmlns:${prefix}` : 'xmlns';
  const attributes = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const match of root[2]!.matchAll(attributes)) {
    if (match[1] === namespace && (match[2] ?? match[3]) === 'http://www.w3.org/1999/xhtml')
      return true;
  }
  return false;
}

function checkNarrative(object: HealthLintJsonObject, path: string, emit: Finding): void {
  const narrative = own(object, 'text');
  if (!objectValue(narrative)) return;
  const location = pointer(path, 'text');
  const status = own(narrative, 'status');
  if (
    status !== undefined &&
    !['generated', 'extensions', 'additional', 'empty'].some((code) => code === status)
  ) {
    emit(
      pointer(location, 'status'),
      'Invalid R4 narrative status.',
      'R4 narrative status',
      kind(status),
    );
  }
  const div = own(narrative, 'div');
  // Selected envelope check only: not a general XML parser or XHTML sanitizer.
  if (typeof div !== 'string' || !hasXhtmlEnvelope(div)) {
    emit(
      pointer(location, 'div'),
      'Narrative requires an XHTML div envelope.',
      'XHTML div with namespace',
      kind(div),
    );
  }
}

function checkSection(object: HealthLintJsonObject, path: string, emit: Finding): void {
  checkNarrative(object, path, emit);
  visitArrayObjects(object, path, 'section', (section, sectionPath) =>
    checkSection(section, sectionPath, emit),
  );
}

function checkAttachment(object: HealthLintJsonObject, path: string, emit: Finding): void {
  const data = own(object, 'data');
  if (data === undefined) return;
  const compact = typeof data === 'string' ? data.replace(/[\t\r\n ]/g, '') : '';
  if (
    !compact ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(compact)
  ) {
    emit(pointer(path, 'data'), 'Attachment data is not base64.', 'base64Binary', kind(data));
  }
}

function selectedFhirFields(object: HealthLintJsonObject, path: string, emit: Finding): void {
  const type = own(object, 'resourceType');
  const status = own(object, 'status');
  const allowed =
    typeof type === 'string' && Object.hasOwn(statuses, type) ? statuses[type] : undefined;
  if (allowed && status !== undefined && !allowed.some((code) => code === status)) {
    emit(
      pointer(path, 'status'),
      'Invalid resource-specific R4 status.',
      'R4 status code',
      kind(status),
    );
  }
  checkNarrative(object, path, emit);
  if (type === 'Composition') {
    visitArrayObjects(object, path, 'section', (section, sectionPath) =>
      checkSection(section, sectionPath, emit),
    );
  }
  if (type === 'Immunization') {
    visitArrayObjects(object, path, 'protocolApplied', (protocol, protocolPath) => {
      for (const field of ['doseNumberPositiveInt', 'seriesDosesPositiveInt']) {
        const value = own(protocol, field);
        if (
          value !== undefined &&
          (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2147483647)
        ) {
          emit(
            pointer(protocolPath, field),
            'Expected an R4 positiveInt.',
            'integer 1 through 2147483647',
            kind(value),
          );
        }
      }
    });
  }
  if (type === 'DocumentReference') {
    visitArrayObjects(object, path, 'content', (content, contentPath) => {
      const attachment = own(content, 'attachment');
      if (objectValue(attachment))
        checkAttachment(attachment, pointer(contentPath, 'attachment'), emit);
    });
  }
}

const fhirContainers = rule(
  'structure.fhir-containers',
  'Check common FHIR containers and selected R4 field constraints when present.',
  ['fhir-r4'],
  (input, emit) =>
    walkFhir(input, (object, path) => {
      for (const key of ['meta', 'text']) objectField(object, path, key, emit);
      selectedFhirFields(object, path, emit);
      for (const key of ['contained', 'extension', 'modifierExtension'])
        objectArrayField(object, path, key, emit);
    }),
);

const bundleMethods = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH']);

function bundleRequest(entry: HealthLintJsonObject, path: string, emit: Finding): void {
  const request = own(entry, 'request');
  if (!objectValue(request)) return;
  const requestPath = pointer(path, 'request');
  const method = own(request, 'method');
  const url = own(request, 'url');
  if (method !== undefined && (typeof method !== 'string' || !bundleMethods.has(method)))
    emit(pointer(requestPath, 'method'), 'Invalid FHIR HTTP method.', 'R4 HTTP verb', kind(method));
  if (url === undefined) return;
  const urlPath = pointer(requestPath, 'url');
  if (typeof url !== 'string' || url.trim() === '' || /[\s#]/u.test(url)) {
    emit(
      urlPath,
      'Invalid Bundle request URL.',
      'nonblank request URI without whitespace or fragment',
      kind(url),
    );
    return;
  }
  const resource = own(entry, 'resource');
  if (!objectValue(resource) || (method !== 'POST' && method !== 'PUT')) return;
  const type = own(resource, 'resourceType');
  if (typeof type !== 'string' || !/^[A-Z][A-Za-z0-9]*$/u.test(type)) return;
  // Only check ordinary relative REST write targets. Absolute, root-relative,
  // operation and conditional URLs may require service-specific interpretation.
  if (url.startsWith('/') || url.includes(':') || url.includes('$') || url.includes('?')) return;
  const id = own(resource, 'id');
  const segments = url.split('/');
  const matches =
    method === 'POST'
      ? segments.length === 1 && segments[0] === type
      : segments.length === 2 &&
        segments[0] === type &&
        /^[A-Za-z0-9.-]{1,64}$/u.test(segments[1] ?? '') &&
        (typeof id !== 'string' || id === segments[1]);
  if (!matches)
    emit(
      urlPath,
      'Bundle request URL does not match the resource and method.',
      'matching relative REST write target',
      'inconsistent target',
    );
}

function bundleTotal(object: HealthLintJsonObject, path: string, emit: Finding): void {
  const total = own(object, 'total');
  if (total === undefined) return;
  const location = pointer(path, 'total');
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0 || total > 2147483647) {
    emit(location, 'Invalid Bundle total.', 'R4 unsigned integer', kind(total));
    return;
  }
  if (object.type !== 'searchset' && object.type !== 'history') {
    emit(
      location,
      'Bundle total is not permitted for this workflow.',
      'searchset or history Bundle',
      'other Bundle type',
    );
    return;
  }
  const entries = own(object, 'entry');
  if (object.type !== 'searchset' || !Array.isArray(entries)) return;
  const matches = entries.filter((entry) => {
    if (!objectValue(entry)) return false;
    const search = own(entry, 'search');
    return objectValue(search) && search.mode === 'match';
  }).length;
  if (total < matches)
    emit(
      location,
      'Searchset total is below the number of explicit page matches.',
      'at least the explicit match count',
      String(total),
    );
}

const fhirBundle = rule(
  'structure.fhir-bundle',
  'Check FHIR Bundle entry containers without assuming a generated-subset workflow.',
  ['fhir-r4'],
  (input, emit) =>
    walkFhir(input, (object, path) => {
      if (own(object, 'resourceType') !== 'Bundle') return;
      nonblankField(object, path, 'type', emit);
      objectArrayField(object, path, 'link', emit);
      bundleTotal(object, path, emit);
      if (object.type === 'document')
        objectField(object, path, 'identifier', emit, (identifier, location) => {
          for (const field of ['system', 'value']) {
            const value = own(identifier, field);
            if (value !== null) scalarField(identifier, location, field, 'string', emit);
          }
        });
      objectArrayField(object, path, 'entry', emit, (entry, entryPath) => {
        if (!['resource', 'request', 'response'].some((key) => Object.hasOwn(entry, key))) {
          emit(
            entryPath,
            'Bundle entry has no resource, request or response.',
            'resource, request or response object',
            'none present',
          );
        }
        for (const key of ['resource', 'request', 'response', 'search'])
          objectField(entry, entryPath, key, emit);
        objectArrayField(entry, entryPath, 'link', emit);
        nonblankField(entry, entryPath, 'fullUrl', emit);
        bundleRequest(entry, entryPath, emit);
      });
    }),
);

/** Stable registration order for Phase 4.5 structural rules. */
export const HEALTHLINT_STRUCTURAL_RULES: readonly HealthLintRule[] = Object.freeze([
  recordObject,
  medmockCollections,
  medmockFields,
  fhirResourceType,
  fhirContainers,
  fhirBundle,
]);
