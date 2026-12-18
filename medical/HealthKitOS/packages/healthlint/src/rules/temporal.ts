import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject as Obj,
  HealthLintJsonValue as Value,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

type Kind = 'date' | 'dateTime' | 'instant' | 'day' | 'utc';
type Located = { value: Obj; path: string };
type Point = { second: number; fraction: string };
type Span = { first: Point; last: Point; exclusive: boolean; calendar: boolean; leap: boolean };
type Emit = (path: string, message: string) => void;
function object(value: Value | undefined): value is Obj {
  return value !== undefined && isJsonObject(value);
}
function own(value: Obj, field: string): Value | undefined {
  return Object.hasOwn(value, field) ? value[field] : undefined;
}
function present(value: Value | undefined): value is Exclude<Value, null> {
  return value !== undefined && value !== null;
}
function at(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime() / 1000;
}
function point(second: number, fraction = ''): Point {
  return { second, fraction };
}
function compare(a: Point, b: Point): number {
  if (a.second !== b.second) return a.second < b.second ? -1 : 1;
  const length = Math.max(a.fraction.length, b.fraction.length);
  const left = a.fraction.padEnd(length, '0');
  const right = b.fraction.padEnd(length, '0');
  return left < right ? -1 : left > right ? 1 : 0;
}
function parse(value: Value | undefined, kind: Kind): Span | undefined {
  if (typeof value !== 'string' || value.trim() !== value) return undefined;
  const match =
    /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2}))?)?)?$/.exec(
      value,
    );
  if (!match) return undefined;
  const [, y, m, d, h, min, sec, fraction, zone] = match;
  const year = Number(y),
    month = Number(m ?? '1'),
    day = Number(d ?? '1');
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const start = at(year, month, day);
  if (new Date(start * 1000).getUTCDate() !== day) return undefined;
  if ((kind === 'date' || kind === 'day') && h !== undefined) return undefined;
  if (kind === 'day' && d === undefined) return undefined;
  if ((kind === 'instant' || kind === 'utc') && h === undefined) return undefined;
  if (h === undefined) {
    const end =
      d !== undefined
        ? start + 86400
        : m !== undefined
          ? at(year, month + 1, 1)
          : at(year + 1, 1, 1);
    return { first: point(start), last: point(end), exclusive: true, calendar: true, leap: false };
  }
  const hour = Number(h),
    minute = Number(min),
    second = Number(sec);
  if (hour > 23 || minute > 59 || second > 60 || zone === undefined) return undefined;
  if (kind === 'utc' && (zone !== 'Z' || second === 60 || fraction?.length !== 3)) return undefined;
  let offset = 0;
  if (zone !== 'Z') {
    const zh = Number(zone.slice(1, 3)),
      zm = Number(zone.slice(4, 6));
    if (zh > 14 || zm > 59 || (zh === 14 && zm !== 0)) return undefined;
    offset = (zh * 60 + zm) * 60 * (zone.startsWith('-') ? -1 : 1);
  }
  const exact = point(start + hour * 3600 + minute * 60 + second - offset, fraction);
  return { first: exact, last: exact, exclusive: false, calendar: false, leap: second === 60 };
}
// Calendar-only precision has no timezone. Compare like domains only; no invented timezone.
function reversed(a: Span | undefined, b: Span | undefined): boolean {
  if (!a || !b || a.calendar !== b.calendar || a.leap || b.leap) return false;
  const order = compare(a.first, b.last);
  return order > 0 || (order === 0 && b.exclusive);
}
function* walk(value: Value, path = ''): Generator<Located> {
  if (object(value)) {
    yield { value, path };
    for (const [field, child] of Object.entries(value)) yield* walk(child, pointer(path, field));
  } else if (Array.isArray(value)) {
    for (const [index, child] of value.entries()) yield* walk(child as Value, pointer(path, index));
  }
}
function children(node: Located, field: string): Located[] {
  const value = own(node.value, field);
  return Array.isArray(value)
    ? (value as readonly Value[]).flatMap((child, index) =>
        object(child) ? [{ value: child, path: pointer(pointer(node.path, field), index) }] : [],
      )
    : [];
}
function objectChild(node: Located, field: string): Located | undefined {
  const value = own(node.value, field);
  return object(value) ? { value, path: pointer(node.path, field) } : undefined;
}
function rule(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  evaluate: (context: HealthLintContext, emit: Emit) => void,
  allowed: readonly string[] = [],
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'temporal',
    severity: 'error',
    formats: Object.freeze([format]),
    evaluate(context: HealthLintContext): HealthLintIssue[] {
      if (Object.keys(context.options).some((optionName) => !allowed.includes(optionName)))
        throw new TypeError('Unknown temporal option.');
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      evaluate(context, (path, message) => {
        let parent = path;
        while (parent !== '' && !indices.has(parent))
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'temporal',
          severity: 'error',
          message,
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence
            ? { expected: 'valid temporal value or order', actual: 'temporal defect' }
            : {}),
        });
      });
      return issues;
    },
  });
}
function check(node: Located, field: string, kind: Kind, emit: Emit): void {
  const value = own(node.value, field);
  if (present(value) && !parse(value, kind))
    emit(pointer(node.path, field), 'Invalid temporal value for the applicable format.');
}
function ordered(node: Located, start: string, end: string, kind: Kind, emit: Emit): void {
  if (reversed(parse(own(node.value, start), kind), parse(own(node.value, end), kind)))
    emit(pointer(node.path, end), 'Temporal endpoint precedes its start.');
}
function fieldName(value: Value | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
const generic = rule(
  'temporal.generic-fields',
  'Validate explicitly configured temporal fields.',
  'generic',
  (context, emit) => {
    const contracts = context.options.fields;
    if (contracts === undefined) return;
    if (!Array.isArray(contracts)) throw new TypeError('fields must be an array.');
    const seen = new Set<string>();
    for (const contract of contracts as readonly Value[]) {
      if (
        !object(contract) ||
        !fieldName(contract.field) ||
        (contract.kind !== 'date' &&
          contract.kind !== 'dateTime' &&
          contract.kind !== 'instant' &&
          contract.kind !== 'day') ||
        Object.keys(contract).some((name) => name !== 'field' && name !== 'kind') ||
        seen.has(contract.field)
      )
        throw new TypeError('Invalid temporal field contract.');
      seen.add(contract.field);
      for (const record of context.input.records)
        if (object(record.value))
          check({ value: record.value, path: record.path }, contract.field, contract.kind, emit);
    }
  },
  ['fields'],
);
const genericOrder = rule(
  'temporal.generic-order',
  'Validate explicitly configured temporal ordering.',
  'generic',
  (context, emit) => {
    const contracts = context.options.pairs;
    if (contracts === undefined) return;
    if (!Array.isArray(contracts)) throw new TypeError('pairs must be an array.');
    for (const contract of contracts as readonly Value[]) {
      if (
        !object(contract) ||
        !fieldName(contract.start) ||
        !fieldName(contract.end) ||
        contract.start === contract.end ||
        Object.keys(contract).some((name) => name !== 'start' && name !== 'end')
      )
        throw new TypeError('Invalid temporal order contract.');
      for (const record of context.input.records)
        if (object(record.value))
          ordered(
            { value: record.value, path: record.path },
            contract.start,
            contract.end,
            'dateTime',
            emit,
          );
    }
  },
  ['pairs'],
);
const medDays = [
  'birthDate',
  'referenceDate',
  'startDate',
  'endDate',
  'onsetDate',
  'recordedDate',
  'resolvedDate',
  'authoredDate',
  'reviewDate',
  'effectiveDate',
  'smokingStartedDate',
  'smokingStoppedDate',
  'date',
];
const medTimes = [
  'measuredAt',
  'collectedAt',
  'reportedAt',
  'performedAt',
  'administeredAt',
  'authoredAt',
];
const medValues = rule(
  'temporal.medmock-values',
  'Check MedMock calendar dates and UTC timestamps.',
  'medmock',
  (context, emit) => {
    for (const node of walk(context.input.root)) {
      for (const field of medDays) check(node, field, 'day', emit);
      for (const field of medTimes) check(node, field, 'utc', emit);
    }
  },
);
const medOrder = rule(
  'temporal.medmock-order',
  'Check MedMock local temporal relationships.',
  'medmock',
  (context, emit) => {
    for (const node of walk(context.input.root)) {
      for (const [start, end] of [
        ['birthDate', 'referenceDate'],
        ['startDate', 'endDate'],
        ['onsetDate', 'recordedDate'],
        ['recordedDate', 'resolvedDate'],
        ['authoredDate', 'endDate'],
        ['smokingStartedDate', 'smokingStoppedDate'],
        ['smokingStartedDate', 'recordedDate'],
        ['smokingStoppedDate', 'recordedDate'],
      ] as const)
        ordered(node, start, end, 'day', emit);
      ordered(node, 'collectedAt', 'reportedAt', 'utc', emit);
      const authored = parse(own(node.value, 'authoredDate'), 'day');
      const review = parse(own(node.value, 'reviewDate'), 'day');
      if (authored && review && compare(authored.first, review.first) >= 0)
        emit(
          pointer(node.path, 'reviewDate'),
          'Medication review date must follow its authored date.',
        );
      const measured = own(node.value, 'measuredAt'),
        effective = own(node.value, 'effectiveDate');
      if (
        typeof measured === 'string' &&
        typeof effective === 'string' &&
        parse(measured, 'utc') &&
        parse(effective, 'day') &&
        measured.slice(0, 10) !== effective
      )
        emit(
          pointer(node.path, 'measuredAt'),
          'Measurement timestamp disagrees with its effective date.',
        );
      const events =
        Object.hasOwn(node.value, 'startDate') && Object.hasOwn(node.value, 'endDate')
          ? children(node, 'events')
          : [];
      for (const event of events) {
        const date = parse(own(event.value, 'date'), 'day');
        if (
          reversed(parse(own(node.value, 'startDate'), 'day'), date) ||
          reversed(date, parse(own(node.value, 'endDate'), 'day'))
        )
          emit(pointer(event.path, 'date'), 'Timeline event lies outside its timeline bounds.');
      }
      for (let index = 1; index < events.length; index += 1) {
        const previous = events[index - 1],
          current = events[index];
        if (
          previous &&
          current &&
          reversed(
            parse(own(previous.value, 'date'), 'day'),
            parse(own(current.value, 'date'), 'day'),
          )
        )
          emit(pointer(current.path, 'date'), 'Timeline event precedes the previous event.');
      }
    }
  },
);
function uniqueIndex(nodes: readonly Located[]): Map<string, Located | undefined> {
  const index = new Map<string, Located | undefined>();
  for (const node of nodes) {
    const id = own(node.value, 'id');
    if (typeof id === 'string' && id.length > 0) index.set(id, index.has(id) ? undefined : node);
  }
  return index;
}
function clinicalLinks(node: Located, emit: Emit): void {
  const encounters = uniqueIndex(children(node, 'encounters'));
  const collections = [
    ['conditions', 'recordedDate', 'day'],
    ['medications', 'authoredDate', 'day'],
    ['observations', 'measuredAt', 'utc'],
    ['laboratoryPanels', 'collectedAt', 'utc'],
    ['laboratoryPanels', 'reportedAt', 'utc'],
    ['procedures', 'performedAt', 'utc'],
    ['immunizations', 'administeredAt', 'utc'],
    ['clinicalNotes', 'authoredAt', 'utc'],
  ] as const;
  for (const [collection, field, kind] of collections)
    for (const entity of children(node, collection)) {
      const encounterId = own(entity.value, 'encounterId');
      const encounter = typeof encounterId === 'string' ? encounters.get(encounterId) : undefined;
      const value = own(entity.value, field);
      if (!encounter || typeof value !== 'string' || !parse(value, kind)) continue;
      const date = parse(value.slice(0, 10), 'day');
      const start = parse(own(encounter.value, 'startDate'), 'day');
      const end = parse(own(encounter.value, 'endDate'), 'day');
      if (reversed(start, end)) continue;
      if (reversed(start, date) || reversed(date, end))
        emit(pointer(entity.path, field), 'Clinical event lies outside its linked encounter.');
    }
  const noteLinks = [
    ['conditionIds', 'conditions', 'recordedDate', 'day'],
    ['medicationIds', 'medications', 'authoredDate', 'day'],
    ['observationIds', 'observations', 'measuredAt', 'utc'],
    ['laboratoryPanelIds', 'laboratoryPanels', 'reportedAt', 'utc'],
    ['procedureIds', 'procedures', 'performedAt', 'utc'],
    ['immunizationIds', 'immunizations', 'administeredAt', 'utc'],
  ] as const;
  for (const [list, collection, field, kind] of noteLinks) {
    const targets = uniqueIndex(children(node, collection));
    for (const note of children(node, 'clinicalNotes')) {
      const authored = own(note.value, 'authoredAt');
      const refs = own(note.value, list);
      if (typeof authored !== 'string' || !parse(authored, 'utc') || !Array.isArray(refs)) continue;
      const cutoff = parse(kind === 'day' ? authored.slice(0, 10) : authored, kind);
      for (const [index, ref] of refs.entries()) {
        const target = typeof ref === 'string' ? targets.get(ref) : undefined;
        if (target && reversed(parse(own(target.value, field), kind), cutoff))
          emit(
            pointer(pointer(note.path, list), index),
            'Clinical note references information not yet available at authorship.',
          );
      }
    }
  }
}
const medBounds = rule(
  'temporal.medmock-bounds',
  'Check complete MedMock clinical history date bounds.',
  'medmock',
  (context, emit) => {
    for (const node of walk(context.input.root)) {
      const patient = objectChild(node, 'patient');
      if (!patient || !Object.hasOwn(node.value, 'ruleVersion')) continue;
      clinicalLinks(node, emit);
      const birth = parse(own(patient.value, 'birthDate'), 'day');
      const reference = parse(context.referenceDate ?? own(patient.value, 'referenceDate'), 'day');
      if (!birth || !reference) continue;
      if (reversed(birth, reference)) {
        if (context.referenceDate !== undefined)
          emit(
            pointer(patient.path, 'birthDate'),
            'Patient birth date follows the explicit history cutoff.',
          );
        continue;
      }
      for (const entity of walk(node.value, node.path)) {
        if (entity.path === patient.path) continue;
        for (const field of [...medDays, ...medTimes]) {
          if (field === 'birthDate' || field === 'referenceDate') continue;
          const value = own(entity.value, field);
          if (typeof value !== 'string') continue;
          const kind = medTimes.includes(field) ? 'utc' : 'day';
          if (!parse(value, kind)) continue;
          const date = parse(value.slice(0, 10), 'day');
          if (reversed(birth, date) || reversed(date, reference))
            emit(
              pointer(entity.path, field),
              'Clinical history date lies outside the patient history bounds.',
            );
        }
      }
    }
  },
);
// Selected known FHIR names and explicit choice suffixes; do not infer every field named date.
const dateFields = new Set(['birthDate', 'valueDate']);
const instantFields = new Set([
  'lastUpdated',
  'timestamp',
  'issued',
  'lastModified',
  'valueInstant',
  'effectiveInstant',
]);
const dateTimeFields = new Set([
  'onsetDateTime',
  'abatementDateTime',
  'effectiveDateTime',
  'performedDateTime',
  'occurrenceDateTime',
  'deceasedDateTime',
  'collectedDateTime',
  'valueDateTime',
  'recordedDate',
  'authoredOn',
  'creation',
  'lastOccurrence',
]);
const periodFields = new Set([
  'period',
  'effectivePeriod',
  'onsetPeriod',
  'abatementPeriod',
  'performedPeriod',
  'occurrencePeriod',
  'collectedPeriod',
  'valuePeriod',
  'validityPeriod',
  'boundsPeriod',
]);
function* periods(context: HealthLintContext): Generator<Located> {
  for (const node of walk(context.input.root))
    for (const field of periodFields) {
      const period = objectChild(node, field);
      if (period) yield period;
    }
}
const fhirValues = rule(
  'temporal.fhir-values',
  'Check selected R4 temporal primitives.',
  'fhir-r4',
  (context, emit) => {
    for (const node of walk(context.input.root)) {
      for (const field of Object.keys(node.value)) {
        const type = own(node.value, 'resourceType');
        const kind = dateFields.has(field)
          ? 'date'
          : instantFields.has(field) ||
              (field === 'date' && type === 'DocumentReference') ||
              ((field === 'start' || field === 'end') &&
                (type === 'Appointment' || type === 'AppointmentResponse')) ||
              (field === 'recorded' && (type === 'AuditEvent' || type === 'Provenance'))
            ? 'instant'
            : dateTimeFields.has(field) ||
                (field === 'date' && (type === 'Composition' || type === 'FamilyMemberHistory')) ||
                (field === 'recorded' && type === 'Immunization')
              ? 'dateTime'
              : undefined;
        if (kind) check(node, field, kind, emit);
      }
    }
    for (const period of periods(context)) {
      check(period, 'start', 'dateTime', emit);
      check(period, 'end', 'dateTime', emit);
    }
  },
);
const fhirOrder = rule(
  'temporal.fhir-periods',
  'Check selected R4 Period endpoint ordering.',
  'fhir-r4',
  (context, emit) => {
    for (const period of periods(context)) ordered(period, 'start', 'end', 'dateTime', emit);
  },
);
export const HEALTHLINT_TEMPORAL_RULES: readonly HealthLintRule[] = Object.freeze([
  generic,
  genericOrder,
  medValues,
  medOrder,
  medBounds,
  fhirValues,
  fhirOrder,
]);
