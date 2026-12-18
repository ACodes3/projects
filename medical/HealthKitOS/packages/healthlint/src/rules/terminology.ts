import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject as Obj,
  HealthLintJsonValue as Value,
  HealthLintResolvedFormat,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';
import { catalog } from './terminology-catalog.js';

type Located = { value: Obj; path: string; field: string };
type Emit = (path: string, message: string) => void;
function object(value: Value | undefined): value is Obj {
  return value !== undefined && isJsonObject(value);
}
function text(value: Value | undefined): value is string {
  return typeof value === 'string';
}
function supplied(value: Value | undefined): boolean {
  return value !== undefined && value !== null;
}
function lookup<T>(table: Readonly<Record<string, T>>, value: Value | undefined): T | undefined {
  return text(value) && Object.hasOwn(table, value) ? table[value] : undefined;
}
function* walk(value: Value, path = '', field = ''): Generator<Located> {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      if (object(item) || Array.isArray(item)) yield* walk(item, pointer(path, index), field);
    }
  } else if (object(value)) {
    yield { value, path, field };
    for (const [name, item] of Object.entries(value)) {
      if (object(item) || Array.isArray(item)) yield* walk(item, pointer(path, name), name);
    }
  }
}
function* collection(node: Located, name: string): Generator<Located> {
  const values = node.value[name];
  if (!Array.isArray(values)) return;
  for (const [index, item] of values.entries()) {
    if (object(item))
      yield { value: item, path: pointer(pointer(node.path, name), index), field: name };
  }
}
function* medRecord(node: Located): Generator<Located> {
  yield node;
  for (const name of [
    'conditions',
    'allergies',
    'medications',
    'observations',
    'laboratoryPanels',
    'procedures',
    'immunizations',
  ])
    yield* collection(node, name);
  const history = node.value.familyHistory;
  if (object(history))
    yield* collection(
      { value: history, path: pointer(node.path, 'familyHistory'), field: 'familyHistory' },
      'entries',
    );
}
function* medNodes(value: Value): Generator<Located> {
  const roots: Located[] = [];
  if (object(value)) roots.push({ value, path: '', field: '' });
  else if (Array.isArray(value))
    for (const [index, item] of value.entries())
      if (object(item)) roots.push({ value: item, path: pointer('', index), field: '' });
  for (const root of roots) {
    if (Object.hasOwn(root.value, 'records')) {
      for (const record of collection(root, 'records')) yield* medRecord(record);
    } else yield* medRecord(root);
  }
}
function rule(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  evaluate: (context: HealthLintContext, emit: Emit) => void,
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'terminology',
    severity: 'error',
    formats: Object.freeze([format]),
    evaluate(context: HealthLintContext): HealthLintIssue[] {
      if (id !== 'terminology.generic-values' && Object.keys(context.options).length)
        throw new TypeError('Unknown terminology option.');
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      evaluate(context, (path, message) => {
        let parent = path;
        while (parent !== '' && !indices.has(parent))
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'terminology',
          severity: 'error',
          message,
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence
            ? { expected: 'compatible terminology', actual: 'terminology inconsistency' }
            : {}),
        });
      });
      return issues;
    },
  });
}
function eachNode(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  check: (node: Located, emit: Emit) => void,
): HealthLintRule {
  return rule(id, description, format, (context, emit) => {
    const mapping = context.input.medmockCsv;
    if (format === 'medmock' && mapping) {
      const field = mapping.collection === 'familyHistoryEntries' ? 'entries' : mapping.collection;
      for (const record of context.input.records)
        if (object(record.value)) check({ value: record.value, path: record.path, field }, emit);
      return;
    }
    for (const node of format === 'medmock'
      ? medNodes(context.input.root)
      : walk(context.input.root))
      check(node, emit);
  });
}
const generic = rule(
  'terminology.generic-values',
  'Check explicitly configured allowed scalar values.',
  'generic',
  (context, emit) => {
    if (Object.keys(context.options).some((name) => name !== 'fields'))
      throw new TypeError('Unknown generic terminology option.');
    const fields = context.options.fields;
    if (fields === undefined) return;
    if (!Array.isArray(fields)) throw new TypeError('fields must be an array.');
    const seenFields = new Set<string>();
    for (const definition of fields) {
      if (
        !object(definition) ||
        !text(definition.field) ||
        !definition.field.trim() ||
        !Array.isArray(definition.values) ||
        !definition.values.length ||
        definition.values.some((item) => item === null || typeof item === 'object') ||
        Object.keys(definition).some((name) => name !== 'field' && name !== 'values')
      )
        throw new TypeError('Invalid allowed values definition.');
      const name = definition.field;
      const allowed = new Set(definition.values as readonly Value[]);
      if (seenFields.has(name) || allowed.size !== definition.values.length)
        throw new TypeError('Duplicate terminology configuration.');
      seenFields.add(name);
      for (const record of context.input.records) {
        const data = record.value;
        if (!object(data) || !Object.hasOwn(data, name)) continue;
        const actual = data[name];
        if (actual !== undefined && actual !== null && !allowed.has(actual))
          emit(pointer(record.path, name), 'Value is outside the configured catalog.');
      }
    }
  },
);
const codeTables: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  condition: catalog.condition,
  allergy: catalog.allergy,
  medication: catalog.medication,
  procedure: catalog.procedure,
  vaccine: catalog.vaccine,
};
const collectionKinds: Readonly<Record<string, string>> = {
  conditions: 'condition',
  allergies: 'allergy',
  medications: 'medication',
  procedures: 'procedure',
  immunizations: 'vaccine',
};
const medCodes = eachNode(
  'terminology.medmock-codes',
  'Check modeled clinical codes and displays.',
  'medmock',
  ({ value, path, field }, emit) => {
    const systemKind =
      text(value.codeSystem) && value.codeSystem.startsWith('healthkitos-')
        ? value.codeSystem.slice('healthkitos-'.length)
        : undefined;
    // Independent source entities retain their distinctive clinical fields even when their system is corrupt.
    const standaloneKind =
      Object.hasOwn(value, 'patientId') && supplied(value.code)
        ? Object.hasOwn(value, 'authoredDate')
          ? 'medication'
          : Object.hasOwn(value, 'criticality')
            ? 'allergy'
            : Object.hasOwn(value, 'onsetDate') && Object.hasOwn(value, 'clinicalStatus')
              ? 'condition'
              : Object.hasOwn(value, 'performedAt')
                ? 'procedure'
                : Object.hasOwn(value, 'administeredAt')
                  ? 'vaccine'
                  : undefined
        : undefined;
    const kind = lookup(collectionKinds, field) ?? standaloneKind ?? systemKind;
    const table = lookup(codeTables, kind);
    if (table && supplied(value.code)) {
      const display = lookup(table, value.code);
      if (display === undefined) emit(pointer(path, 'code'), 'Unknown modeled clinical code.');
      else if (supplied(value.display) && value.display !== display)
        emit(pointer(path, 'display'), 'Display disagrees with modeled clinical code.');
      if (supplied(value.codeSystem) && value.codeSystem !== `healthkitos-${kind}`)
        emit(pointer(path, 'codeSystem'), 'Unexpected modeled code system.');
    }
    const dose = value.dose;
    if (
      kind === 'medication' &&
      object(dose) &&
      supplied(dose.unit) &&
      !['mg', 'microgram', 'puff'].some((unit) => unit === dose.unit)
    )
      emit(pointer(pointer(path, 'dose'), 'unit'), 'Unknown modeled dosage unit.');
    if (field === 'entries' && supplied(value.conditionCode)) {
      const display = lookup(catalog.condition, value.conditionCode);
      if (display === undefined)
        emit(pointer(path, 'conditionCode'), 'Unknown modeled family history condition.');
      else if (supplied(value.conditionDisplay) && value.conditionDisplay !== display)
        emit(pointer(path, 'conditionDisplay'), 'Family history display disagrees with code.');
    }
  },
);
const medMeasurements = eachNode(
  'terminology.medmock-measurements',
  'Check modeled observation code, display and unit.',
  'medmock',
  ({ value, path, field }, emit) => {
    const independent =
      Object.hasOwn(value, 'patientId') &&
      Object.hasOwn(value, 'effectiveDate') &&
      Object.hasOwn(value, 'value') &&
      Object.hasOwn(value, 'unit');
    if (field !== 'observations' && value.codeSystem !== 'healthkitos-observation' && !independent)
      return;
    if (!supplied(value.code)) return;
    const mapping = lookup(catalog.observation, value.code);
    if (!mapping) {
      emit(pointer(path, 'code'), 'Unknown modeled observation code.');
      return;
    }
    if (supplied(value.unit) && value.unit !== mapping.unit)
      emit(pointer(path, 'unit'), 'Unit disagrees with modeled observation code.');
    if (supplied(value.display) && value.display !== mapping.display)
      emit(pointer(path, 'display'), 'Display disagrees with modeled observation code.');
    if (
      supplied(value.category) &&
      value.category !== (value.code === 'HK-OBS-009' ? 'laboratory' : 'vital-signs')
    )
      emit(pointer(path, 'category'), 'Category disagrees with modeled observation code.');
    if (supplied(value.codeSystem) && value.codeSystem !== 'healthkitos-observation')
      emit(pointer(path, 'codeSystem'), 'Unexpected observation code system.');
  },
);
function checkMedmockAnalyte(
  result: Obj,
  resultPath: string,
  emit: Emit,
  panel?: { readonly analytes: readonly string[] },
): void {
  if (!supplied(result.code)) return;
  const analyte = lookup(catalog.analytes, result.code);
  if (!analyte || (panel && !(panel.analytes as readonly Value[]).includes(result.code as Value))) {
    emit(pointer(resultPath, 'code'), 'Analyte is outside the modeled panel catalog.');
    return;
  }
  if (supplied(result.display) && result.display !== analyte.display)
    emit(pointer(resultPath, 'display'), 'Display disagrees with modeled analyte.');
  if (supplied(result.unit) && result.unit !== analyte.unit)
    emit(pointer(resultPath, 'unit'), 'Unit disagrees with modeled analyte.');
  if (
    object(result.reference) &&
    supplied(result.reference.unit) &&
    result.reference.unit !== analyte.unit
  )
    emit(
      pointer(pointer(resultPath, 'reference'), 'unit'),
      'Reference interval unit disagrees with modeled analyte.',
    );
}
const medLab = eachNode(
  'terminology.medmock-laboratory',
  'Check modeled laboratory panels and analytes.',
  'medmock',
  ({ value, path, field }, emit) => {
    // The result table does not carry its parent's panel code. Validate known analyte
    // terminology but do not assume panel membership or manufacture a parent panel.
    if (field === 'laboratoryResults') {
      checkMedmockAnalyte(value, path, emit);
      return;
    }
    if (
      field !== 'laboratoryPanels' &&
      !(
        Array.isArray(value.results) &&
        (supplied(value.specimen) || lookup(catalog.panels, value.code))
      )
    )
      return;
    const panel = lookup(catalog.panels, value.code);
    if (supplied(value.code) && !panel)
      emit(pointer(path, 'code'), 'Unknown modeled laboratory panel.');
    if (panel && supplied(value.specimen) && value.specimen !== panel.specimen)
      emit(pointer(path, 'specimen'), 'Specimen disagrees with modeled panel.');
    if (!Array.isArray(value.results)) return;
    for (const [index, result] of value.results.entries()) {
      if (object(result))
        checkMedmockAnalyte(result, pointer(pointer(path, 'results'), index), emit, panel);
    }
  },
);
const localBase = 'https://github.com/ACodes3/HealthKitOS/CodeSystem/';
const ucum = 'http://unitsofmeasure.org';
const localValues: Readonly<Record<string, readonly string[]>> = {
  'social-history': [
    'smoking-status',
    'cigarettes-per-day',
    'historical-cigarettes-per-day',
    'smoking-years',
    'pack-years',
    'smoking-started-date',
    'smoking-stopped-date',
    'alcohol-units-per-week',
    'activity-minutes-per-week',
    'occupation',
    'living-arrangement',
    'never',
    'former',
    'current',
    'with-family',
    'alone',
    'shared-household',
    'assisted-living',
  ],
  'encounter-reason': [
    'routine-review',
    'new-diagnosis',
    'condition-follow-up',
    'acute-illness',
    'recovery-review',
    'vaccination',
  ],
  specimen: ['whole-blood', 'serum', 'plasma'],
  'resource-tag': ['synthetic'],
};
function codeString(value: Value | undefined): value is string {
  return text(value) && value === value.trim() && /^\S+(?: \S+)*$/u.test(value);
}
const coding = eachNode(
  'terminology.fhir-coding',
  'Check recognized Coding fields and local catalog codes.',
  'fhir-r4',
  ({ value, path, field }, emit) => {
    if (
      field !== 'coding' &&
      !['valueCoding', 'codeCoding', 'class', 'tag', 'security'].includes(field)
    )
      return;
    if (field !== 'coding' && (Object.hasOwn(value, 'coding') || Object.hasOwn(value, 'text')))
      return;
    for (const name of ['system', 'version', 'display']) {
      const item = value[name];
      if (supplied(item) && (!text(item) || !item.trim()))
        emit(pointer(path, name), 'Expected a nonblank Coding string.');
    }
    if (supplied(value.code) && !codeString(value.code))
      emit(pointer(path, 'code'), 'Expected a nonblank code with valid whitespace.');
    if (supplied(value.userSelected) && typeof value.userSelected !== 'boolean')
      emit(pointer(path, 'userSelected'), 'Expected a boolean Coding selection flag.');
    if (!text(value.system) || !value.system.startsWith(localBase) || !codeString(value.code))
      return;
    const kind = value.system.slice(localBase.length);
    const table = lookup(codeTables, kind);
    const values = lookup(localValues, kind);
    const known = table
      ? lookup(table, value.code) !== undefined
      : kind === 'observation'
        ? lookup(catalog.observation, value.code) !== undefined
        : kind === 'lab-analyte'
          ? lookup(catalog.analytes, value.code) !== undefined
          : kind === 'lab-panel'
            ? lookup(catalog.panels, value.code) !== undefined
            : values
              ? values.includes(value.code)
              : true;
    if (!known) emit(pointer(path, 'code'), 'Unknown project-owned terminology code.');
  },
);
const concepts = eachNode(
  'terminology.fhir-concepts',
  'Check supplied CodeableConcept coding containers and known dual codings.',
  'fhir-r4',
  ({ value, path, field }, emit) => {
    const hasCoding = Object.hasOwn(value, 'coding');
    if (
      !hasCoding &&
      ![
        'valueCodeableConcept',
        'code',
        'medicationCodeableConcept',
        'vaccineCode',
        'reasonCode',
        'clinicalStatus',
        'verificationStatus',
        'category',
        'type',
        'dataAbsentReason',
      ].includes(field)
    )
      return;
    if (hasCoding && !Array.isArray(value.coding)) {
      emit(pointer(path, 'coding'), 'Expected a Coding array.');
      return;
    }
    if (supplied(value.text) && (!text(value.text) || !value.text.trim()))
      emit(pointer(path, 'text'), 'Expected nonblank concept text.');
    if (!Array.isArray(value.coding)) return;
    for (const [index, item] of value.coding.entries())
      if (!object(item)) emit(pointer(pointer(path, 'coding'), index), 'Expected a Coding object.');
    const modeled = value.coding
      .flatMap((item) =>
        object(item) && item.system === localBase + 'observation'
          ? [lookup(catalog.vitalSigns, item.code)]
          : [],
      )
      .filter((item) => item !== undefined);
    const recognized = value.coding.filter(
      (item) =>
        object(item) && item.system === 'http://loinc.org' && lookup(alternativeUnits, item.code),
    );
    // Only compare one recognized source vital to a single recognized LOINC vital. Other mappings may be valid external translations.
    const sourceVital = modeled[0];
    const loinc = recognized[0];
    if (
      modeled.length === 1 &&
      recognized.length === 1 &&
      sourceVital &&
      object(loinc) &&
      loinc.code !== sourceVital.loincCode
    )
      emit(pointer(path, 'coding'), 'Known local and LOINC vital codings disagree.');
  },
);
const quantityFields = new Set([
  'valueQuantity',
  'doseQuantity',
  'rateQuantity',
  'quantity',
  'low',
  'high',
  'numerator',
  'denominator',
  'boundsDuration',
  'age',
  'onsetAge',
  'abatementAge',
  'deceasedAge',
  'valueAge',
  'valueDuration',
  'valueDistance',
  'valueCount',
]);
const quantities = eachNode(
  'terminology.fhir-quantities',
  'Check selected Quantity fields and supported unit representations.',
  'fhir-r4',
  ({ value, path, field }, emit) => {
    if (!quantityFields.has(field)) return;
    if (supplied(value.value) && typeof value.value !== 'number')
      emit(pointer(path, 'value'), 'Expected a numeric quantity value.');
    for (const name of ['unit', 'system']) {
      const item = value[name];
      if (supplied(item) && (!text(item) || !item.trim()))
        emit(pointer(path, name), 'Expected a nonblank quantity string.');
    }
    if (supplied(value.code) && !codeString(value.code))
      emit(pointer(path, 'code'), 'Expected a nonblank unit code with valid whitespace.');
    if (supplied(value.code) && !supplied(value.system) && !object(value['_system']))
      emit(pointer(path, 'system'), 'A coded quantity requires a unit system.');
    if (
      supplied(value.comparator) &&
      !['<', '<=', '>=', '>'].some((item) => item === value.comparator)
    )
      emit(pointer(path, 'comparator'), 'Unknown quantity comparator.');
    if (value.system === ucum && codeString(value.code)) {
      const canonical = lookup(catalog.units, value.code);
      if (canonical && canonical !== value.code)
        emit(
          pointer(path, 'code'),
          'Source display unit is not its supported UCUM representation.',
        );
    }
  },
);
const alternativeUnits: Readonly<Record<string, readonly string[]>> = {
  '8867-4': ['/min', '/s', 'Hz'],
  '9279-1': ['/min', '/s', 'Hz'],
  '8480-6': ['mm[Hg]', 'kPa', 'Pa'],
  '8462-4': ['mm[Hg]', 'kPa', 'Pa'],
  '8310-5': ['Cel', '[degF]', 'K'],
  '2708-6': ['%', '1'],
  '29463-7': ['kg', 'g', '[lb_av]', '[oz_av]'],
  '8302-2': ['cm', 'm', 'mm', '[in_i]', '[ft_i]'],
  '39156-5': ['kg/m2', 'g/cm2'],
};
const recognizedUnits = new Set([
  ...Object.values(catalog.units),
  ...Object.values(alternativeUnits).flat(),
  'a',
  'd',
  'min/wk',
  'mg/L',
  'L',
  'mL',
]);
const measurements = eachNode(
  'terminology.fhir-measurements',
  'Check known observation and component coded units.',
  'fhir-r4',
  ({ value, path, field }, emit) => {
    if (value.resourceType !== 'Observation' && field !== 'component') return;
    if (
      !object(value.code) ||
      !Array.isArray(value.code.coding) ||
      !object(value.valueQuantity) ||
      value.valueQuantity.system !== ucum ||
      !text(value.valueQuantity.code)
    )
      return;
    const actual = value.valueQuantity.code;
    const alias = lookup(catalog.units, actual);
    if (alias && alias !== actual) return; // Quantity rule already reports the noncanonical representation.
    for (const item of value.code.coding) {
      if (!object(item)) continue;
      let allowed: readonly string[] | undefined;
      if (item.system === 'http://loinc.org') allowed = lookup(alternativeUnits, item.code);
      else if (
        item.system === localBase + 'observation' ||
        item.system === localBase + 'lab-analyte'
      ) {
        const source = item.system.endsWith('/observation')
          ? lookup(catalog.observation, item.code)
          : lookup(catalog.analytes, item.code);
        const mapping = source ? lookup(catalog.units, source.unit) : undefined;
        const vital = lookup(catalog.vitalSigns, item.code);
        allowed = vital
          ? lookup(alternativeUnits, vital.loincCode)
          : mapping
            ? [mapping]
            : undefined;
      }
      if (
        allowed &&
        !allowed.includes(actual) &&
        (item.system === localBase + 'lab-analyte' ||
          item.system === localBase + 'observation' ||
          recognizedUnits.has(actual))
      ) {
        emit(
          pointer(pointer(path, 'valueQuantity'), 'code'),
          'Coded unit is outside the supported measurement mapping.',
        );
        break;
      }
    }
  },
);
export const HEALTHLINT_TERMINOLOGY_RULES: readonly HealthLintRule[] = Object.freeze([
  generic,
  medCodes,
  medMeasurements,
  medLab,
  coding,
  concepts,
  quantities,
  measurements,
]);
