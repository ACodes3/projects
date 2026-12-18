import { isJsonObject, pointer } from '../input/value.js';
import type { HealthLintIssue } from '../types/diagnostic.js';
import type {
  HealthLintJsonObject as Obj,
  HealthLintJsonValue as Value,
  HealthLintResolvedFormat,
  HealthLintPreparedInput,
} from '../types/input.js';
import type { HealthLintContext, HealthLintRule } from '../types/rule.js';

type Located = { value: Obj; path: string; clinicalPatient?: true };
type Emit = (path: string, message: string) => void;
function object(value: Value | undefined): value is Obj {
  return value !== undefined && isJsonObject(value);
}
function numeric(value: Value | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function positive(value: Value | undefined): value is number {
  return numeric(value) && value > 0;
}
function round(value: number, precision = 1): number {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
function day(value: Value | undefined): value is string {
  if (
    typeof value !== 'string' ||
    value.length !== 10 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000')
  )
    return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function children(node: Located, field: string): Located[] {
  const value = node.value[field];
  return Array.isArray(value)
    ? (value as readonly Value[]).flatMap((item, index) =>
        object(item) ? [{ value: item, path: pointer(pointer(node.path, field), index) }] : [],
      )
    : [];
}
function child(node: Located, field: string): Located | undefined {
  const value = node.value[field];
  return object(value) ? { value, path: pointer(node.path, field) } : undefined;
}
function* roots(value: Value): Generator<Located> {
  if (object(value)) yield { value, path: '' };
  else if (Array.isArray(value))
    for (const [index, item] of value.entries())
      if (object(item as Value)) yield { value: item as Obj, path: pointer('', index) };
}
function* medRecord(node: Located): Generator<Located> {
  yield node;
  for (const field of ['patient', 'socialHistory']) {
    const item = child(node, field);
    if (item) yield field === 'patient' ? { ...item, clinicalPatient: true } : item;
  }
  yield* children(node, 'patients');
  yield* children(node, 'medications');
  const profile = child(node, 'physicalProfile');
  if (profile) {
    const baseline = child(profile, 'baseline');
    if (baseline) yield baseline;
    yield* children(profile, 'snapshots');
  }
  for (const panel of children(node, 'laboratoryPanels')) {
    yield panel;
    yield* children(panel, 'results');
  }
}
function* medNodes(value: Value): Generator<Located> {
  for (const node of roots(value)) {
    if (Object.hasOwn(node.value, 'records')) {
      for (const record of children(node, 'records')) yield* medRecord(record);
    } else yield* medRecord(node);
  }
}
function* fhirResource(node: Located): Generator<Located> {
  yield node;
  for (const contained of children(node, 'contained')) yield* fhirResource(contained);
  if (node.value.resourceType === 'Bundle') {
    for (const entry of children(node, 'entry')) {
      const resource = child(entry, 'resource');
      if (resource) yield* fhirResource(resource);
      const response = child(entry, 'response');
      const outcome = response ? child(response, 'outcome') : undefined;
      if (outcome) yield* fhirResource(outcome);
    }
  }
}
function* fhirNodes(value: Value): Generator<Located> {
  for (const node of roots(value)) yield* fhirResource(node);
}
function rule(
  id: string,
  description: string,
  format: HealthLintResolvedFormat,
  evaluate: (node: Located, emit: Emit) => void,
  evaluateCsv?: (input: HealthLintPreparedInput, emit: Emit) => void,
): HealthLintRule {
  return Object.freeze({
    id,
    description,
    category: 'clinical',
    severity: 'error',
    formats: Object.freeze([format]),
    evaluate(context: HealthLintContext): HealthLintIssue[] {
      if (Object.keys(context.options).length) throw new TypeError('Unknown clinical option.');
      const issues: HealthLintIssue[] = [];
      const indices = new Map(context.input.records.map((record, index) => [record.path, index]));
      const emit: Emit = (path, message) => {
        let parent = path;
        while (parent !== '' && !indices.has(parent))
          parent = parent.slice(0, parent.lastIndexOf('/'));
        const recordIndex = indices.get(parent);
        issues.push({
          ruleId: id,
          category: 'clinical',
          severity: 'error',
          message,
          path,
          ...(recordIndex === undefined ? {} : { recordIndex }),
          ...(context.includeEvidence
            ? { expected: 'internally consistent clinical data', actual: 'clinical inconsistency' }
            : {}),
        });
      };
      const mapping = context.input.medmockCsv;
      if (format === 'medmock' && mapping) {
        for (const record of context.input.records) {
          if (!object(record.value)) continue;
          const node: Located = { value: record.value, path: record.path };
          evaluate(
            mapping.schema === 'clinical' && mapping.collection === 'patients'
              ? { ...node, clinicalPatient: true }
              : node,
            emit,
          );
          if (mapping.collection === 'physicalProfiles') {
            const baseline = child(node, 'baseline');
            if (baseline) evaluate(baseline, emit);
          }
        }
        evaluateCsv?.(context.input, emit);
      } else
        for (const node of format === 'medmock'
          ? medNodes(context.input.root)
          : fhirNodes(context.input.root))
          evaluate(node, emit);
      return issues;
    },
  });
}
const demographics = rule(
  'clinical.medmock-demographics',
  'Check recorded age against the supplied birth and reference dates.',
  'medmock',
  ({ value, path, clinicalPatient }, emit) => {
    const { age, birthDate, referenceDate } = value;
    if (
      !numeric(age) ||
      !['birthDate', 'referenceDate', 'givenName'].some((field) => Object.hasOwn(value, field))
    )
      return;
    if (!Number.isSafeInteger(age) || age < 0 || (clinicalPatient && age > 120)) {
      emit(pointer(path, 'age'), 'Age is outside the modeled integer age contract.');
      return;
    }
    if (day(birthDate) && day(referenceDate) && birthDate <= referenceDate) {
      const expected =
        Number(referenceDate.slice(0, 4)) -
        Number(birthDate.slice(0, 4)) -
        (referenceDate.slice(5) < birthDate.slice(5) ? 1 : 0);
      if (age !== expected)
        emit(pointer(path, 'age'), 'Age disagrees with birth and reference dates.');
    }
  },
);
function uniqueMeasurement(
  nodes: readonly Located[],
  code: string,
  unit: string,
): Located | undefined {
  const matches = nodes.filter((item) => item.value.code === code);
  const match = matches[0];
  return matches.length === 1 && match?.value.unit === unit && numeric(match.value.value)
    ? match
    : undefined;
}
function nonblank(value: Value | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function uniqueDate(nodes: readonly Located[], date: Value | undefined): Located | undefined {
  if (!day(date)) return undefined;
  const matches = nodes.filter((item) => item.value.date === date);
  return matches.length === 1 ? matches[0] : undefined;
}
const physical = rule(
  'clinical.medmock-physical',
  'Check modeled height, weight, BMI and vital relationships.',
  'medmock',
  (node, emit) => {
    const { value, path } = node;
    const { heightCm, weightKg, bmi } = value;
    if (numeric(heightCm) && heightCm <= 0)
      emit(pointer(path, 'heightCm'), 'Modeled height must be positive.');
    if (numeric(weightKg) && weightKg <= 0)
      emit(pointer(path, 'weightKg'), 'Modeled weight must be positive.');
    if (
      numeric(bmi) &&
      (bmi <= 0 ||
        (positive(heightCm) &&
          positive(weightKg) &&
          bmi !== round(weightKg / (heightCm / 100) ** 2)))
    )
      emit(pointer(path, 'bmi'), 'BMI disagrees with the modeled physical measurements.');
    const profile = child(node, 'physicalProfile');
    const baseline = profile ? child(profile, 'baseline') : undefined;
    const snapshots = profile ? children(profile, 'snapshots') : [];
    const matchingSnapshot = baseline ? uniqueDate(snapshots, baseline.value.date) : undefined;
    if (baseline && matchingSnapshot) {
      for (const field of ['heightCm', 'weightKg', 'bmi']) {
        const a = baseline.value[field],
          b = matchingSnapshot.value[field];
        if (positive(a) && positive(b) && a !== b)
          emit(
            pointer(baseline.path, field),
            'Physical baseline disagrees with the matching dated snapshot.',
          );
      }
    }
    checkVitalRelationships(children(node, 'observations'), emit, profile, snapshots);
  },
  (input, emit) => {
    if (input.medmockCsv?.collection !== 'observations') return;
    const observations = input.records.flatMap((record) =>
      object(record.value) ? [{ value: record.value, path: record.path }] : [],
    );
    checkVitalRelationships(observations, emit);
  },
);
function checkVitalRelationships(
  observations: readonly Located[],
  emit: Emit,
  profile?: Located,
  snapshots: readonly Located[] = [],
): void {
  const sets = new Map<string, Located[]>();
  for (const observation of observations) {
    const item = observation.value;
    if (
      !nonblank(item.measurementSetId) ||
      !nonblank(item.patientId) ||
      !nonblank(item.encounterId) ||
      !nonblank(item.measuredAt)
    )
      continue;
    const groupKey = JSON.stringify([
      item.patientId,
      item.encounterId,
      item.measurementSetId,
      item.measuredAt,
    ]);
    const group = sets.get(groupKey) ?? [];
    group.push(observation);
    sets.set(groupKey, group);
  }
  for (const group of sets.values()) {
    const a = uniqueMeasurement(group, 'HK-OBS-002', 'mmHg');
    const b = uniqueMeasurement(group, 'HK-OBS-003', 'mmHg');
    if (
      a &&
      b &&
      positive(a.value.value) &&
      positive(b.value.value) &&
      a.value.value <= b.value.value
    )
      emit(pointer(a.path, 'value'), 'Modeled systolic pressure must exceed diastolic pressure.');
    const weight = uniqueMeasurement(group, 'HK-OBS-007', 'kg');
    const height = uniqueMeasurement(group, 'HK-OBS-008', 'cm');
    const bmiObservation = uniqueMeasurement(group, 'HK-CVIT-001', 'kg/m²');
    const first = group[0];
    const snapshot =
      first &&
      profile &&
      nonblank(profile.value.patientId) &&
      first.value.patientId === profile.value.patientId
        ? uniqueDate(snapshots, first.value.effectiveDate)
        : undefined;
    if (
      snapshot &&
      first &&
      group.every((item) => item.value.effectiveDate === first.value.effectiveDate)
    ) {
      for (const [measurement, field] of [
        [weight, 'weightKg'],
        [height, 'heightCm'],
        [bmiObservation, 'bmi'],
      ] as const) {
        if (
          measurement &&
          positive(measurement.value.value) &&
          positive(snapshot.value[field]) &&
          measurement.value.value !== snapshot.value[field]
        )
          emit(
            pointer(measurement.path, 'value'),
            'Vital measurement disagrees with the matching physical snapshot.',
          );
      }
    } else if (
      weight &&
      height &&
      bmiObservation &&
      positive(weight.value.value) &&
      positive(height.value.value) &&
      positive(bmiObservation.value.value) &&
      bmiObservation.value.value !== round(weight.value.value / (height.value.value / 100) ** 2)
    ) {
      emit(
        pointer(bmiObservation.path, 'value'),
        'Vital BMI disagrees with the matching height and weight measurements.',
      );
    }
  }
}
function checkLaboratoryCorrelation(node: Located, emit: Emit): void {
  const results = children(node, 'results');
  // These are the MedMock generation equations, not universal laboratory equations.
  const read = (code: string, unit: string): number | undefined => {
    const result = uniqueMeasurement(results, code, unit);
    return positive(result?.value.value) ? result.value.value : undefined;
  };
  const check = (code: string, unit: string, expected: number): void => {
    const result = uniqueMeasurement(results, code, unit);
    if (result && Number.isFinite(expected) && result.value.value !== expected)
      emit(
        pointer(result.path, 'value'),
        'Derived laboratory result disagrees with the modeled panel calculation.',
      );
  };
  if (node.value.code === 'cbc') {
    const rbc = read('rbc', '10^12/L'),
      mcv = read('mcv', 'fL'),
      mchc = read('mchc', 'g/dL');
    if (rbc === undefined || mcv === undefined) return;
    const hematocrit = round((rbc * mcv) / 10);
    check('hematocrit', '%', hematocrit);
    if (mchc === undefined) return;
    const hemoglobin = round((hematocrit * mchc) / 100);
    check('hemoglobin', 'g/dL', hemoglobin);
    check('mch', 'pg', round((hemoglobin * 10) / rbc));
  } else if (node.value.code === 'lipids') {
    const hdl = read('hdl', 'mmol/L'),
      ldl = read('ldl', 'mmol/L'),
      triglycerides = read('triglycerides', 'mmol/L');
    if (hdl !== undefined && ldl !== undefined && triglycerides !== undefined)
      check('total-cholesterol', 'mmol/L', round(hdl + ldl + triglycerides / 2.2, 2));
  } else if (node.value.code === 'iron') {
    const iron = read('serum-iron', 'µmol/L'),
      tibc = read('tibc', 'µmol/L');
    if (iron !== undefined && tibc !== undefined)
      check('transferrin-saturation', '%', round((iron / tibc) * 100, 0));
  }
}
const laboratory = rule(
  'clinical.medmock-laboratory',
  'Check supplied laboratory intervals, interpretations and modeled panel calculations.',
  'medmock',
  (node, emit) => {
    const { value, path } = node;
    checkLaboratoryCorrelation(node, emit);
    const interval = value.reference;
    if (
      !object(interval) ||
      !numeric(value.value) ||
      !numeric(interval.low) ||
      !numeric(interval.high) ||
      typeof value.unit !== 'string' ||
      interval.unit !== value.unit
    )
      return;
    if (interval.low >= interval.high) {
      emit(
        pointer(pointer(path, 'reference'), 'high'),
        'Modeled reference interval must have increasing endpoints.',
      );
      return;
    }
    const expected =
      value.value < interval.low ? 'low' : value.value > interval.high ? 'high' : 'within-range';
    if (typeof value.interpretation === 'string' && value.interpretation !== expected)
      emit(
        pointer(path, 'interpretation'),
        'Laboratory interpretation disagrees with the supplied interval.',
      );
  },
);
const medication = rule(
  'clinical.medmock-dosage',
  'Check modeled dose amounts, administration limits and treatment duration.',
  'medmock',
  ({ value, path }, emit) => {
    const dose = value.dose;
    if (!object(dose)) return;
    const base = pointer(path, 'dose');
    if (numeric(dose.amount) && dose.amount <= 0)
      emit(pointer(base, 'amount'), 'Modeled dose amount must be positive.');
    const max = dose.maxAdministrationsPerDay;
    if (
      numeric(max) &&
      (!Number.isSafeInteger(max) || max <= 0 || (dose.frequency === 'twice-daily' && max < 2))
    )
      emit(
        pointer(base, 'maxAdministrationsPerDay'),
        'Modeled administration limit is inconsistent with frequency.',
      );
    const duration = value.intendedDurationDays;
    if (numeric(duration) && (!Number.isSafeInteger(duration) || duration <= 0))
      emit(
        pointer(path, 'intendedDurationDays'),
        'Modeled treatment duration must be a positive whole number.',
      );
  },
);
const social = rule(
  'clinical.medmock-social-history',
  'Check modeled smoking exposure consistency.',
  'medmock',
  ({ value, path }, emit) => {
    const {
      smokingStatus,
      cigarettesPerDay,
      historicalCigarettesPerDay,
      packYears,
      smokingYears,
      smokingStartedDate,
      smokingStoppedDate,
      recordedDate,
    } = value;
    if (smokingStatus === 'never' || smokingStatus === 'former') {
      if (numeric(cigarettesPerDay) && cigarettesPerDay !== 0)
        emit(
          pointer(path, 'cigarettesPerDay'),
          'Current smoking intensity disagrees with smoking status.',
        );
    } else if (smokingStatus === 'current' && numeric(cigarettesPerDay) && cigarettesPerDay <= 0)
      emit(
        pointer(path, 'cigarettesPerDay'),
        'Current smoking intensity must be positive in the modeled history.',
      );
    if (
      smokingStatus === 'current' &&
      numeric(cigarettesPerDay) &&
      numeric(historicalCigarettesPerDay) &&
      cigarettesPerDay !== historicalCigarettesPerDay
    )
      emit(
        pointer(path, 'historicalCigarettesPerDay'),
        'Historical intensity disagrees with current modeled intensity.',
      );
    if (smokingStatus === 'never' && day(smokingStartedDate))
      emit(
        pointer(path, 'smokingStartedDate'),
        'Never-smoker history cannot contain a smoking start date.',
      );
    if ((smokingStatus === 'never' || smokingStatus === 'current') && day(smokingStoppedDate))
      emit(
        pointer(path, 'smokingStoppedDate'),
        'Smoking stop date conflicts with the modeled status.',
      );
    if ((smokingStatus === 'current' || smokingStatus === 'former') && smokingStartedDate === null)
      emit(pointer(path, 'smokingStartedDate'), 'Modeled smoking history requires a start date.');
    if (smokingStatus === 'former' && smokingStoppedDate === null)
      emit(pointer(path, 'smokingStoppedDate'), 'Former-smoker history requires a stop date.');
    const end = smokingStoppedDate ?? recordedDate;
    const years =
      smokingStartedDate === null
        ? 0
        : day(smokingStartedDate) && day(end) && smokingStartedDate <= end
          ? (Date.parse(end) - Date.parse(smokingStartedDate)) / 86400000 / 365.2425
          : undefined;
    if (years !== undefined && numeric(smokingYears) && smokingYears !== round(years))
      emit(pointer(path, 'smokingYears'), 'Smoking duration disagrees with supplied dates.');
    if (
      years !== undefined &&
      numeric(historicalCigarettesPerDay) &&
      historicalCigarettesPerDay >= 0 &&
      numeric(packYears) &&
      packYears !== round((years * historicalCigarettesPerDay) / 20)
    )
      emit(pointer(path, 'packYears'), 'Pack-years disagree with supplied modeled exposure.');
  },
);
function presentChoice(value: Obj, field: string): boolean {
  return (
    (value[field] !== undefined && value[field] !== null) ||
    ([
      'valueString',
      'valueBoolean',
      'valueInteger',
      'valueTime',
      'valueDateTime',
      'abatementDateTime',
      'abatementString',
    ].includes(field) &&
      object(value['_' + field]))
  );
}
function comparableBounds(low: Obj, high: Obj): boolean {
  if (low.comparator !== undefined || high.comparator !== undefined) return false;
  if (
    low.system !== undefined ||
    high.system !== undefined ||
    low.code !== undefined ||
    high.code !== undefined
  ) {
    return (
      typeof low.system === 'string' &&
      low.system === high.system &&
      typeof low.code === 'string' &&
      low.code === high.code
    );
  }
  return low.unit === high.unit;
}
const fhirObservation = rule(
  'clinical.fhir-observation',
  'Check selected Observation value, absence and comparable reference interval invariants.',
  'fhir-r4',
  (node, emit) => {
    if (node.value.resourceType !== 'Observation') return;
    for (const item of [node, ...children(node, 'component')]) {
      for (const range of children(item, 'referenceRange')) {
        const low = child(range, 'low');
        const high = child(range, 'high');
        if (
          low &&
          high &&
          numeric(low.value.value) &&
          numeric(high.value.value) &&
          comparableBounds(low.value, high.value) &&
          low.value.value > high.value.value
        ) {
          emit(
            pointer(low.path, 'value'),
            'Observation reference range lower bound exceeds upper bound.',
          );
        }
      }
      const choices = [
        'valueQuantity',
        'valueCodeableConcept',
        'valueString',
        'valueBoolean',
        'valueInteger',
        'valueRange',
        'valueRatio',
        'valueSampledData',
        'valueTime',
        'valueDateTime',
        'valuePeriod',
      ].filter((field) => presentChoice(item.value, field));
      if (choices.length > 1)
        emit(pointer(item.path, choices[1]!), 'Observation contains multiple value choices.');
      if (choices.length && object(item.value.dataAbsentReason))
        emit(
          pointer(item.path, 'dataAbsentReason'),
          'Observation cannot contain both a value and an absent reason.',
        );
    }
  },
);
const fhirCondition = rule(
  'clinical.fhir-condition',
  'Check selected R4 Condition abatement status consistency.',
  'fhir-r4',
  ({ value, path }, emit) => {
    if (value.resourceType !== 'Condition') return;
    const abated = [
      'abatementDateTime',
      'abatementAge',
      'abatementPeriod',
      'abatementRange',
      'abatementString',
    ].some((field) => presentChoice(value, field));
    const status = child({ value, path }, 'clinicalStatus');
    const statuses = status ? children(status, 'coding') : [];
    if (
      abated &&
      !statuses.some(
        (item) =>
          item.value.system === 'http://terminology.hl7.org/CodeSystem/condition-clinical' &&
          ['inactive', 'resolved', 'remission'].some((code) => code === item.value.code),
      )
    )
      emit(
        pointer(path, 'clinicalStatus'),
        'Condition abatement requires an inactive, resolved or remission clinical status.',
      );
    const verification = child({ value, path }, 'verificationStatus');
    if (
      status &&
      verification &&
      children(verification, 'coding').some(
        (item) =>
          item.value.system === 'http://terminology.hl7.org/CodeSystem/condition-ver-status' &&
          item.value.code === 'entered-in-error',
      )
    )
      emit(
        pointer(path, 'clinicalStatus'),
        'Entered-in-error Condition must not contain a clinical status.',
      );
  },
);
export const HEALTHLINT_CLINICAL_RULES: readonly HealthLintRule[] = Object.freeze([
  demographics,
  physical,
  laboratory,
  medication,
  social,
  fhirObservation,
  fhirCondition,
]);
