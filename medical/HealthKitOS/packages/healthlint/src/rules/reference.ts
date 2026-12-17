import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject as Obj,
  HealthLintJsonValue as Value,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

type Located = { value: Obj; path: string };
type Emit = (path: string, message: string) => void;
function object(value: Value | undefined): value is Obj {
  return value !== undefined && isJsonObject(value);
}
function text(value: Value | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function items(value: Value | undefined, path: string): Located[] {
  if (!Array.isArray(value)) return [];
  return (value as readonly Value[]).flatMap((item, index) =>
    object(item) ? [{ value: item, path: pointer(path, index) }] : [],
  );
}
function children(node: Located, field: string): Located[] {
  return items(node.value[field], pointer(node.path, field));
}
function roots(context: HealthLintContext): Located[] {
  const root = context.input.root;
  return object(root) ? [{ value: root, path: '' }] : items(root, '');
}
function rule(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  evaluate: (context: HealthLintContext, emit: Emit) => void,
  options: readonly string[] = [],
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'reference',
    severity: 'error',
    formats: Object.freeze([format]),
    evaluate(context: HealthLintContext): HealthLintIssue[] {
      if (Object.keys(context.options).some((optionName) => !options.includes(optionName)))
        throw new TypeError('Unknown reference option.');
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      evaluate(context, (path, message) => {
        let parent = path;
        while (parent !== '' && !indices.has(parent))
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'reference',
          severity: 'error',
          message,
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence
            ? { expected: 'consistent reference', actual: 'reference defect' }
            : {}),
        });
      });
      return issues;
    },
  });
}
function closed(context: HealthLintContext): boolean {
  const value = context.options.closed;
  if (value !== undefined && typeof value !== 'boolean')
    throw new TypeError('closed must be boolean.');
  return value === true;
}
function key(value: Value | undefined): string | undefined {
  return text(value) || (typeof value === 'number' && Number.isSafeInteger(value))
    ? JSON.stringify(value)
    : undefined;
}
const generic = rule(
  'reference.generic-keys',
  'Check explicitly configured foreign keys.',
  'generic',
  (context, emit) => {
    const contracts = context.options.references;
    if (contracts === undefined) return;
    if (!Array.isArray(contracts)) throw new TypeError('references must be an array.');
    const records = context.input.records.filter((record) => object(record.value));
    for (const contract of contracts as readonly Value[]) {
      if (
        !object(contract) ||
        !text(contract.field) ||
        !text(contract.targetField) ||
        Object.keys(contract).some((name) => name !== 'field' && name !== 'targetField')
      )
        throw new TypeError('Invalid foreign key contract.');
      const field = contract.field;
      const target = contract.targetField;
      const keys = new Set(
        records.map((record) =>
          key(
            Object.hasOwn(record.value as Obj, target) ? (record.value as Obj)[target] : undefined,
          ),
        ),
      );
      for (const record of records) {
        const value = Object.hasOwn(record.value as Obj, field)
          ? (record.value as Obj)[field]
          : undefined;
        if (value === undefined || value === null) continue;
        const identity = key(value);
        if (identity === undefined || !keys.has(identity))
          emit(pointer(record.path, field), 'Foreign key has no matching target.');
      }
    }
  },
  ['references'],
);
const collections = [
  'patients',
  'encounters',
  'conditions',
  'allergies',
  'medications',
  'observations',
  'laboratoryPanels',
  'procedures',
  'immunizations',
  'clinicalNotes',
];
type Entity = Located & { collection: string; owner?: string };
function medEntities(context: HealthLintContext): Entity[] {
  const entities: Entity[] = [];
  function record(node: Located): void {
    const patient = node.value.patient;
    const owner = object(patient) && text(patient.id) ? patient.id : undefined;
    if (object(patient))
      entities.push({
        value: patient,
        path: pointer(node.path, 'patient'),
        collection: 'patients',
      });
    for (const collection of collections)
      for (const child of children(node, collection))
        entities.push({ ...child, collection, ...(owner === undefined ? {} : { owner }) });
    for (const collection of ['physicalProfile', 'familyHistory', 'socialHistory', 'timeline']) {
      const value = node.value[collection];
      if (object(value))
        entities.push({
          value,
          path: pointer(node.path, collection),
          collection,
          ...(owner === undefined ? {} : { owner }),
        });
    }
  }
  for (const root of roots(context)) {
    if (Object.hasOwn(root.value, 'records'))
      for (const child of children(root, 'records')) record(child);
    else if (Object.hasOwn(root.value, 'patients') || Object.hasOwn(root.value, 'patient'))
      record(root);
  }
  return entities;
}
const eventCollections: Readonly<Record<string, string>> = {
  encounter: 'encounters',
  'encounter-end': 'encounters',
  'condition-onset': 'conditions',
  'condition-recorded': 'conditions',
  'condition-resolved': 'conditions',
  'allergy-onset': 'allergies',
  'allergy-recorded': 'allergies',
  'allergy-resolved': 'allergies',
  'medication-start': 'medications',
  'medication-end': 'medications',
  'vital-signs': 'observations',
  'laboratory-panel': 'laboratoryPanels',
  'laboratory-reported': 'laboratoryPanels',
  procedure: 'procedures',
  immunization: 'immunizations',
  'clinical-note': 'clinicalNotes',
  'family-history': 'familyHistory',
  'social-history': 'socialHistory',
  'physical-profile': 'physicalProfile',
};
const fields: Readonly<Record<string, string>> = {
  patientId: 'patients',
  encounterId: 'encounters',
  conditionId: 'conditions',
  conditionIds: 'conditions',
  reasonConditionIds: 'conditions',
  activeConditionIds: 'conditions',
  medicationIds: 'medications',
  observationIds: 'observations',
  laboratoryPanelIds: 'laboratoryPanels',
  procedureIds: 'procedures',
  immunizationIds: 'immunizations',
};
function medCheck(context: HealthLintContext, emit: Emit, ownership: boolean): void {
  const entities = medEntities(context);
  const index = new Map<string, Entity[]>();
  for (const entity of entities)
    if (text(entity.value.id)) {
      const group = index.get(entity.value.id) ?? [];
      group.push(entity);
      index.set(entity.value.id, group);
    }
  for (const entity of entities) {
    const owner =
      entity.owner ?? (text(entity.value.patientId) ? entity.value.patientId : undefined);
    function check(value: Value | undefined, path: string, collection?: string): void {
      if (!text(value)) return;
      const targets = (index.get(value) ?? []).filter(
        (target) => collection === undefined || target.collection === collection,
      );
      if (!ownership && targets.length === 0)
        emit(path, 'Referenced MedMock entity is missing or has the wrong kind.');
      if (ownership && owner !== undefined && targets.length === 1) {
        const target = targets[0];
        if (!target) return;
        const targetOwner =
          target.collection === 'patients'
            ? target.value.id
            : (target.owner ?? target.value.patientId);
        if (text(targetOwner) && targetOwner !== owner)
          emit(path, 'Reference belongs to a different patient.');
      }
    }
    for (const [field, collection] of Object.entries(fields)) {
      const value = entity.value[field];
      const path = pointer(entity.path, field);
      if (Array.isArray(value))
        (value as readonly Value[]).forEach((item, i) => check(item, pointer(path, i), collection));
      else check(value, path, collection);
    }
    if (entity.collection === 'timeline')
      for (const event of children(entity, 'events')) {
        const kind = event.value.kind;
        const collection =
          text(kind) && Object.hasOwn(eventCollections, kind) ? eventCollections[kind] : undefined;
        if (collection !== undefined)
          check(event.value.recordId, pointer(event.path, 'recordId'), collection);
        check(event.value.encounterId, pointer(event.path, 'encounterId'), 'encounters');
      }
  }
}
const medTargets = rule(
  'reference.medmock-targets',
  'Check references in complete MedMock wrappers.',
  'medmock',
  (context, emit) => medCheck(context, emit, false),
);
const medOwnership = rule(
  'reference.medmock-ownership',
  'Check patient ownership in MedMock wrappers.',
  'medmock',
  (context, emit) => medCheck(context, emit, true),
);

type Resource = Located & { url?: string };
function logical(resource: Resource): string | undefined {
  const { resourceType, id } = resource.value;
  return text(resourceType) && text(id) ? `${resourceType}/${id}` : undefined;
}
function version(resource: Resource): Value | undefined {
  const meta = resource.value.meta;
  return object(meta) ? meta.versionId : undefined;
}
function references(node: Located, visit: (node: Located) => void, resourceRoot = true): void {
  if (text(node.value.reference)) visit(node);
  for (const [field, value] of Object.entries(node.value)) {
    if (
      resourceRoot &&
      (field === 'contained' || (field === 'entry' && node.value.resourceType === 'Bundle'))
    )
      continue;
    const path = pointer(node.path, field);
    if (object(value)) references({ value, path }, visit, false);
    else for (const child of items(value, path)) references(child, visit, false);
  }
}
function fhirWalk(
  context: HealthLintContext,
  visit: (source: Resource, scope: Resource[], bundle: boolean, owner: Resource) => void,
): void {
  function walk(source: Resource, scope: Resource[], bundle: boolean, owner: Resource): void {
    visit(source, scope, bundle, owner);
    for (const child of children(source, 'contained')) walk(child, scope, bundle, owner);
    if (source.value.resourceType === 'Bundle') {
      const entries: Resource[] = [];
      for (const entry of children(source, 'entry'))
        if (object(entry.value.resource))
          entries.push({
            value: entry.value.resource,
            path: pointer(entry.path, 'resource'),
            ...(text(entry.value.fullUrl) ? { url: entry.value.fullUrl } : {}),
          });
      for (const entry of entries) walk(entry, entries, true, entry);
    }
  }
  const flat = roots(context);
  for (const root of flat) walk(root, flat, false, root);
}
function resolve(
  reference: string,
  source: Resource,
  scope: Resource[],
  owner: Resource,
  cache: WeakMap<Resource[], Map<string, Resource[]>>,
): Resource[] {
  if (reference === '#') return source.path === owner.path ? [] : [owner];
  if (reference.startsWith('#'))
    return children(owner, 'contained').filter((child) => child.value.id === reference.slice(1));
  const parts = reference.split('/_history/');
  const base = parts[0] ?? reference;
  const wantedVersion = parts[1];
  const relative = /^[A-Za-z][A-Za-z0-9]*\/[A-Za-z0-9.-]+$/.test(base);
  const sourceKey = logical(source);
  const origin = source.url ? source : owner;
  const originKey = source.url ? sourceKey : logical(owner);
  const service =
    origin.url && originKey && origin.url.endsWith(`/${originKey}`)
      ? origin.url.slice(0, -originKey.length)
      : undefined;
  let index = cache.get(scope);
  if (!index) {
    index = new Map<string, Resource[]>();
    const add = (name: string, target: Resource): void => {
      const entries = index?.get(name) ?? [];
      if (!entries.includes(target)) entries.push(target);
      index?.set(name, entries);
    };
    for (const target of scope) {
      const targetKey = logical(target);
      if (target.url) add(target.url, target);
      if (targetKey) {
        add(targetKey, target);
        if (!target.url) add(`https://healthkitos.invalid/fhir/${targetKey}`, target);
      }
    }
    cache.set(scope, index);
  }
  const candidates = index.get(base) ?? [];
  return candidates.filter((target) => {
    if (relative && service && target.url && target.url !== `${service}${base}`) return false;
    return wantedVersion === undefined || version(target) === wantedVersion;
  });
}
// These resource types have a direct subject and encounter relationship.
const encounterSubjectTypes = new Set([
  'Observation',
  'Condition',
  'Procedure',
  'MedicationRequest',
  'DiagnosticReport',
]);
function patientConsistency(
  source: Resource,
  scope: Resource[],
  owner: Resource,
  cache: WeakMap<Resource[], Map<string, Resource[]>>,
  emit: Emit,
): void {
  if (!text(source.value.resourceType) || !encounterSubjectTypes.has(source.value.resourceType))
    return;
  function target(
    value: Value | undefined,
    from: Resource,
    container: Resource,
    kind: string,
  ): Resource | undefined {
    if (!object(value) || !text(value.reference)) return undefined;
    if (
      value.type !== undefined &&
      value.type !== kind &&
      value.type !== `http://hl7.org/fhir/StructureDefinition/${kind}`
    )
      return undefined;
    const matches = resolve(value.reference, from, scope, container, cache);
    const match = matches.length === 1 ? matches[0] : undefined;
    return match?.value.resourceType === kind ? match : undefined;
  }
  const patient = target(source.value.subject, source, owner, 'Patient');
  const encounter = target(source.value.encounter, source, owner, 'Encounter');
  if (!patient || !encounter) return;
  const encounterOwner = encounter.path.startsWith(`${owner.path}/contained/`) ? owner : encounter;
  const encounterPatient = target(encounter.value.subject, encounter, encounterOwner, 'Patient');
  if (!encounterPatient || patient.path === encounterPatient.path) return;
  // Historical versions and aliases with the same logical identity are not
  // sufficient evidence of different patients. Contained IDs are local only.
  const patientKey = logical(patient);
  if (
    patientKey !== undefined &&
    patientKey === logical(encounterPatient) &&
    !patient.path.includes('/contained/') &&
    !encounterPatient.path.includes('/contained/')
  )
    return;
  emit(
    pointer(pointer(source.path, 'encounter'), 'reference'),
    'Encounter and clinical resource reference different patients.',
  );
}
function fhirCheck(
  context: HealthLintContext,
  emit: Emit,
  mode: 'flat' | 'bundle' | 'contained' | 'type',
): void {
  const strict = closed(context);
  const cache = new WeakMap<Resource[], Map<string, Resource[]>>();
  fhirWalk(context, (source, scope, bundle, owner) => {
    if ((mode === 'flat' && bundle) || (mode === 'bundle' && !bundle)) return;
    if (mode === 'type') patientConsistency(source, scope, owner, cache, emit);
    references(source, (node) => {
      const ref = node.value.reference;
      if (!text(ref)) return;
      const fragment = ref.startsWith('#');
      if (
        (mode === 'contained' && !fragment) ||
        ((mode === 'flat' || mode === 'bundle') && fragment)
      )
        return;
      const targets = resolve(ref, source, scope, owner, cache);
      const path = pointer(node.path, 'reference');
      if (mode === 'type') {
        const declared = node.value.type;
        const actual = targets.length === 1 ? targets[0]?.value.resourceType : undefined;
        if (
          text(declared) &&
          text(actual) &&
          declared !== actual &&
          declared !== `http://hl7.org/fhir/StructureDefinition/${actual}`
        )
          emit(pointer(node.path, 'type'), 'Reference type disagrees with resolved resource.');
      } else if (targets.length > 1) emit(path, 'Reference resolves ambiguously.');
      else if (
        targets.length === 0 &&
        (fragment ||
          (bundle && /^urn:(uuid|oid):/.test(ref)) ||
          (strict &&
            (/^[A-Za-z][A-Za-z0-9]*\/[A-Za-z0-9.-]+(?:\/_history\/[A-Za-z0-9.-]+)?$/.test(ref) ||
              ref.startsWith('https://healthkitos.invalid/fhir/'))))
      )
        emit(path, 'Reference target is missing from the applicable scope.');
    });
  });
}
const fhirTargets = rule(
  'reference.fhir-targets',
  'Resolve flat FHIR references with optional closed scope.',
  'fhir-r4',
  (context, emit) => fhirCheck(context, emit, 'flat'),
  ['closed'],
);
const fhirContained = rule(
  'reference.fhir-contained',
  'Resolve contained FHIR references locally.',
  'fhir-r4',
  (context, emit) => fhirCheck(context, emit, 'contained'),
);
const fhirType = rule(
  'reference.fhir-type',
  'Compare resolved FHIR resource types and selected encounter patient relationships.',
  'fhir-r4',
  (context, emit) => fhirCheck(context, emit, 'type'),
);
const fhirBundle = rule(
  'reference.fhir-bundle',
  'Resolve references inside their Bundle scope.',
  'fhir-r4',
  (context, emit) => fhirCheck(context, emit, 'bundle'),
  ['closed'],
);
export const HEALTHLINT_REFERENCE_RULES: readonly HealthLintRule[] = Object.freeze([
  generic,
  medTargets,
  medOwnership,
  fhirTargets,
  fhirContained,
  fhirType,
  fhirBundle,
]);
