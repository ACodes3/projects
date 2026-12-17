import { scenarioCollections } from '../adapters/detect.js';
import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

type Value = HealthLintJsonValue | undefined;
type Visitor = (object: HealthLintJsonObject, path: string) => void;
type Emit = (
  path: string,
  message: string,
  expected: HealthLintJsonValue,
  actual: HealthLintJsonValue,
  ownerPath?: string,
) => void;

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
  if (typeof value === 'string') return value.trim() ? 'string' : 'blank string';
  return typeof value;
}

function visitObject(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  visit: Visitor,
): void {
  const value = own(object, key);
  if (objectValue(value)) visit(value, pointer(path, key));
}

function visitArray(object: HealthLintJsonObject, path: string, key: string, visit: Visitor): void {
  const value = own(object, key);
  if (!Array.isArray(value)) return;
  for (const [index, item] of (value as readonly HealthLintJsonValue[]).entries()) {
    if (objectValue(item)) visit(item, pointer(pointer(path, key), index));
  }
}

function roots(context: HealthLintContext, visit: Visitor): void {
  const root = context.input.root;
  if (isJsonObject(root)) visit(root, '');
  else
    for (const [index, item] of root.entries()) {
      if (objectValue(item)) visit(item, pointer('', index));
    }
}

function rule(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  evaluate: (context: HealthLintContext, emit: Emit) => void,
  configurable = false,
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'identity' as const,
    severity: 'error' as const,
    formats: Object.freeze([format]),
    evaluate(context: HealthLintContext): readonly HealthLintIssue[] {
      if (!configurable && Object.keys(context.options).length !== 0) {
        throw new TypeError('This identity rule has no rule-specific options.');
      }
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      evaluate(context, (path, message, expected, actual, ownerPath) => {
        let parent = ownerPath ?? path;
        while (!indices.has(parent) && parent !== '')
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'identity',
          severity: 'error',
          message,
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence ? { expected, actual } : {}),
        });
      });
      return issues;
    },
  });
}

function unique(
  seen: Map<string, string>,
  key: string,
  path: string,
  emit: Emit,
  ownerPath?: string,
): void {
  const firstPath = seen.get(key);
  if (firstPath === undefined) seen.set(key, path);
  else
    emit(
      path,
      'Duplicate identity in the applicable scope.',
      'unique identity',
      { firstPath },
      ownerPath,
    );
}

function genericFields(options: HealthLintJsonObject): readonly string[] {
  if (Object.keys(options).some((key) => key !== 'keyFields'))
    throw new TypeError('Unknown generic identity option.');
  const value = own(options, 'keyFields');
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((field: unknown) => typeof field !== 'string' || field.trim() === '') ||
    new Set(value).size !== value.length
  )
    throw new TypeError('Expected distinct nonblank identity field names.');
  return value as readonly string[];
}

function genericKey(value: Value): value is string | number {
  return (
    (typeof value === 'string' && value.trim() !== '') ||
    (typeof value === 'number' && Number.isSafeInteger(value))
  );
}

const generic = rule(
  'identity.generic-keys',
  'Check caller-configured generic identity fields and duplicate composite keys.',
  'generic',
  (context, emit) => {
    const fields = genericFields(context.options);
    const first = fields[0];
    if (first === undefined) return;
    const seen = new Map<string, string>();
    for (const record of context.input.records) {
      if (!isJsonObject(record.value)) continue;
      const parts: (string | number)[] = [];
      for (const field of fields) {
        const value = own(record.value, field);
        if (genericKey(value)) parts.push(value);
        else
          emit(
            pointer(record.path, field),
            'Invalid or missing configured identity component.',
            'nonblank string or safe integer',
            kind(value),
          );
      }
      if (parts.length === fields.length)
        unique(seen, JSON.stringify(parts), pointer(record.path, first), emit);
    }
  },
  true,
);

const clinicalCollections = [
  'encounters',
  'conditions',
  'allergies',
  'medications',
  'observations',
  'laboratoryPanels',
  'procedures',
  'immunizations',
  'clinicalNotes',
] as const;

function walkMedmock(context: HealthLintContext, visit: Visitor): void {
  function record(object: HealthLintJsonObject, path: string): void {
    if (
      ['patient', 'ruleVersion', 'physicalProfile', 'clinicalNotes', 'timeline'].some((key) =>
        Object.hasOwn(object, key),
      )
    ) {
      visitObject(object, path, 'patient', visit);
      visitObject(object, path, 'physicalProfile', visit);
      for (const collection of clinicalCollections) visitArray(object, path, collection, visit);
      for (const key of ['familyHistory', 'socialHistory', 'timeline'])
        visitObject(object, path, key, visit);
    } else visit(object, path);
  }
  roots(context, (object, path) => {
    if (Object.hasOwn(object, 'records')) visitArray(object, path, 'records', record);
    else if (Object.hasOwn(object, 'patients')) {
      for (const collection of scenarioCollections) visitArray(object, path, collection, visit);
    } else record(object, path);
  });
}

function medmockId(value: Value): value is string {
  return typeof value === 'string' && value.length > 0 && !/\s/.test(value);
}

const medmockIds = rule(
  'identity.medmock-id',
  'Check supplied MedMock entity identifiers without changing their values.',
  'medmock',
  (context, emit) =>
    walkMedmock(context, (object, path) => {
      const value = own(object, 'id');
      // Missing IDs are already covered by completeness for recognized models.
      if (value !== undefined && !medmockId(value))
        emit(
          pointer(path, 'id'),
          'Invalid MedMock entity identifier.',
          'nonempty whitespace-free string',
          kind(value),
        );
    }),
);

const medmockDuplicates = rule(
  'identity.medmock-duplicate',
  'Detect duplicate MedMock entity IDs across the analyzed dataset.',
  'medmock',
  (context, emit) => {
    const seen = new Map<string, string>();
    const mapping = context.input.medmockCsv;
    const composite =
      mapping?.collection === 'physicalSnapshots'
        ? ['physicalProfileId', 'date']
        : mapping?.collection === 'laboratoryResults'
          ? ['panelId', 'code']
          : mapping?.collection === 'familyHistoryEntries'
            ? ['familyHistoryId', 'entryNumber']
            : mapping?.collection === 'timelineEvents'
              ? ['timelineId', 'sequence']
              : undefined;
    if (composite) {
      const [first, second] = composite;
      if (first === undefined || second === undefined) return;
      for (const record of context.input.records) {
        if (!objectValue(record.value)) continue;
        const parent = record.value[first],
          component = record.value[second];
        if (medmockId(parent) && genericKey(component))
          unique(seen, JSON.stringify([parent, component]), pointer(record.path, second), emit);
      }
      return;
    }
    walkMedmock(context, (object, path) => {
      const value = own(object, 'id');
      if (medmockId(value)) unique(seen, value, pointer(path, 'id'), emit);
    });
  },
);

// R4 id lexical domain, deliberately not the narrower synthetic-generator policy.
function fhirId(value: Value): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 64 &&
    !/[^A-Za-z0-9.-]/.test(value)
  );
}

function version(object: HealthLintJsonObject): string | null {
  const meta = own(object, 'meta');
  if (!objectValue(meta)) return null;
  const value = own(meta, 'versionId');
  return fhirId(value) ? value : null;
}

function logicalKey(object: HealthLintJsonObject): string | undefined {
  const id = own(object, 'id');
  const type = own(object, 'resourceType');
  if (!fhirId(id) || typeof type !== 'string' || type.trim() === '') return undefined;
  return JSON.stringify([type, id, version(object)]);
}

function walkFhir(context: HealthLintContext, visit: Visitor): void {
  function resource(object: HealthLintJsonObject, path: string): void {
    visit(object, path);
    visitArray(object, path, 'contained', resource);
    if (object.resourceType === 'Bundle')
      visitArray(object, path, 'entry', (entry, location) =>
        visitObject(entry, location, 'resource', resource),
      );
  }
  roots(context, resource);
}

const fhirIds = rule(
  'identity.fhir-logical-id',
  'Check supplied R4 resource IDs and metadata version IDs.',
  'fhir-r4',
  (context, emit) => {
    function check(object: HealthLintJsonObject, path: string, key: string): void {
      const value = own(object, key);
      if (value !== undefined && !fhirId(value))
        emit(
          pointer(path, key),
          'Invalid FHIR logical or version identifier.',
          '1–64 ASCII letters, digits, hyphens or periods',
          kind(value),
        );
    }
    walkFhir(context, (object, path) => {
      check(object, path, 'id');
      visitObject(object, path, 'meta', (meta, location) => check(meta, location, 'versionId'));
    });
  },
);

const fhirDuplicates = rule(
  'identity.fhir-duplicate',
  'Detect duplicate logical identities in flat datasets and local resource scopes.',
  'fhir-r4',
  (context, emit) => {
    function check(seen: Map<string, string>, object: HealthLintJsonObject, path: string): void {
      const key = logicalKey(object);
      if (key !== undefined) unique(seen, key, pointer(path, 'id'), emit);
    }
    const flat = new Map<string, string>();
    roots(context, (object, path) => check(flat, object, path));
    walkFhir(context, (object, path) => {
      const contained = new Map<string, string>();
      visitArray(object, path, 'contained', (item, location) => {
        const id = own(item, 'id');
        if (fhirId(id)) unique(contained, id, pointer(location, 'id'), emit);
      });
      if (object.resourceType !== 'Bundle' || object.type === 'history') return;
      const unqualified = new Map<string, string>();
      visitArray(object, path, 'entry', (entry, location) => {
        // Explicit fullUrls define separate identities and are handled by the URL rule.
        if (!Object.hasOwn(entry, 'fullUrl'))
          visitObject(entry, location, 'resource', (item, resourcePath) =>
            check(unqualified, item, resourcePath),
          );
      });
    });
  },
);

function fullUrl(value: string): boolean {
  return (
    !/\s/.test(value) && /^[A-Za-z][A-Za-z0-9+.-]*:.+/.test(value) && !value.includes('/_history/')
  );
}

const fhirUrls = rule(
  'identity.fhir-bundle-fullurl',
  'Check supplied Bundle fullUrl identity syntax and duplicate URL/version pairs.',
  'fhir-r4',
  (context, emit) =>
    walkFhir(context, (object, path) => {
      if (object.resourceType !== 'Bundle') return;
      const seen = new Map<string, string>();
      visitArray(object, path, 'entry', (entry, location) => {
        const value = own(entry, 'fullUrl');
        if (value === undefined) return;
        const resource = own(entry, 'resource');
        const ownerPath = Object.hasOwn(entry, 'resource')
          ? pointer(location, 'resource')
          : location;
        const urlPath = pointer(location, 'fullUrl');
        if (typeof value !== 'string' || !fullUrl(value)) {
          // Wrong types and blank strings already have a structural diagnostic.
          if (typeof value === 'string' && value.trim() !== '')
            emit(
              urlPath,
              'Invalid Bundle fullUrl identity.',
              'absolute version-independent URI',
              kind(value),
              ownerPath,
            );
          return;
        }
        // R4 bdl-7 exempts history bundles from the URL/version uniqueness constraint.
        if (object.type !== 'history')
          unique(
            seen,
            JSON.stringify([value, objectValue(resource) ? version(resource) : null]),
            urlPath,
            emit,
            ownerPath,
          );
      });
    }),
);

export const HEALTHLINT_IDENTITY_RULES: readonly HealthLintRule[] = Object.freeze([
  generic,
  medmockIds,
  medmockDuplicates,
  fhirIds,
  fhirDuplicates,
  fhirUrls,
]);
