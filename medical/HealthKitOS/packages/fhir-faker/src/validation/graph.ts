import { ageInYears } from '@healthkitos/core';
import { FHIR_SYNTHETIC_BASE } from '../references/index.js';
import { FHIR_CODE_SYSTEMS, HEALTHKITOS_CODE_SYSTEMS as SYSTEMS } from '../terminology/index.js';
import { LAB_SOURCE_PANELS } from '../terminology/laboratory.js';
import { FHIR_OBSERVATION_CATEGORY_SYSTEM } from '../mappers/observation.js';
import { codeFor } from './resource.js';
import {
  date,
  dateTime,
  emitter,
  finite,
  identity,
  key,
  obj,
  ordered,
  parseReference,
  record,
  rows,
} from './structure.js';
import type { Emit, JsonRecord } from './structure.js';
import type { FhirIdentity } from '../types/resource.js';
import type { FhirValidationIssue } from '../types/validation.js';

export interface LocatedResource {
  value: JsonRecord;
  path: string;
  identity: FhirIdentity;
  note?: JsonRecord;
}
export interface LocatedReference {
  value: JsonRecord;
  path: string;
  target: FhirIdentity;
}
export interface GraphResult {
  index: Map<string, LocatedResource>;
  edges: Map<string, Set<string>>;
  referenceCount: number;
}
export function locate(
  value: unknown,
  path: string,
  note?: JsonRecord,
): LocatedResource | undefined {
  const target = identity(value);
  return target && record(value)
    ? { value, path, identity: target, ...(note === undefined ? {} : { note }) }
    : undefined;
}
function* references(value: unknown, path: string, emit: Emit): Generator<LocatedReference> {
  if (Array.isArray(value)) {
    const seen = new Set<string>();
    for (const [i, child] of value.entries()) {
      const p = `${path}[${i}]`;
      const target = parseReference(child);
      if (target) {
        const k = key(target);
        if (seen.has(k))
          emit('DUPLICATE_REFERENCE', p, 'Duplicate reference target in the same list.');
        seen.add(k);
      }
      yield* references(child, p, emit);
    }
  } else if (record(value)) {
    if (Object.hasOwn(value, 'reference')) {
      const target = parseReference(value);
      if (target) yield { value, path, target };
      return;
    }
    for (const [field, child] of Object.entries(value))
      yield* references(child, `${path}.${field}`, emit);
  }
}
function patientKey(resource: LocatedResource): string | undefined {
  if (resource.identity.resourceType === 'Patient') return key(resource.identity);
  const target = parseReference(resource.value.subject ?? resource.value.patient);
  return target?.resourceType === 'Patient' ? key(target) : undefined;
}
function referenceKey(value: unknown): string | undefined {
  const ref = parseReference(value);
  return ref === undefined ? undefined : key(ref);
}
function encounterKey(resource: JsonRecord): string | undefined {
  return referenceKey(resource.encounter ?? rows(obj(resource.context).encounter)[0]);
}
function eventTime(resource: JsonRecord): unknown {
  switch (resource.resourceType) {
    case 'Encounter':
      return obj(resource.period).start;
    case 'Condition':
    case 'AllergyIntolerance':
      return resource.recordedDate;
    case 'MedicationRequest':
      return resource.authoredOn;
    case 'Observation':
    case 'DiagnosticReport':
      return resource.effectiveDateTime;
    case 'Specimen':
      return obj(resource.collection).collectedDateTime;
    case 'Procedure':
      return resource.performedDateTime;
    case 'Immunization':
      return resource.occurrenceDateTime;
    case 'DocumentReference':
      return obj(obj(rows(resource.content)[0]).attachment).creation;
    case 'Composition':
    case 'FamilyMemberHistory':
      return resource.date;
    default:
      return undefined;
  }
}
function availableTime(resource: JsonRecord): unknown {
  return resource.issued ?? eventTime(resource);
}
function sameDayOrBefore(a: unknown, b: unknown): boolean {
  if (!dateTime(a) || !dateTime(b)) return true;
  // Date-only source facts retain day precision; do not infer midnight availability.
  return a.length === 10 || b.length === 10
    ? a.slice(0, 10) <= b.slice(0, 10)
    : Date.parse(a) <= Date.parse(b);
}
function checkRelationship(
  source: LocatedResource,
  ref: LocatedReference,
  target: LocatedResource,
  emit: Emit,
): void {
  const from = source.value,
    to = target.value;
  const owner = patientKey(source),
    targetOwner = patientKey(target);
  if (owner !== undefined && targetOwner !== undefined && owner !== targetOwner)
    emit('PATIENT_MISMATCH', ref.path, 'Referenced resource belongs to a different patient.');
  if (ref.target.resourceType === 'Patient' && owner === key(ref.target) && date(to.birthDate)) {
    const timestamps = [eventTime(from), from.onsetDateTime, from.abatementDateTime];
    if (
      timestamps.some(
        (timestamp) => dateTime(timestamp) && timestamp.slice(0, 10) < String(to.birthDate),
      )
    )
      emit('CHRONOLOGY', ref.path, 'Clinical event precedes patient birth.');
  }
  if (ref.target.resourceType === 'Encounter' && encounterKey(from) === key(ref.target)) {
    const period = obj(to.period),
      event = eventTime(from);
    if (
      from.resourceType !== 'Composition' &&
      (!sameDayOrBefore(period.start, event) || !sameDayOrBefore(event, period.end))
    )
      emit('CHRONOLOGY', ref.path, 'Clinical event falls outside its encounter dates.');
    if (
      [
        'Observation',
        'Condition',
        'MedicationRequest',
        'DiagnosticReport',
        'Procedure',
        'Immunization',
        'DocumentReference',
      ].includes(source.identity.resourceType) &&
      to.status !== 'finished' &&
      to.status !== 'in-progress'
    )
      emit(
        'ENCOUNTER_MISMATCH',
        ref.path,
        'Clinical event requires a finished or in-progress encounter.',
      );
  }
  if (
    from.resourceType === 'MedicationRequest' &&
    to.resourceType === 'Condition' &&
    !sameDayOrBefore(to.recordedDate, from.authoredOn)
  )
    emit('CHRONOLOGY', ref.path, 'Medication order precedes its recorded reason condition.');
  if (from.resourceType === 'DocumentReference' && ref.path.includes('.context.related[')) {
    if (!sameDayOrBefore(availableTime(to), eventTime(from)))
      emit('CHRONOLOGY', ref.path, 'Clinical note references a future clinical event.');
    if (
      ['Observation', 'DiagnosticReport', 'Procedure', 'Immunization'].includes(
        target.identity.resourceType,
      ) &&
      encounterKey(from) !== encounterKey(to)
    )
      emit('ENCOUNTER_MISMATCH', ref.path, 'Note refers to an event from a different encounter.');
  }
  if (
    from.resourceType === 'Observation' &&
    to.resourceType === 'Observation' &&
    ref.path.includes('.derivedFrom[')
  ) {
    if (from.effectiveDateTime !== to.effectiveDateTime || encounterKey(from) !== encounterKey(to))
      emit(
        'ENCOUNTER_MISMATCH',
        ref.path,
        'Derived measurement must share timestamp and encounter.',
      );
  }
  if (
    from.resourceType === 'Observation' &&
    to.resourceType === 'Specimen' &&
    from.effectiveDateTime !== obj(to.collection).collectedDateTime
  )
    emit('LAB_RELATIONSHIP', ref.path, 'Observation time differs from specimen collection.');
  if (from.resourceType === 'DiagnosticReport') {
    if (
      to.resourceType === 'Observation' &&
      (from.effectiveDateTime !== to.effectiveDateTime ||
        from.issued !== to.issued ||
        encounterKey(from) !== encounterKey(to) ||
        referenceKey(rows(from.specimen)[0]) !== referenceKey(to.specimen))
    )
      emit(
        'LAB_RELATIONSHIP',
        ref.path,
        'Result does not share the report encounter, specimen and timestamps.',
      );
    if (
      to.resourceType === 'Specimen' &&
      from.effectiveDateTime !== obj(to.collection).collectedDateTime
    )
      emit('LAB_RELATIONSHIP', ref.path, 'Report collection differs from specimen collection.');
  }
}
function resolved(
  value: unknown,
  index: ReadonlyMap<string, LocatedResource>,
): JsonRecord | undefined {
  const k = referenceKey(value);
  return k === undefined ? undefined : index.get(k)?.value;
}
function checkLabAndBmi(
  resource: LocatedResource,
  index: ReadonlyMap<string, LocatedResource>,
  emit: Emit,
): void {
  const { value, path } = resource;
  if (value.resourceType === 'DiagnosticReport') {
    const code = codeFor(value.code, SYSTEMS['healthkitos-lab-panel']);
    if (code && Object.hasOwn(LAB_SOURCE_PANELS, code)) {
      const expected = LAB_SOURCE_PANELS[code as keyof typeof LAB_SOURCE_PANELS];
      const specimen = resolved(rows(value.specimen)[0], index);
      if (specimen && codeFor(specimen.type, SYSTEMS['healthkitos-specimen']) !== expected.specimen)
        emit(
          'LAB_RELATIONSHIP',
          `${path}.specimen`,
          'Specimen type is incompatible with modeled panel.',
        );
      const results = rows(value.result);
      const codes = results
        .map((link) => resolved(link, index))
        .map((r) =>
          r === undefined ? undefined : codeFor(r.code, SYSTEMS['healthkitos-lab-analyte']),
        );
      if (
        results.length !== expected.analytes.length ||
        codes.some(
          (c) => c !== undefined && !(expected.analytes as readonly string[]).includes(c),
        ) ||
        (results.every((link) => resolved(link, index) !== undefined) &&
          (new Set(codes).size !== codes.length || codes.some((c) => c === undefined)))
      )
        emit(
          'LAB_RELATIONSHIP',
          `${path}.result`,
          'Panel result count or analyte membership is inconsistent.',
        );
    }
  } else if (value.resourceType === 'Observation') {
    const patient = resolved(value.subject, index);
    const range = obj(rows(value.referenceRange)[0]);
    if (
      patient &&
      date(patient.birthDate) &&
      dateTime(value.effectiveDateTime) &&
      patient.birthDate <= value.effectiveDateTime.slice(0, 10) &&
      range.text !== undefined
    ) {
      const expected =
        ageInYears(patient.birthDate, value.effectiveDateTime.slice(0, 10)) >= 18
          ? 'synthetic-adult'
          : 'synthetic-pediatric';
      if (range.text !== expected)
        emit(
          'LAB_RANGE',
          `${path}.referenceRange`,
          'Modeled reference population does not match patient age.',
        );
    }
    if (value.derivedFrom !== undefined) {
      const targets = rows(value.derivedFrom).map((link) => resolved(link, index));
      if (codeFor(value.code, FHIR_CODE_SYSTEMS.loinc) !== '39156-5' || targets.length !== 2)
        emit(
          'REFERENCE_TYPE',
          `${path}.derivedFrom`,
          'Only the modeled BMI derivation uses two measurements.',
        );
      else if (targets.every((target) => target !== undefined)) {
        const height = obj(
          targets.find((target) => codeFor(target?.code, FHIR_CODE_SYSTEMS.loinc) === '8302-2')
            ?.valueQuantity,
        ).value;
        const weight = obj(
          targets.find((target) => codeFor(target?.code, FHIR_CODE_SYSTEMS.loinc) === '29463-7')
            ?.valueQuantity,
        ).value;
        const bmi = obj(value.valueQuantity).value;
        if (
          !finite(height) ||
          height <= 0 ||
          !finite(weight) ||
          !finite(bmi) ||
          Math.abs(bmi - Math.round((weight / (height / 100) ** 2) * 10) / 10) > 1e-8
        )
          emit(
            'INVALID_QUANTITY',
            `${path}.derivedFrom`,
            'BMI does not match its measured height and weight.',
          );
      }
    }
  }
}

/** Validate available social-history facts together; partial pages do not imply missing history. */
function checkSocialGroups(
  resources: readonly LocatedResource[],
  issues: FhirValidationIssue[],
  complete: boolean,
): void {
  const groups = new Map<string, Map<string, LocatedResource>>();
  for (const item of resources) {
    if (
      item.value.resourceType !== 'Observation' ||
      codeFor(rows(item.value.category)[0], FHIR_OBSERVATION_CATEGORY_SYSTEM) !== 'social-history'
    )
      continue;
    const owner = patientKey(item),
      code = codeFor(item.value.code, SYSTEMS['healthkitos-social-history']);
    if (!owner || !code || !dateTime(item.value.effectiveDateTime)) continue;
    const groupKey = `${owner}|${item.value.effectiveDateTime}`;
    let group = groups.get(groupKey);
    if (!group) {
      group = new Map();
      groups.set(groupKey, group);
    }
    if (group.has(code))
      emitter(issues, item.identity)(
        'DUPLICATE_ID',
        `${item.path}.code`,
        'Duplicate social-history field for the same patient and recording date.',
      );
    else group.set(code, item);
  }
  for (const group of groups.values()) {
    const status = group.get('smoking-status');
    if (!status) continue;
    const emit = emitter(issues, status.identity);
    const current = codeFor(
      status.value.valueCodeableConcept,
      SYSTEMS['healthkitos-social-history'],
    );
    const q = (name: string) => obj(group.get(name)?.value.valueQuantity).value;
    const start = group.get('smoking-started-date')?.value.valueDateTime;
    const stop = group.get('smoking-stopped-date')?.value.valueDateTime;
    const cigarettes = q('cigarettes-per-day'),
      historical = q('historical-cigarettes-per-day'),
      years = q('smoking-years'),
      pack = q('pack-years');
    if (
      current === 'never' &&
      ([cigarettes, historical, years, pack].some((n) => finite(n) && n !== 0) ||
        start !== undefined ||
        stop !== undefined)
    )
      emit('INVALID_CHOICE', status.path, 'Never-smoker history contains smoking exposure.');
    if (
      current === 'current' &&
      (cigarettes === 0 ||
        stop !== undefined ||
        (finite(cigarettes) && finite(historical) && cigarettes !== historical))
    )
      emit('INVALID_CHOICE', status.path, 'Current smoking facts contradict each other.');
    if (current === 'former' && ((finite(cigarettes) && cigarettes !== 0) || historical === 0))
      emit('INVALID_CHOICE', status.path, 'Former smoking facts contradict each other.');
    if (
      complete &&
      [
        'cigarettes-per-day',
        'smoking-years',
        'alcohol-units-per-week',
        'activity-minutes-per-week',
        'occupation',
        'living-arrangement',
      ].every((field) => group.has(field)) &&
      ((current === 'former' && (start === undefined || stop === undefined)) ||
        (current === 'current' && start === undefined))
    )
      emit(
        'REQUIRED',
        status.path,
        'Missing smoking start or cessation date in closed history dataset.',
      );
    if (dateTime(start) && dateTime(stop))
      ordered(start, stop, status.path, emit, 'Smoking stop precedes start.');
    const end = current === 'former' ? stop : status.value.effectiveDateTime;
    if ((current === 'current' || current === 'former') && dateTime(start) && dateTime(end)) {
      const elapsed = (Date.parse(end) - Date.parse(start)) / 86400000 / 365.2425;
      const round = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;
      const intensity = finite(historical)
        ? historical
        : current === 'current'
          ? cigarettes
          : undefined;
      if (
        (finite(years) && round(elapsed) !== years) ||
        (finite(pack) && finite(intensity) && round((elapsed * intensity) / 20) !== pack)
      )
        emit(
          'INVALID_QUANTITY',
          status.path,
          'Smoking duration or pack-years disagree with recorded dates and exposure.',
        );
    }
  }
}

export interface GraphOptions {
  mode: 'resource' | 'closed' | 'searchset' | 'batch';
  existing?: ReadonlySet<string>;
  postTransaction?: boolean;
}
export function checkGraph(
  resources: readonly LocatedResource[],
  issues: FhirValidationIssue[],
  options: GraphOptions,
): GraphResult {
  const index = new Map<string, LocatedResource>(),
    edges = new Map<string, Set<string>>();
  let referenceCount = 0;
  for (const resource of resources) {
    const k = key(resource.identity);
    if (index.has(k))
      emitter(issues, resource.identity)(
        'DUPLICATE_ID',
        `${resource.path}.id`,
        `Duplicate resource identity ${k}.`,
      );
    else index.set(k, resource);
  }
  for (const source of resources) {
    const emit = emitter(issues, source.identity),
      outgoing = new Set<string>();
    edges.set(key(source.identity), outgoing);
    for (const link of references(source.value, source.path, emit)) {
      referenceCount++;
      const targetKey = key(link.target),
        target = index.get(targetKey);
      outgoing.add(targetKey);
      if (options.mode === 'resource') continue;
      if (options.postTransaction && link.value.reference !== `${FHIR_SYNTHETIC_BASE}/${targetKey}`)
        emit('BUNDLE_REQUEST', link.path, 'POST transaction references must use entry full URLs.');
      if (options.mode === 'batch') {
        if (target)
          emit(
            'BATCH_DEPENDENCY',
            link.path,
            'A batch entry cannot depend on another batch entry.',
          );
        else if (!options.existing?.has(targetKey))
          emit(
            'UNRESOLVED_REFERENCE',
            link.path,
            'Batch reference must be explicitly declared as an existing destination target.',
          );
      } else if (!target) {
        if (options.mode === 'searchset')
          emit(
            'SEARCH_TARGET_NOT_INCLUDED',
            link.path,
            `Target ${targetKey} is not present on this search page.`,
            'warning',
          );
        else emit('UNRESOLVED_REFERENCE', link.path, `Target ${targetKey} is missing.`);
      }
      if (target) checkRelationship(source, link, target, emit);
    }
    if (options.mode !== 'resource') {
      checkLabAndBmi(source, index, emit);
      if (source.note !== undefined) {
        const links = rows(obj(source.value.context).related).filter(
          (link) => parseReference(link)?.resourceType === 'Observation',
        );
        const targets = links.map((link) => resolved(link, index));
        const expected = new Set(rows(source.note.observationIds));
        const aliases = new Set(
          targets.flatMap((target) => rows(target?.identifier).map((entry) => obj(entry).value)),
        );
        if (
          targets.some(
            (target) =>
              target !== undefined &&
              !rows(target.identifier).some((entry) => expected.has(obj(entry).value)),
          ) ||
          (targets.every((target) => target !== undefined) &&
            [...expected].some((alias) => !aliases.has(alias)))
        )
          emit(
            'ATTACHMENT',
            `${source.path}.context.related`,
            'Observation references do not preserve the source note measurement identities.',
          );
      }
    }
  }
  if (options.mode !== 'resource') checkSocialGroups(resources, issues, options.mode === 'closed');
  return { index, edges, referenceCount };
}
