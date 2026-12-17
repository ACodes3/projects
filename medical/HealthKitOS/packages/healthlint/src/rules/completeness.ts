import { medmockAddress, medmockContact, scenarioCollections } from '../adapters/detect.js';
import { csvColumnPath, csvColumnValue } from '../adapters/medmock-csv.js';
import { medmockCsvColumns } from '../adapters/medmock-csv-schema.js';
import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue, HealthLintSeverity } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject,
  HealthLintJsonValue,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

type Value = HealthLintJsonValue | undefined;
type Visitor = (object: HealthLintJsonObject, path: string) => void;
type Emit = (path: string, expected: string, actual: string) => void;

function own(object: HealthLintJsonObject, key: string): Value {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

function objectValue(value: Value): value is HealthLintJsonObject {
  return value !== undefined && isJsonObject(value);
}

// Completeness is not type checking: a present, nonblank value of the wrong type
// is left to structural or semantic rules. Never treat zero or false as missing.
function absence(value: Value): string | undefined {
  if (value === undefined) return 'missing';
  if (value === null) return 'null';
  if (typeof value === 'string' && value.trim() === '') return 'blank string';
  return undefined;
}

function fields(
  object: HealthLintJsonObject,
  path: string,
  keys: readonly string[],
  emit: Emit,
): void {
  for (const key of keys) {
    const missing = absence(own(object, key));
    if (missing !== undefined) emit(pointer(path, key), 'present nonblank value', missing);
  }
}

function nullableFields(
  object: HealthLintJsonObject,
  path: string,
  keys: readonly string[],
  emit: Emit,
): void {
  for (const key of keys) {
    const value = own(object, key);
    if (value === undefined || (typeof value === 'string' && value.trim() === '')) {
      emit(
        pointer(path, key),
        'present value or explicit null',
        value === undefined ? 'missing' : 'blank string',
      );
    }
  }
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
  formats: readonly HealthLintResolvedFormat[],
  severity: HealthLintSeverity,
  evaluate: (context: HealthLintContext, emit: Emit) => void,
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'completeness' as const,
    severity,
    formats: Object.freeze([...formats]),
    evaluate(context: HealthLintContext): readonly HealthLintIssue[] {
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      evaluate(context, (path, expected, actual) => {
        let parent = path;
        while (!indices.has(parent) && parent !== '')
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'completeness',
          severity,
          message: 'Required information is absent or empty.',
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence ? { expected, actual } : {}),
        });
      });
      return issues;
    },
  });
}

const generic = rule(
  'completeness.generic-fields',
  'Check caller-selected required top-level fields in generic records.',
  ['generic'],
  'error',
  (context, emit) => {
    if (Object.keys(context.options).some((key) => key !== 'requiredFields')) {
      throw new TypeError('Unknown generic completeness option.');
    }
    const required = own(context.options, 'requiredFields');
    if (required === undefined) return;
    if (
      !Array.isArray(required) ||
      required.some((key) => typeof key !== 'string' || key.trim() === '') ||
      new Set(required).size !== required.length
    ) {
      throw new TypeError('Expected distinct nonblank required field names.');
    }
    for (const record of context.input.records) {
      if (objectValue(record.value))
        fields(record.value, record.path, required as readonly string[], emit);
    }
  },
);

const patientKeys = [
  'id',
  'givenName',
  'familyName',
  'birthDate',
  'age',
  'administrativeGender',
  'referenceDate',
  'active',
  'synthetic',
] as const;
const entityKeys = ['id', 'patientId', 'synthetic'] as const;
const codedKeys = ['code', 'codeSystem', 'display'] as const;
const baseFields: Readonly<Record<string, readonly string[]>> = Object.freeze({
  encounters: ['type', 'status', 'startDate'],
  conditions: [...codedKeys, 'clinicalStatus', 'onsetDate', 'recordedDate'],
  allergies: [
    ...codedKeys,
    'type',
    'category',
    'clinicalStatus',
    'criticality',
    'onsetDate',
    'recordedDate',
  ],
  medications: [...codedKeys, 'status', 'authoredDate'],
  observations: [...codedKeys, 'category', 'status', 'value', 'unit', 'effectiveDate'],
});

function patient(
  object: HealthLintJsonObject,
  path: string,
  emit: Emit,
  requireContactDetails = false,
): void {
  fields(object, path, patientKeys, emit);
  if (requireContactDetails) fields(object, path, ['address', 'contact'], emit);
  visitObject(object, path, 'address', (address, location) =>
    addressFields(address, location, emit),
  );
  visitObject(object, path, 'contact', (contact, location) =>
    contactFields(contact, location, emit),
  );
}

function addressFields(address: HealthLintJsonObject, location: string, emit: Emit): void {
  fields(
    address,
    location,
    ['line', 'city', 'postalCode', 'country', 'countryCode', 'synthetic'],
    emit,
  );
  if (Array.isArray(address.line) && address.line.length === 0)
    emit(pointer(location, 'line'), 'nonempty address line array', 'empty array');
}

function contactFields(contact: HealthLintJsonObject, location: string, emit: Emit): void {
  fields(contact, location, ['email', 'phone', 'synthetic'], emit);
  for (const key of ['email', 'phone'])
    visitObject(contact, location, key, (point, pointPath) => {
      fields(point, pointPath, ['system', 'value', 'use', 'synthetic'], emit);
    });
}

function baseEntity(
  object: HealthLintJsonObject,
  path: string,
  collection: string,
  emit: Emit,
): void {
  fields(object, path, [...entityKeys, ...(baseFields[collection] ?? [])], emit);
  if (
    (collection === 'conditions' || collection === 'allergies') &&
    object.clinicalStatus === 'resolved'
  )
    fields(object, path, ['resolvedDate'], emit);
  if (
    (collection === 'encounters' && object.status === 'finished') ||
    (collection === 'medications' && (object.status === 'completed' || object.status === 'stopped'))
  )
    fields(object, path, ['endDate'], emit);
}

function isClinical(object: HealthLintJsonObject): boolean {
  return ['patient', 'ruleVersion', 'physicalProfile', 'clinicalNotes', 'timeline'].some((key) =>
    Object.hasOwn(object, key),
  );
}

function walkMedmock(
  context: HealthLintContext,
  record: Visitor,
  scenario: (object: HealthLintJsonObject, path: string) => void,
  wrapper: Visitor,
): void {
  roots(context, (object, path) => {
    if (Object.hasOwn(object, 'records')) {
      wrapper(object, path);
      visitArray(object, path, 'records', record);
    } else if (Object.hasOwn(object, 'patients')) scenario(object, path);
    else record(object, path);
  });
}

// A mapped table contains only its exported fields, not every field of a complete
// clinical record. Check its own schema and retain the conditional requirements
// from the independent-record contracts without demanding missing tables.
function mappedCsv(context: HealthLintContext, emit: Emit): void {
  const mapping = context.input.medmockCsv;
  if (!mapping) return;
  const columns = medmockCsvColumns(mapping) ?? [];
  for (const record of context.input.records) {
    const value = record.value;
    if (!objectValue(value)) continue;
    for (const column of columns) {
      if (column.presence !== 'required') continue;
      const missing = absence(csvColumnValue(value, column));
      if (missing !== undefined)
        emit(csvColumnPath(column, record.path), 'present nonblank value', missing);
    }
    if (mapping.collection === 'patients') {
      if (mapping.schema === 'scenario') {
        visitObject(value, record.path, 'address', (address, location) =>
          addressFields(address, location, emit),
        );
        visitObject(value, record.path, 'contact', (contact, location) =>
          contactFields(contact, location, emit),
        );
      } else {
        visitObject(value, record.path, 'address', (address, location) => {
          if (Array.isArray(address.line) && address.line.length === 0)
            emit(pointer(location, 'line'), 'nonempty address line array', 'empty array');
        });
      }
    }
    if (
      (mapping.collection === 'conditions' || mapping.collection === 'allergies') &&
      value.clinicalStatus === 'resolved'
    )
      fields(value, record.path, ['resolvedDate'], emit);
    if (
      (mapping.collection === 'encounters' &&
        mapping.schema === 'scenario' &&
        value.status === 'finished') ||
      (mapping.collection === 'medications' &&
        (value.status === 'completed' || value.status === 'stopped'))
    )
      fields(value, record.path, ['endDate'], emit);
  }
}

const medmock = rule(
  'completeness.medmock-records',
  'Check required MedMock patient, scenario and independent record information.',
  ['medmock'],
  'error',
  (context, emit) => {
    if (context.input.medmockCsv) {
      mappedCsv(context, emit);
      return;
    }
    walkMedmock(
      context,
      (object, path) => {
        if (isClinical(object)) return;
        if (
          ['givenName', 'familyName', 'birthDate', 'administrativeGender', 'age'].some((key) =>
            Object.hasOwn(object, key),
          )
        ) {
          patient(object, path, emit);
          return;
        }
        if (medmockAddress(object)) {
          addressFields(object, path, emit);
          return;
        }
        if (medmockContact(object)) {
          contactFields(object, path, emit);
          return;
        }
        const system = object.codeSystem;
        const collection =
          system === 'healthkitos-condition'
            ? 'conditions'
            : system === 'healthkitos-allergy'
              ? 'allergies'
              : system === 'healthkitos-medication'
                ? 'medications'
                : system === 'healthkitos-observation'
                  ? 'observations'
                  : Object.hasOwn(object, 'patientId') && Object.hasOwn(object, 'startDate')
                    ? 'encounters'
                    : undefined;
        if (collection !== undefined) baseEntity(object, path, collection, emit);
      },
      (object, path) => {
        fields(object, path, ['synthetic'], emit);
        // Collection presence/shape is already checked by structure.medmock-collections.
        for (const collection of scenarioCollections)
          visitArray(object, path, collection, (item, location) => {
            if (collection === 'patients') patient(item, location, emit);
            else baseEntity(item, location, collection, emit);
          });
      },
      (object, path) => fields(object, path, ['synthetic'], emit),
    );
  },
);

const clinicalCollections = [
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
const clinicalFields: Readonly<Record<string, readonly string[]>> = Object.freeze({
  conditions: ['course', 'phenotype', 'severity', 'symptoms'],
  allergies: ['reactions', 'severity', 'excludedMedicationCodes', 'excludedVaccineCodes'],
  medications: ['conditionId', 'encounterId', 'dose', 'indication'],
  encounters: [
    'reason',
    'reasons',
    'reasonConditionIds',
    'activeConditionIds',
    'symptoms',
    'outcome',
  ],
  observations: ['encounterId', 'measurementSetId', 'measuredAt'],
  laboratoryPanels: [
    'encounterId',
    'conditionIds',
    'code',
    'collectedAt',
    'reportedAt',
    'specimen',
    'fasting',
    'status',
    'results',
  ],
  procedures: [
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
  ],
  immunizations: [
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
  ],
  clinicalNotes: [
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
  ],
});

function clinicalRecord(object: HealthLintJsonObject, path: string, emit: Emit): void {
  // The structural rule already requires the patient object, so do not repeat it.
  fields(
    object,
    path,
    [
      'synthetic',
      'ruleVersion',
      'profile',
      'physicalProfile',
      ...clinicalCollections,
      'familyHistory',
      'socialHistory',
      'timeline',
    ],
    emit,
  );
  visitObject(object, path, 'patient', (value, location) => patient(value, location, emit, true));
  for (const collection of clinicalCollections)
    visitArray(object, path, collection, (item, location) => {
      baseEntity(item, location, collection, emit);
      fields(item, location, clinicalFields[collection] ?? [], emit);
      if (collection === 'medications') {
        nullableFields(item, location, ['intendedDurationDays', 'reviewDate'], emit);
        visitObject(item, location, 'dose', (dose, dosePath) =>
          fields(
            dose,
            dosePath,
            [
              'amount',
              'unit',
              'route',
              'frequency',
              'maxAdministrationsPerDay',
              'formulation',
              'administration',
            ],
            emit,
          ),
        );
      }
      if (collection === 'laboratoryPanels') {
        if (Array.isArray(item.results) && item.results.length === 0)
          emit(pointer(location, 'results'), 'nonempty result array', 'empty array');
        visitArray(item, location, 'results', (result, resultPath) => {
          fields(
            result,
            resultPath,
            ['code', 'display', 'value', 'unit', 'reference', 'interpretation'],
            emit,
          );
          visitObject(result, resultPath, 'reference', (interval, intervalPath) =>
            fields(interval, intervalPath, ['low', 'high', 'unit', 'population'], emit),
          );
        });
      }
    });
  visitObject(object, path, 'physicalProfile', (profile, location) => {
    fields(profile, location, [...entityKeys, 'baseline', 'snapshots'], emit);
    const measurement: Visitor = (value, measurementPath) =>
      fields(value, measurementPath, ['date', 'heightCm', 'weightKg', 'bmi'], emit);
    visitObject(profile, location, 'baseline', measurement);
    visitArray(profile, location, 'snapshots', measurement);
  });
  visitObject(object, path, 'familyHistory', (history, location) => {
    fields(history, location, [...entityKeys, 'recordedDate', 'entries'], emit);
    visitArray(history, location, 'entries', (entry, entryPath) =>
      fields(
        entry,
        entryPath,
        ['relationship', 'conditionCode', 'conditionDisplay', 'onsetAge'],
        emit,
      ),
    );
  });
  visitObject(object, path, 'socialHistory', (history, location) => {
    fields(
      history,
      location,
      [
        ...entityKeys,
        'recordedDate',
        'smokingStatus',
        'cigarettesPerDay',
        'smokingYears',
        'alcoholUnitsPerWeek',
        'activityMinutesPerWeek',
        'occupation',
        'livingArrangement',
      ],
      emit,
    );
    nullableFields(history, location, ['smokingStartedDate', 'smokingStoppedDate'], emit);
  });
  visitObject(object, path, 'timeline', (timeline, location) => {
    fields(timeline, location, [...entityKeys, 'startDate', 'endDate', 'events'], emit);
    visitArray(timeline, location, 'events', (event, eventPath) =>
      fields(event, eventPath, ['date', 'kind', 'recordId'], emit),
    );
  });
}

const clinical = rule(
  'completeness.medmock-clinical',
  'Check required fields in complete MedMock clinical records and their nested models.',
  ['medmock'],
  'error',
  (context, emit) => {
    if (context.input.medmockCsv) return;
    roots(context, (object, path) => {
      if (Object.hasOwn(object, 'records'))
        visitArray(object, path, 'records', (value, location) =>
          clinicalRecord(value, location, emit),
        );
      else if (!Object.hasOwn(object, 'patients') && isClinical(object))
        clinicalRecord(object, path, emit);
    });
  },
);

// Selected R4 elements only, not a profile validator. Primitive extensions can
// legitimately carry information without a primitive value; do not require id,
// name, birthDate, subject on Observation, or synthetic-only fields on external FHIR.
const fhirRequired: Readonly<Record<string, readonly string[]>> = Object.freeze({
  Encounter: ['status', 'class'],
  Condition: ['subject'],
  AllergyIntolerance: ['patient'],
  MedicationRequest: ['status', 'intent', 'subject'],
  Observation: ['status', 'code'],
  DiagnosticReport: ['status', 'code'],
  Procedure: ['status', 'subject'],
  Immunization: ['status', 'vaccineCode', 'patient'],
  FamilyMemberHistory: ['status', 'patient', 'relationship'],
  DocumentReference: ['status'],
  Composition: ['status', 'type', 'date', 'title'],
  MedicationStatement: ['status', 'subject'],
});
const primitiveKeys = new Set([
  'status',
  'intent',
  'date',
  'title',
  'type',
  'method',
  'url',
  'occurrenceDateTime',
  'occurrenceString',
]);

function hasPrimitiveExtension(object: HealthLintJsonObject, key: string): boolean {
  const extension = own(object, `_${key}`);
  return (
    objectValue(extension) &&
    Array.isArray(extension.extension) &&
    extension.extension.some(
      (item: HealthLintJsonValue) =>
        objectValue(item) && typeof item.url === 'string' && item.url.trim() !== '',
    )
  );
}

function fhirPresent(object: HealthLintJsonObject, key: string, primitive: boolean): boolean {
  return (
    absence(own(object, key)) === undefined || (primitive && hasPrimitiveExtension(object, key))
  );
}

function fhirField(
  object: HealthLintJsonObject,
  path: string,
  key: string,
  emit: Emit,
  primitive: boolean,
): void {
  if (!fhirPresent(object, key, primitive))
    emit(
      pointer(path, key),
      'present FHIR element or applicable primitive extension',
      absence(own(object, key)) ?? 'missing',
    );
}

function choice(
  object: HealthLintJsonObject,
  path: string,
  keys: readonly string[],
  name: string,
  emit: Emit,
): void {
  if (!keys.some((key) => fhirPresent(object, key, primitiveKeys.has(key))))
    emit(pointer(path, name), 'at least one supported choice element', 'missing or empty choice');
}

function nonemptyArray(object: HealthLintJsonObject, path: string, key: string, emit: Emit): void {
  const value = own(object, key);
  const missing = absence(value);
  if (missing !== undefined || (Array.isArray(value) && value.length === 0))
    emit(pointer(path, key), 'nonempty array', missing ?? 'empty array');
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

const fhir = rule(
  'completeness.fhir-required-elements',
  'Check selected required R4 elements without imposing synthetic fixture fields.',
  ['fhir-r4'],
  'error',
  (context, emit) =>
    walkFhir(context, (object, path) => {
      const type = object.resourceType;
      if (typeof type !== 'string') return;
      const keys = Object.hasOwn(fhirRequired, type) ? (fhirRequired[type] ?? []) : [];
      for (const key of keys)
        fhirField(
          object,
          path,
          key,
          emit,
          primitiveKeys.has(key) && !(type === 'Composition' && key === 'type'),
        );
      if (type === 'MedicationRequest' || type === 'MedicationStatement')
        choice(
          object,
          path,
          ['medicationCodeableConcept', 'medicationReference'],
          'medication[x]',
          emit,
        );
      if (type === 'Immunization')
        choice(object, path, ['occurrenceDateTime', 'occurrenceString'], 'occurrence[x]', emit);
      if (type === 'Composition') nonemptyArray(object, path, 'author', emit);
      if (type === 'DocumentReference') {
        nonemptyArray(object, path, 'content', emit);
        visitArray(object, path, 'content', (item, location) =>
          fhirField(item, location, 'attachment', emit, false),
        );
      }
    }),
);

const bundle = rule(
  'completeness.fhir-bundle',
  'Check required Bundle type and supplied request/response metadata fields.',
  ['fhir-r4'],
  'error',
  (context, emit) =>
    walkFhir(context, (object, path) => {
      if (object.resourceType !== 'Bundle') return;
      if (object.type === 'document') {
        fhirField(object, path, 'identifier', emit, false);
        visitObject(object, path, 'identifier', (identifier, location) =>
          fields(identifier, location, ['system', 'value'], emit),
        );
      }
      // Present blank/null type already receives a structural finding.
      if (!Object.hasOwn(object, 'type')) fhirField(object, path, 'type', emit, true);
      visitArray(object, path, 'entry', (entry, location) => {
        if (object.type === 'transaction' || object.type === 'batch')
          fhirField(entry, location, 'request', emit, false);
        if (object.type === 'transaction-response' || object.type === 'batch-response')
          fhirField(entry, location, 'response', emit, false);
        visitObject(entry, location, 'request', (request, requestPath) => {
          fhirField(request, requestPath, 'method', emit, true);
          fhirField(request, requestPath, 'url', emit, true);
        });
        visitObject(entry, location, 'response', (response, responsePath) =>
          fhirField(response, responsePath, 'status', emit, true),
        );
      });
    }),
);

/** Stable completeness registration order, following the structural catalog. */
export const HEALTHLINT_COMPLETENESS_RULES: readonly HealthLintRule[] = Object.freeze([
  generic,
  medmock,
  clinical,
  fhir,
  bundle,
]);
