import {
  ADMINISTRATIVE_GENDERS,
  ALLERGY_CATEGORIES,
  ALLERGY_CRITICALITIES,
  ALLERGY_STATUSES,
  ALLERGY_TYPES,
  CONDITION_STATUSES,
  ENCOUNTER_STATUSES,
  MEDICATION_STATUSES,
  OBSERVATION_STATUSES,
} from '@healthkitos/medmock';
import {
  HEALTHKITOS_TAG_SYSTEM,
  HEALTHKITOS_IDENTIFIER_SYSTEM,
  isFhirResourceType,
} from '../references/index.js';
import {
  FHIR_CODE_SYSTEMS,
  HEALTHKITOS_CODE_SYSTEMS as SYSTEMS,
  getUcumCode,
  getVitalMapping,
} from '../terminology/index.js';
import { LAB_SOURCE_ANALYTES, LAB_SOURCE_PANELS } from '../terminology/laboratory.js';
import {
  FAMILY_CONDITION_DISPLAYS,
  FAMILY_RELATIONSHIPS,
  SOCIAL_HISTORY_DISPLAYS,
} from '../terminology/history.js';
import { PROCEDURE_SOURCE_CATALOG, VACCINE_SOURCE_CATALOG } from '../terminology/intervention.js';
import { FHIR_ENCOUNTER_CLASS_SYSTEM } from '../mappers/encounter.js';
import { FHIR_CONDITION_CLINICAL_SYSTEM } from '../mappers/condition.js';
import { FHIR_ALLERGY_CLINICAL_SYSTEM } from '../mappers/allergy-intolerance.js';
import {
  FHIR_OBSERVATION_CATEGORY_SYSTEM,
  FHIR_DATA_ABSENT_REASON_SYSTEM,
} from '../mappers/observation.js';
import {
  FHIR_DIAGNOSTIC_SERVICE_SYSTEM,
  FHIR_FASTING_STATUS_SYSTEM,
  FHIR_OBSERVATION_INTERPRETATION_SYSTEM,
} from '../mappers/laboratory.js';
import { FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION } from '../mappers/document.js';
import {
  array,
  boolean,
  choice,
  dateRule,
  dateTimeRule,
  emitter,
  enumeration,
  finite,
  id,
  identity,
  instantRule,
  nonempty,
  number,
  obj,
  opt,
  ordered,
  parseReference,
  positive,
  record,
  reference,
  rows,
  shape,
  test,
  text,
  unsigned,
  uriRule,
} from './structure.js';
import type { Emit, Field, JsonRecord, Rule } from './structure.js';
import type { FhirValidationIssue } from '../types/validation.js';

const coding = shape({ system: uriRule, code: text, display: opt(text), version: opt(text) });
const identifier = shape({ system: uriRule, value: text });
const notes = array(shape({ text }));
const textConcept = shape({ text });
const concept: Rule = (value, path, emit) => {
  shape({ coding: opt(array(coding)), text: opt(text) })(value, path, emit);
  if (!record(value)) return;
  if (!nonempty(value.text) && rows(value.coding).length === 0)
    emit('INVALID_CODE', path, 'A concept requires coding or text.');
  const seen = new Set<string>();
  for (const [i, entry] of rows(value.coding).entries()) {
    const c = obj(entry);
    if (!nonempty(c.system) || !nonempty(c.code)) continue;
    if (c.code.trim() !== c.code || /[\r\n\t]| {2,}/.test(c.code))
      emit('INVALID_CODE', `${path}.coding[${i}].code`, 'Invalid code whitespace.');
    const k = `${c.system}\u0000${c.code}`;
    if (seen.has(k)) emit('INVALID_CODE', `${path}.coding[${i}]`, 'Duplicate coding.');
    seen.add(k);
  }
};

export function codeFor(value: unknown, system: string): string | undefined {
  const found = rows(obj(value).coding)
    .map(obj)
    .find((c) => c.system === system);
  return nonempty(found?.code) ? found.code : undefined;
}
function coded(system: string, values?: readonly string[]): Rule {
  return (value, path, emit) => {
    concept(value, path, emit);
    const matching = rows(obj(value).coding)
      .map(obj)
      .filter((entry) => entry.system === system);
    const code = codeFor(value, system);
    if (
      matching.length !== 1 ||
      code === undefined ||
      (values !== undefined && !values.includes(code))
    )
      emit('INVALID_CODE', path, `Missing or unsupported coding in ${system}.`);
  };
}
const modeledCodes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix}-${String(index + 1).padStart(3, '0')}`);
// Compatibility IDs from the existing MedMock fixture and clinical catalogs.
const allergyCodes = [...modeledCodes('HK-ALG', 10), ...modeledCodes('HK-CALG', 4)];
const medicationCodes = [...modeledCodes('HK-MED', 10), ...modeledCodes('HK-CMED', 2)];
const clinicalConcept = coded(
  SYSTEMS['healthkitos-condition'],
  Object.keys(FAMILY_CONDITION_DISPLAYS),
);
const category = coded(FHIR_OBSERVATION_CATEGORY_SYSTEM, [
  'vital-signs',
  'laboratory',
  'social-history',
]);
const patient = reference('Patient');
const encounter = reference('Encounter');
const conditionRefs = array(reference('Condition'));
const severity = enumeration('mild', 'moderate', 'severe');
const quantity: Rule = (value, path, emit) => {
  shape({ value: number, unit: text, system: opt(uriRule), code: opt(text) })(value, path, emit);
  const q = obj(value);
  if (!nonempty(q.unit)) return;
  const additional: Readonly<Record<string, string>> = {
    years: 'a',
    day: 'd',
    'minutes/week': 'min/wk',
  };
  const expected =
    getUcumCode(q.unit) ?? (Object.hasOwn(additional, q.unit) ? additional[q.unit] : undefined);
  if (
    expected !== undefined
      ? q.system !== FHIR_CODE_SYSTEMS.ucum || q.code !== expected
      : q.system !== undefined || q.code !== undefined
  )
    emit('INVALID_QUANTITY', path, 'Quantity coding does not match the supported source unit.');
};
function positiveQuantity(value: unknown, path: string, emit: Emit): void {
  quantity(value, path, emit);
  if (finite(obj(value).value) && (obj(value).value as number) <= 0)
    emit('INVALID_QUANTITY', `${path}.value`, 'Expected a positive quantity.');
}
const narrative: Rule = (value, path, emit) => {
  shape({ status: enumeration('generated', 'additional'), div: text })(value, path, emit);
  const div = obj(value).div;
  if (
    typeof div !== 'string' ||
    !/^<div xmlns="http:\/\/www\.w3\.org\/1999\/xhtml">(?:<p>(?:[^<>&]|&(?:amp|lt|gt|quot|apos);)*<\/p>)+<\/div>$/.test(
      div,
    ) ||
    !div.replace(/<[^>]+>/g, '').trim() ||
    Array.from(div).some((character) => {
      const code = character.charCodeAt(0);

      return (
        code <= 0x08 ||
        code === 0x0b ||
        code === 0x0c ||
        (code >= 0x0e && code <= 0x1f) ||
        code === 0xfffe ||
        code === 0xffff
      );
    })
  )
    emit('NARRATIVE', path, 'Expected the safe generated XHTML paragraph format.');
};
const meta = shape({ tag: array(coding), lastUpdated: opt(instantRule) });
const base = { resourceType: text, id, meta, identifier: array(identifier) };
const component = shape({
  code: concept,
  valueQuantity: opt(quantity),
  dataAbsentReason: opt(coded(FHIR_DATA_ABSENT_REASON_SYSTEM, ['unknown'])),
});
const dosage = shape({
  text,
  route: shape({ text: enumeration('oral', 'inhalation') }),
  asNeededBoolean: boolean,
  timing: opt(
    shape({
      repeat: shape({
        frequency: opt(positive),
        period: opt(number),
        periodUnit: opt(enumeration('d')),
        boundsDuration: opt(positiveQuantity),
      }),
    }),
  ),
  doseAndRate: array(shape({ doseQuantity: positiveQuantity }), 1, 1),
  maxDosePerPeriod: shape({ numerator: positiveQuantity, denominator: positiveQuantity }),
});
const attachment = shape({
  contentType: enumeration('text/plain; charset=utf-8', 'application/json'),
  data: text,
  size: positive,
  title: text,
  creation: instantRule,
});
const supportingBase = {
  resourceType: text,
  id,
  meta: opt(meta),
  identifier: opt(array(identifier)),
  active: opt(boolean),
};
const humanName = shape({ family: text, given: array(text) });
const schemas: Record<string, Rule> = {
  Patient: shape({
    ...base,
    active: boolean,
    name: array(humanName),
    gender: enumeration(...ADMINISTRATIVE_GENDERS),
    birthDate: dateRule,
    address: opt(array(shape({ line: array(text), city: text, postalCode: text, country: text }))),
    telecom: opt(
      array(
        shape({
          system: enumeration('email', 'phone'),
          value: text,
          use: enumeration('home', 'work', 'mobile'),
        }),
      ),
    ),
  }),
  Encounter: shape({
    ...base,
    status: enumeration(...ENCOUNTER_STATUSES),
    class: coding,
    subject: patient,
    period: shape({ start: dateRule, end: opt(dateRule) }),
    reasonCode: opt(
      array(
        coded(SYSTEMS['healthkitos-encounter-reason'], [
          'routine-review',
          'new-diagnosis',
          'condition-follow-up',
          'acute-illness',
          'recovery-review',
          'vaccination',
        ]),
      ),
    ),
    reasonReference: opt(conditionRefs),
  }),
  Condition: shape({
    ...base,
    clinicalStatus: coded(FHIR_CONDITION_CLINICAL_SYSTEM, CONDITION_STATUSES),
    code: clinicalConcept,
    subject: patient,
    encounter: opt(encounter),
    onsetDateTime: dateTimeRule,
    recordedDate: dateTimeRule,
    abatementDateTime: opt(dateTimeRule),
    severity: opt(shape({ text: severity })),
    evidence: opt(array(shape({ code: array(textConcept) }))),
    note: opt(notes),
  }),
  AllergyIntolerance: shape({
    ...base,
    clinicalStatus: coded(FHIR_ALLERGY_CLINICAL_SYSTEM, ALLERGY_STATUSES),
    code: coded(SYSTEMS['healthkitos-allergy'], allergyCodes),
    patient,
    type: enumeration(...ALLERGY_TYPES),
    category: array(enumeration(...ALLERGY_CATEGORIES)),
    criticality: enumeration(...ALLERGY_CRITICALITIES),
    onsetDateTime: dateTimeRule,
    recordedDate: dateTimeRule,
    reaction: opt(array(shape({ manifestation: array(textConcept), severity }))),
    note: opt(notes),
  }),
  MedicationRequest: shape({
    ...base,
    status: enumeration(...MEDICATION_STATUSES),
    intent: enumeration('order'),
    medicationCodeableConcept: coded(SYSTEMS['healthkitos-medication'], medicationCodes),
    subject: patient,
    authoredOn: dateTimeRule,
    encounter: opt(encounter),
    reasonReference: opt(conditionRefs),
    reasonCode: opt(array(textConcept)),
    dosageInstruction: opt(array(dosage, 1, 1)),
    note: opt(notes),
  }),
  Observation: shape({
    ...base,
    status: enumeration(...OBSERVATION_STATUSES),
    category: array(category, 1, 1),
    code: concept,
    subject: patient,
    encounter: opt(encounter),
    effectiveDateTime: dateTimeRule,
    derivedFrom: opt(array(reference('Observation'))),
    valueQuantity: opt(quantity),
    component: opt(array(component)),
    valueCodeableConcept: opt(concept),
    valueString: opt(text),
    valueDateTime: opt(dateTimeRule),
    dataAbsentReason: opt(concept),
    issued: opt(instantRule),
    specimen: opt(reference('Specimen')),
    interpretation: opt(
      array(coded(FHIR_OBSERVATION_INTERPRETATION_SYSTEM, ['L', 'N', 'H']), 1, 1),
    ),
    referenceRange: opt(
      array(
        shape({
          low: quantity,
          high: quantity,
          text: enumeration('synthetic-adult', 'synthetic-pediatric'),
        }),
        1,
        1,
      ),
    ),
  }),
  DiagnosticReport: shape({
    ...base,
    status: enumeration('final'),
    category: array(coded(FHIR_DIAGNOSTIC_SERVICE_SYSTEM, ['LAB']), 1, 1),
    code: coded(SYSTEMS['healthkitos-lab-panel'], Object.keys(LAB_SOURCE_PANELS)),
    subject: patient,
    encounter,
    effectiveDateTime: instantRule,
    issued: instantRule,
    specimen: array(reference('Specimen'), 1, 1),
    result: array(reference('Observation')),
  }),
  Specimen: shape({
    ...base,
    type: coded(SYSTEMS['healthkitos-specimen'], ['whole-blood', 'serum', 'plasma']),
    subject: patient,
    collection: shape({
      collectedDateTime: instantRule,
      fastingStatusCodeableConcept: coded(FHIR_FASTING_STATUS_SYSTEM, ['F', 'NF']),
    }),
  }),
  Procedure: shape({
    ...base,
    status: enumeration('completed'),
    category: shape({ text: enumeration('diagnostic', 'preventive', 'therapeutic', 'surgical') }),
    code: coded(SYSTEMS['healthkitos-procedure'], Object.keys(PROCEDURE_SOURCE_CATALOG)),
    subject: patient,
    encounter,
    performedDateTime: instantRule,
    reasonReference: opt(conditionRefs),
    bodySite: array(textConcept),
    outcome: textConcept,
    complication: opt(array(textConcept)),
    note: notes,
  }),
  Immunization: shape({
    ...base,
    status: enumeration('completed'),
    vaccineCode: coded(SYSTEMS['healthkitos-vaccine'], Object.keys(VACCINE_SOURCE_CATALOG)),
    patient,
    encounter,
    occurrenceDateTime: instantRule,
    route: shape({ text: enumeration('intramuscular', 'subcutaneous') }),
    site: shape({ text: enumeration('deltoid', 'anterolateral-thigh') }),
    protocolApplied: array(shape({ doseNumberPositiveInt: positive }), 1, 1),
    note: notes,
  }),
  FamilyMemberHistory: shape({
    ...base,
    status: enumeration('partial'),
    patient,
    date: dateRule,
    relationship: shape({ text: enumeration(...FAMILY_RELATIONSHIPS) }),
    condition: array(
      shape({
        code: clinicalConcept,
        onsetAge: opt(positiveQuantity),
        onsetString: opt(enumeration('0 completed years')),
      }),
      1,
      1,
    ),
    note: notes,
  }),
  DocumentReference: shape({
    ...base,
    status: enumeration('current'),
    type: textConcept,
    subject: patient,
    description: text,
    content: array(shape({ attachment }), 2, 2),
    context: shape({
      encounter: array(encounter, 1, 1),
      related: opt(
        array(
          reference(
            'Condition',
            'MedicationRequest',
            'Observation',
            'DiagnosticReport',
            'Procedure',
            'Immunization',
          ),
        ),
      ),
    }),
  }),
  Composition: shape({
    resourceType: text,
    id,
    meta,
    status: enumeration('preliminary', 'final', 'amended'),
    type: textConcept,
    subject: patient,
    encounter: opt(encounter),
    date: instantRule,
    author: array(reference('Practitioner', 'PractitionerRole', 'Organization', 'Patient')),
    title: text,
    text: narrative,
    section: array(shape({ title: text, text: narrative, entry: opt(array(reference())) })),
  }),
  // Minimal supporting-resource contracts for explicit caller-provided document authors.
  Organization: shape({ ...supportingBase, name: opt(text) }),
  Practitioner: shape({ ...supportingBase, name: opt(array(humanName)) }),
  PractitionerRole: shape({
    ...supportingBase,
    practitioner: opt(reference('Practitioner')),
    organization: opt(reference('Organization')),
    code: opt(array(concept)),
  }),
  Location: shape({
    resourceType: text,
    id,
    meta: opt(meta),
    identifier: opt(array(identifier)),
    name: opt(text),
    status: opt(enumeration('active', 'suspended', 'inactive')),
    managingOrganization: opt(reference('Organization')),
  }),
};
const supporting = new Set(['Organization', 'Practitioner', 'PractitionerRole', 'Location']);

export function checkSynthetic(value: JsonRecord, path: string, emit: Emit): void {
  const tags = rows(obj(value.meta).tag).map(obj);
  if (!tags.some((tag) => tag.system === HEALTHKITOS_TAG_SYSTEM && tag.code === 'synthetic'))
    emit('INVALID_CODE', `${path}.meta.tag`, 'Missing HealthKitOS synthetic marker.');
}

function checkVital(value: JsonRecord, path: string, emit: Emit): void {
  const local = codeFor(value.code, SYSTEMS['healthkitos-observation']);
  const mapping = local === undefined ? undefined : getVitalMapping(local);
  const q = obj(value.valueQuantity);
  if (!mapping || codeFor(value.code, FHIR_CODE_SYSTEMS.loinc) !== mapping.loincCode)
    emit('INVALID_CODE', `${path}.code`, 'Local vital sign and LOINC mapping do not agree.');
  else if (q.unit !== mapping.sourceUnit || q.code !== mapping.ucumCode)
    emit('INVALID_QUANTITY', `${path}.valueQuantity`, 'Unexpected vital sign unit.');
  if (finite(q.value) && (q.value <= 0 || (local === 'HK-OBS-005' && q.value > 100)))
    emit('INVALID_QUANTITY', `${path}.valueQuantity.value`, 'Invalid modeled vital measurement.');
}

function checkObservation(value: JsonRecord, path: string, emit: Emit): void {
  const cat = codeFor(rows(value.category)[0], FHIR_OBSERVATION_CATEGORY_SYSTEM);
  const choices = [
    'valueQuantity',
    'component',
    'valueCodeableConcept',
    'valueString',
    'valueDateTime',
    'dataAbsentReason',
  ];
  choice(value, choices, path, emit);
  const labCode = codeFor(value.code, SYSTEMS['healthkitos-lab-analyte']);
  const isBp = codeFor(value.code, FHIR_CODE_SYSTEMS.loinc) === '85354-9';
  if (cat !== 'laboratory' || labCode === undefined) {
    for (const field of ['issued', 'specimen', 'interpretation', 'referenceRange'])
      if (value[field] !== undefined)
        emit(
          'UNSUPPORTED_FIELD',
          `${path}.${field}`,
          'Field belongs to the modeled laboratory result subset.',
        );
  }
  if (cat !== 'vital-signs' && value.derivedFrom !== undefined)
    emit(
      'UNSUPPORTED_FIELD',
      `${path}.derivedFrom`,
      'Only the modeled physical measurement derivation uses derivedFrom.',
    );
  if (cat === 'vital-signs') {
    if (isBp) {
      const components = rows(value.component).map(obj);
      if (
        components.length !== 2 ||
        codeFor(components[0]?.code, FHIR_CODE_SYSTEMS.loinc) !== '8480-6' ||
        codeFor(components[1]?.code, FHIR_CODE_SYSTEMS.loinc) !== '8462-4'
      )
        emit('BLOOD_PRESSURE', `${path}.component`, 'Expected systolic then diastolic components.');
      for (const [i, c] of components.entries()) {
        const p = `${path}.component[${i}]`;
        choice(c, ['valueQuantity', 'dataAbsentReason'], p, emit);
        if (c.valueQuantity !== undefined) checkVital(c, p, emit);
      }
      const systolic = obj(components[0]?.valueQuantity).value;
      const diastolic = obj(components[1]?.valueQuantity).value;
      if (
        (!finite(systolic) && !finite(diastolic)) ||
        (finite(systolic) && finite(diastolic) && systolic <= diastolic)
      )
        emit(
          'BLOOD_PRESSURE',
          `${path}.component`,
          'Expected at least one pressure and systolic greater than diastolic when both are present.',
        );
      if (finite(systolic) && finite(diastolic) && rows(value.identifier).length !== 2)
        emit(
          'CARDINALITY',
          `${path}.identifier`,
          'Paired pressure retains two original identifiers.',
        );
    } else {
      if (value.valueQuantity === undefined)
        emit('REQUIRED', `${path}.valueQuantity`, 'Expected vital quantity.');
      checkVital(value, path, emit);
      const local = codeFor(value.code, SYSTEMS['healthkitos-observation']);
      if (local === 'HK-OBS-002' || local === 'HK-OBS-003')
        emit('BLOOD_PRESSURE', `${path}.code`, 'Pressure must be represented by its panel.');
    }
  } else if (cat === 'laboratory') {
    if (value.valueQuantity === undefined)
      emit('REQUIRED', `${path}.valueQuantity`, 'Expected laboratory quantity.');
    if (labCode !== undefined) {
      const definition = Object.hasOwn(LAB_SOURCE_ANALYTES, labCode)
        ? LAB_SOURCE_ANALYTES[labCode as keyof typeof LAB_SOURCE_ANALYTES]
        : undefined;
      const q = obj(value.valueQuantity);
      if (!definition) emit('INVALID_CODE', `${path}.code`, 'Unknown modeled analyte.');
      else if (q.unit !== definition.unit)
        emit('INVALID_QUANTITY', `${path}.valueQuantity`, 'Wrong modeled analyte unit.');
      for (const field of ['encounter', 'issued', 'specimen', 'interpretation', 'referenceRange'])
        if (value[field] === undefined)
          emit('REQUIRED', `${path}.${field}`, 'Required modeled laboratory field.');
      if (value.status !== 'final')
        emit('INVALID_CODE', `${path}.status`, 'Modeled laboratory results are final.');
      const range = obj(rows(value.referenceRange)[0]);
      const low = obj(range.low),
        high = obj(range.high);
      if (
        low.unit !== q.unit ||
        high.unit !== q.unit ||
        (finite(low.value) && finite(high.value) && low.value >= high.value)
      )
        emit(
          'LAB_RANGE',
          `${path}.referenceRange`,
          'Reference interval must be increasing and use the measurement unit.',
        );
      if (finite(q.value) && finite(low.value) && finite(high.value)) {
        const expected = q.value < low.value ? 'L' : q.value > high.value ? 'H' : 'N';
        if (
          codeFor(rows(value.interpretation)[0], FHIR_OBSERVATION_INTERPRETATION_SYSTEM) !==
          expected
        )
          emit(
            'LAB_INTERPRETATION',
            `${path}.interpretation`,
            'Interpretation disagrees with the recorded interval and value.',
          );
      }
      ordered(
        value.effectiveDateTime,
        value.issued,
        `${path}.issued`,
        emit,
        'Report timestamp precedes collection.',
      );
    } else if (
      codeFor(value.code, SYSTEMS['healthkitos-observation']) !== 'HK-OBS-009' ||
      obj(value.valueQuantity).unit !== 'mmol/L'
    )
      emit('INVALID_CODE', `${path}.code`, 'Unknown generic laboratory observation.');
  } else if (cat === 'social-history') {
    const local = codeFor(value.code, SYSTEMS['healthkitos-social-history']);
    if (local === undefined || !Object.hasOwn(SOCIAL_HISTORY_DISPLAYS, local))
      emit('INVALID_CODE', `${path}.code`, 'Unknown social-history field.');
    else if (local === 'occupation') {
      if (value.valueString === undefined)
        emit('INVALID_CHOICE', path, 'Occupation requires valueString.');
    } else if (local === 'smoking-started-date' || local === 'smoking-stopped-date') {
      if (value.valueDateTime === undefined)
        emit('INVALID_CHOICE', path, 'Smoking date requires valueDateTime.');
      ordered(
        value.valueDateTime,
        value.effectiveDateTime,
        `${path}.valueDateTime`,
        emit,
        'Smoking event occurs after history recording.',
      );
    } else if (local === 'smoking-status' || local === 'living-arrangement') {
      coded(
        SYSTEMS['healthkitos-social-history'],
        local === 'smoking-status'
          ? ['never', 'current', 'former']
          : ['with-family', 'alone', 'shared-household', 'assisted-living'],
      )(value.valueCodeableConcept, `${path}.valueCodeableConcept`, emit);
    } else {
      const units: Readonly<Record<string, string>> = {
        'cigarettes-per-day': 'cigarettes/day',
        'historical-cigarettes-per-day': 'cigarettes/day',
        'smoking-years': 'years',
        'pack-years': 'pack-years',
        'alcohol-units-per-week': 'alcohol units/week',
        'activity-minutes-per-week': 'minutes/week',
      };
      const q = obj(value.valueQuantity);
      const limits: Readonly<Record<string, number>> = {
        'cigarettes-per-day': 60,
        'historical-cigarettes-per-day': 60,
        'smoking-years': 120,
        'alcohol-units-per-week': 80,
        'activity-minutes-per-week': 1260,
      };
      if (
        !finite(q.value) ||
        q.value < 0 ||
        q.unit !== units[local] ||
        q.value > (limits[local] ?? Infinity) ||
        ([
          'cigarettes-per-day',
          'historical-cigarettes-per-day',
          'activity-minutes-per-week',
        ].includes(local) &&
          !Number.isInteger(q.value))
      )
        emit(
          'INVALID_QUANTITY',
          `${path}.valueQuantity`,
          'Invalid social history measurement or unit.',
        );
    }
    if (value.status !== 'final')
      emit('INVALID_CODE', `${path}.status`, 'Recorded social history is final.');
    if (value.encounter !== undefined)
      emit(
        'UNSUPPORTED_FIELD',
        `${path}.encounter`,
        'Social history has no source encounter association.',
      );
  }
}

function checkDosage(value: JsonRecord, path: string, emit: Emit): void {
  for (const [i, item] of rows(value.dosageInstruction).map(obj).entries()) {
    const p = `${path}.dosageInstruction[${i}]`;
    const dose = obj(obj(rows(item.doseAndRate)[0]).doseQuantity);
    const max = obj(item.maxDosePerPeriod);
    const num = obj(max.numerator),
      den = obj(max.denominator);
    const repeat = obj(obj(item.timing).repeat);
    if (
      !(typeof dose.unit === 'string' && ['mg', 'microgram', 'puff'].includes(dose.unit)) ||
      num.unit !== dose.unit ||
      den.unit !== 'day' ||
      den.value !== 1 ||
      (finite(dose.value) && finite(num.value) && num.value < dose.value)
    )
      emit('INVALID_QUANTITY', p, 'Modeled dosage and maximum daily dose are inconsistent.');
    if (
      item.asNeededBoolean === false &&
      (!(repeat.frequency === 1 || repeat.frequency === 2) ||
        repeat.period !== 1 ||
        repeat.periodUnit !== 'd')
    )
      emit(
        'INVALID_QUANTITY',
        `${p}.timing`,
        'Scheduled dose requires daily frequency and period.',
      );
    if (
      item.asNeededBoolean === true &&
      ['frequency', 'period', 'periodUnit'].some((field) => repeat[field] !== undefined)
    )
      emit('INVALID_CHOICE', `${p}.timing`, 'As-needed dose must not imply a scheduled frequency.');
    if (
      finite(dose.value) &&
      finite(num.value) &&
      finite(repeat.frequency) &&
      num.value + 1e-9 < dose.value * repeat.frequency
    )
      emit(
        'INVALID_QUANTITY',
        `${p}.maxDosePerPeriod`,
        'Maximum daily dose is below scheduled dose.',
      );
    if (
      repeat.boundsDuration !== undefined &&
      (obj(repeat.boundsDuration).unit !== 'day' ||
        !Number.isInteger(obj(repeat.boundsDuration).value))
    )
      emit(
        'INVALID_QUANTITY',
        `${p}.timing.repeat.boundsDuration`,
        'Expected whole days of intended treatment.',
      );
  }
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Decode canonical base64 and validate UTF-8 without a runtime-specific dependency. */
function decode(value: unknown): { text: string; size: number } | undefined {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length % 4 !== 0 ||
    /[^A-Za-z0-9+/=]/.test(value)
  )
    return undefined;
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
  if (value.slice(0, value.length - padding).includes('=')) return undefined;
  const last = BASE64.indexOf(value.charAt(value.length - padding - 1));
  if ((padding === 2 && (last & 15) !== 0) || (padding === 1 && (last & 3) !== 0)) return undefined;
  const parts: string[] = [];
  const hex = (byte: number) => `%${byte.toString(16).padStart(2, '0')}`;
  for (let i = 0; i < value.length; i += 4) {
    const a = BASE64.indexOf(value.charAt(i)),
      b = BASE64.indexOf(value.charAt(i + 1)),
      c = BASE64.indexOf(value.charAt(i + 2)),
      d = BASE64.indexOf(value.charAt(i + 3));
    parts.push(hex((a << 2) | (b >> 4)));
    if (c >= 0) parts.push(hex(((b & 15) << 4) | (c >> 2)));
    if (d >= 0) parts.push(hex(((c & 3) << 6) | d));
  }
  try {
    return { text: decodeURIComponent(parts.join('')), size: parts.length };
  } catch {
    return undefined;
  }
}
function checkAttachment(value: JsonRecord, path: string, emit: Emit): JsonRecord | undefined {
  const content = rows(value.content).map((entry) => obj(obj(entry).attachment));
  const attachmentTypes = new Set(content.map((entry) => entry.contentType));
  if (
    attachmentTypes.size !== 2 ||
    !attachmentTypes.has('application/json') ||
    !attachmentTypes.has('text/plain; charset=utf-8')
  )
    emit('ATTACHMENT', `${path}.content`, 'Expected equivalent text and JSON SOAP attachments.');
  let soap: string | undefined;
  let payload: JsonRecord | undefined;
  for (const [i, entry] of content.entries()) {
    const p = `${path}.content[${i}].attachment`;
    const decoded = decode(entry.data);
    if (!decoded || decoded.size !== entry.size) {
      emit('ATTACHMENT', p, 'Invalid canonical base64, UTF-8 or decoded byte count.');
      continue;
    }
    if (entry.contentType === 'application/json') {
      try {
        const parsed: unknown = JSON.parse(decoded.text);
        if (!record(parsed)) throw new Error('Invalid payload');
        payload = parsed;
      } catch {
        emit('ATTACHMENT', `${p}.data`, 'Invalid structured SOAP JSON.');
      }
    } else if (entry.contentType === 'text/plain; charset=utf-8') soap = decoded.text;
  }
  if (!payload) return undefined;
  const note = obj(payload.note);
  const fields = [
    'conditionIds',
    'medicationIds',
    'observationIds',
    'laboratoryPanelIds',
    'procedureIds',
    'immunizationIds',
  ];
  const validIds = fields.every(
    (field) =>
      Array.isArray(note[field]) &&
      rows(note[field]).every(
        (item) => typeof item === 'string' && /^[A-Za-z0-9.-]{1,64}$/.test(item),
      ) &&
      new Set(rows(note[field])).size === rows(note[field]).length,
  );
  if (
    payload.version !== FHIR_CLINICAL_NOTE_ATTACHMENT_VERSION ||
    note.synthetic !== true ||
    note.id !== value.id ||
    note.patientId !== parseReference(value.subject)?.id ||
    note.encounterId !== parseReference(rows(obj(value.context).encounter)[0])?.id ||
    (note.authorRole !== 'physician' && note.authorRole !== 'nurse') ||
    !['subjective', 'objective', 'assessment', 'plan'].every((field) => nonempty(note[field])) ||
    !validIds ||
    !content.every((entry) => entry.creation === note.authoredAt) ||
    typeof note.authorRole !== 'string' ||
    value.description !== `Synthetic SOAP clinical note; recorded author role: ${note.authorRole}.`
  )
    emit(
      'ATTACHMENT',
      `${path}.content`,
      'Structured note metadata or content disagrees with its resource.',
    );
  if (
    soap !== undefined &&
    validIds &&
    [
      'id',
      'patientId',
      'encounterId',
      'authoredAt',
      'authorRole',
      'subjective',
      'objective',
      'assessment',
      'plan',
    ].every((field) => typeof note[field] === 'string')
  ) {
    const expected = [
      'SOAP clinical note — synthetic test data',
      `Note: ${note.id}`,
      `Patient: ${note.patientId}`,
      `Encounter: ${note.encounterId}`,
      `Authored: ${note.authoredAt}`,
      `Author role: ${note.authorRole}`,
      '',
      'Subjective',
      note.subjective,
      '',
      'Objective',
      note.objective,
      '',
      'Assessment',
      note.assessment,
      '',
      'Plan',
      note.plan,
      '',
      'Original source references',
      ...[
        'Conditions',
        'Medications',
        'Observations',
        'Laboratory panels',
        'Procedures',
        'Immunizations',
      ].map((label, i) => `${label}: ${rows(note[fields[i] ?? '']).join(', ')}`),
      '',
    ].join('\n');
    if (soap !== expected)
      emit('ATTACHMENT', `${path}.content`, 'Readable and structured SOAP attachments disagree.');
  }
  if (validIds) {
    const links = rows(obj(value.context).related)
      .map(parseReference)
      .filter((link) => link !== undefined);
    const types = [
      'Condition',
      'MedicationRequest',
      'Observation',
      'DiagnosticReport',
      'Procedure',
      'Immunization',
    ];
    for (const [i, type] of types.entries()) {
      const field = fields[i] ?? '';
      const expected = new Set(rows(note[field]));
      const targets = links.filter((link) => link.resourceType === type);
      if (type === 'Observation') {
        if (targets.length > expected.size || (expected.size > 0 && targets.length === 0))
          emit(
            'ATTACHMENT',
            `${path}.context.related`,
            'Observation references disagree with source note coverage.',
          );
      } else if (targets.length !== expected.size || targets.some((link) => !expected.has(link.id)))
        emit(
          'ATTACHMENT',
          `${path}.context.related`,
          `${type} references disagree with source note identities.`,
        );
    }
    return note;
  }
  return undefined;
}

export function checkResource(
  value: unknown,
  path: string,
  issues: FhirValidationIssue[],
): JsonRecord | undefined {
  const emit = emitter(issues, identity(value));
  if (!record(value)) {
    emit('TYPE', path, 'Expected a FHIR resource object.');
    return undefined;
  }
  if (!isFhirResourceType(value.resourceType) || !Object.hasOwn(schemas, value.resourceType)) {
    emit(
      'UNSUPPORTED_RESOURCE',
      `${path}.resourceType`,
      'Resource type is not implemented by the generated-subset validator.',
    );
    return undefined;
  }
  const type = value.resourceType;
  schemas[type]?.(value, path, emit);
  if (!supporting.has(type)) checkSynthetic(value, path, emit);
  if (!supporting.has(type) && type !== 'Composition') {
    const identifiers = rows(value.identifier).map(obj);
    if (
      identifiers.some((entry) => entry.system !== HEALTHKITOS_IDENTIFIER_SYSTEM) ||
      new Set(identifiers.map((entry) => entry.value)).size !== identifiers.length
    )
      emit(
        'INVALID_CODE',
        `${path}.identifier`,
        'Expected distinct HealthKitOS business identifiers.',
      );
  }
  if (
    !supporting.has(type) &&
    type !== 'Composition' &&
    !(type === 'Observation' && codeFor(value.code, FHIR_CODE_SYSTEMS.loinc) === '85354-9') &&
    (rows(value.identifier).length !== 1 || obj(rows(value.identifier)[0]).value !== value.id)
  )
    emit(
      'INVALID_ID',
      `${path}.identifier`,
      'Generated business identity must match the logical ID.',
    );
  switch (type) {
    case 'Encounter': {
      const period = obj(value.period),
        cls = obj(value.class);
      if (
        cls.system !== FHIR_ENCOUNTER_CLASS_SYSTEM ||
        !(typeof cls.code === 'string' && ['AMB', 'IMP', 'EMER'].includes(cls.code))
      )
        emit('INVALID_CODE', `${path}.class`, 'Unsupported modeled encounter class.');
      if ((value.status === 'finished') !== (period.end !== undefined))
        emit('CHRONOLOGY', `${path}.period`, 'Only a finished modeled encounter has an end date.');
      ordered(period.start, period.end, `${path}.period`, emit, 'Encounter end precedes start.');
      break;
    }
    case 'Condition':
      if (
        (codeFor(value.clinicalStatus, FHIR_CONDITION_CLINICAL_SYSTEM) === 'resolved') !==
        (value.abatementDateTime !== undefined)
      )
        emit('CHRONOLOGY', `${path}.abatementDateTime`, 'Abatement must match resolved status.');
      ordered(
        value.recordedDate,
        value.abatementDateTime,
        `${path}.abatementDateTime`,
        emit,
        'Abatement precedes recording.',
      );
      ordered(
        value.onsetDateTime,
        value.recordedDate,
        `${path}.recordedDate`,
        emit,
        'Recording precedes onset.',
      );
      break;
    case 'AllergyIntolerance':
      ordered(
        value.onsetDateTime,
        value.recordedDate,
        `${path}.recordedDate`,
        emit,
        'Recording precedes onset.',
      );
      break;
    case 'MedicationRequest':
      checkDosage(value, path, emit);
      break;
    case 'Observation':
      checkObservation(value, path, emit);
      break;
    case 'DiagnosticReport':
      ordered(
        value.effectiveDateTime,
        value.issued,
        `${path}.issued`,
        emit,
        'Report issuance precedes collection.',
      );
      break;
    case 'Procedure': {
      const code = codeFor(value.code, SYSTEMS['healthkitos-procedure']);
      if (code && Object.hasOwn(PROCEDURE_SOURCE_CATALOG, code)) {
        const definition = PROCEDURE_SOURCE_CATALOG[code as keyof typeof PROCEDURE_SOURCE_CATALOG];
        if (
          obj(value.category).text !== definition.category ||
          obj(rows(value.bodySite)[0]).text !== definition.bodySite ||
          rows(value.bodySite).length !== 1
        )
          emit(
            'INVALID_CODE',
            `${path}.code`,
            'Procedure category or body site disagrees with modeled code.',
          );
      }
      break;
    }
    case 'Immunization': {
      const code = codeFor(value.vaccineCode, SYSTEMS['healthkitos-vaccine']);
      if (
        code &&
        Object.hasOwn(VACCINE_SOURCE_CATALOG, code) &&
        obj(value.route).text !==
          VACCINE_SOURCE_CATALOG[code as keyof typeof VACCINE_SOURCE_CATALOG].route
      )
        emit('INVALID_CODE', `${path}.route`, 'Vaccine route disagrees with modeled code.');
      break;
    }
    case 'FamilyMemberHistory':
      for (const [i, entry] of rows(value.condition).map(obj).entries()) {
        choice(entry, ['onsetAge', 'onsetString'], `${path}.condition[${i}]`, emit);
        if (
          entry.onsetAge !== undefined &&
          (obj(entry.onsetAge).unit !== 'years' ||
            !Number.isInteger(obj(entry.onsetAge).value) ||
            (finite(obj(entry.onsetAge).value) && (obj(entry.onsetAge).value as number) > 120))
        )
          emit(
            'INVALID_QUANTITY',
            `${path}.condition[${i}].onsetAge`,
            'Expected completed years in the modeled range.',
          );
      }
      break;
    case 'DocumentReference':
      return checkAttachment(value, path, emit);
    default:
      break;
  }
  return undefined;
}

export const bundleShape = shape({
  resourceType: enumeration('Bundle'),
  id,
  meta,
  type: enumeration('collection', 'transaction', 'batch', 'searchset', 'document'),
  identifier: opt(identifier),
  timestamp: opt(instantRule),
  total: opt(unsigned),
  link: opt(
    array(
      shape({
        relation: enumeration('self', 'first', 'previous', 'next', 'last'),
        url: test(
          (v) => typeof v === 'string' && /^https?:\/\/[^\s/?#]+(?:[/?][^\s#]*)?$/.test(v),
          'BUNDLE_SEARCH',
          'Expected absolute HTTP(S) pagination link.',
        ),
      }),
    ),
  ),
  entry: opt(
    array(
      shape({
        fullUrl: uriRule,
        resource: test(record, 'TYPE', 'Expected resource object.'),
        request: opt(shape({ method: enumeration('PUT', 'POST'), url: text })),
        search: opt(shape({ mode: enumeration('match', 'include'), score: opt(number) })),
      }),
    ),
  ),
} satisfies Record<string, Field>);
