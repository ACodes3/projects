import { assert, describe, it } from 'vitest';
import {
  createHealthLint,
  HealthLint,
  HEALTHLINT_COMPLETENESS_RULES,
  HEALTHLINT_IDENTITY_RULES,
  HEALTHLINT_REFERENCE_RULES,
  HEALTHLINT_TEMPORAL_RULES,
  HEALTHLINT_CLINICAL_RULES,
  HEALTHLINT_TERMINOLOGY_RULES,
  HEALTHLINT_STRUCTURAL_RULES,
} from '../src/index.js';
import type { HealthLintOptions, HealthLintRule } from '../src/index.js';

const genericId = 'completeness.generic-fields';
const medmockId = 'completeness.medmock-records';
const clinicalId = 'completeness.medmock-clinical';
const fhirId = 'completeness.fhir-required-elements';
const bundleId = 'completeness.fhir-bundle';
const ids = [genericId, medmockId, clinicalId, fhirId, bundleId];
const lint = new HealthLint([...HEALTHLINT_STRUCTURAL_RULES, ...HEALTHLINT_COMPLETENESS_RULES]);
const medmock: HealthLintOptions = { format: 'medmock' };
function requiredFields(...names: string[]): HealthLintOptions {
  return { rules: { [genericId]: { options: { requiredFields: names } } } };
}
function paths(source: unknown, options?: HealthLintOptions) {
  const report = lint.analyze(source, options);
  assert.equal(report.summary.rulesFailed, 0);
  return report.issues
    .filter((issue) => issue.category === 'completeness')
    .map((issue) => issue.path);
}
function patient() {
  return {
    id: 'PAT-test',
    givenName: 'Živa',
    familyName: 'Novak',
    birthDate: '2026-01-01',
    age: 0,
    administrativeGender: 'unknown',
    referenceDate: '2026-01-01',
    active: false,
    synthetic: true,
  };
}
function scenario() {
  return {
    synthetic: true,
    patients: [patient()],
    encounters: [],
    conditions: [],
    allergies: [],
    medications: [],
    observations: [],
  };
}
function clinical() {
  const entity = { id: 'test', patientId: 'PAT-test', synthetic: true };
  const snapshot = { date: '2026-01-01', heightCm: 50, weightKg: 3, bmi: 12 };
  return {
    synthetic: true,
    ruleVersion: '1.0.0',
    profile: 'healthy',
    patient: {
      ...patient(),
      address: {
        line: ['Test'],
        city: 'Test',
        postalCode: 'TEST',
        country: 'Test',
        countryCode: 'SI',
        synthetic: true,
      },
      contact: {
        synthetic: true,
        email: { system: 'email', value: 'test', use: 'home', synthetic: true },
        phone: { system: 'phone', value: 'test', use: 'home', synthetic: true },
      },
    },
    physicalProfile: { ...entity, baseline: snapshot, snapshots: [] },
    conditions: [],
    allergies: [],
    medications: [],
    encounters: [],
    observations: [],
    laboratoryPanels: [],
    procedures: [],
    immunizations: [],
    clinicalNotes: [],
    familyHistory: { ...entity, recordedDate: '2026-01-01', entries: [] },
    socialHistory: {
      ...entity,
      recordedDate: '2026-01-01',
      smokingStatus: 'never',
      cigarettesPerDay: 0,
      smokingYears: 0,
      smokingStartedDate: null,
      smokingStoppedDate: null,
      alcoholUnitsPerWeek: 0,
      activityMinutesPerWeek: 0,
      occupation: 'none',
      livingArrangement: 'with-family',
    },
    timeline: { ...entity, startDate: '2026-01-01', endDate: '2026-01-01', events: [] },
  };
}
function observation() {
  return { resourceType: 'Observation', status: 'final', code: { text: 'test' } };
}
function bundle(type: string, entry: unknown[]) {
  return { resourceType: 'Bundle', type, entry };
}

describe('Completeness catalog and configuration', () => {
  it('exports five frozen rules in stable order', () => {
    assert.deepEqual(
      HEALTHLINT_COMPLETENESS_RULES.map((rule) => rule.id),
      ids,
    );
    assert.equal(Object.isFrozen(HEALTHLINT_COMPLETENESS_RULES), true);
    assert.equal(
      HEALTHLINT_COMPLETENESS_RULES.every(
        (rule) =>
          Object.isFrozen(rule) &&
          Object.isFrozen(rule.formats) &&
          rule.category === 'completeness' &&
          rule.severity === 'error',
      ),
      true,
    );
  });
  it('registers structure then completeness, identity and custom rules', () => {
    const custom: HealthLintRule = {
      id: 'custom.after-completeness',
      category: 'completeness',
      severity: 'info',
      description: 'Custom check.',
      formats: ['generic'],
      evaluate: () => [],
    };
    assert.deepEqual(
      createHealthLint([custom])
        .analyze({})
        .ruleResults.map((result) => result.ruleId),
      [
        ...HEALTHLINT_STRUCTURAL_RULES.map((rule) => rule.id),
        ...ids,
        ...HEALTHLINT_IDENTITY_RULES.map((rule) => rule.id),
        ...HEALTHLINT_REFERENCE_RULES.map((rule) => rule.id),
        ...HEALTHLINT_TEMPORAL_RULES.map((rule) => rule.id),
        ...HEALTHLINT_CLINICAL_RULES.map((rule) => rule.id),
        ...HEALTHLINT_TERMINOLOGY_RULES.map((rule) => rule.id),
        custom.id,
      ],
    );
    const first = HEALTHLINT_COMPLETENESS_RULES[0];
    assert.ok(first);
    assert.throws(() => createHealthLint([first]));
  });
  it('preserves empty custom engine and selectable structural-only baseline', () => {
    assert.equal(new HealthLint().analyze({}).complete, false);
    assert.equal(
      new HealthLint(HEALTHLINT_STRUCTURAL_RULES).analyze({ resourceType: 'Observation' }).valid,
      true,
    );
    assert.equal(lint.analyze({ resourceType: 'Observation' }).valid, false);
  });
  it('does not assume generic fields without an explicit contract', () => {
    assert.deepEqual(paths([{}, { id: null }]), []);
    assert.equal(lint.analyze([]).valid, true);
  });
  it('checks missing null and blank fields but accepts false and zero', () => {
    assert.deepEqual(
      paths({ b: null, c: ' \t', d: false, e: 0 }, requiredFields('a', 'b', 'c', 'd', 'e')),
      ['/a', '/b', '/c'],
    );
  });
  it('uses exact own keys and escapes JSON Pointer names', () => {
    assert.deepEqual(paths({}, requiredFields('toString', 'a/b', '~field', 'a.b')), [
      '/toString',
      '/a~1b',
      '/~0field',
      '/a.b',
    ]);
  });
  it('checks CSV cells without converting them', () => {
    assert.deepEqual(
      paths('id,value\n001,\n002,0\n', { ...requiredFields('value'), encoding: 'csv' }),
      ['/0/value'],
    );
  });
  it('checks NDJSON in record order', () => {
    assert.deepEqual(
      paths('{"id":1}\n{"id":2,"value":null}\n', {
        ...requiredFields('value'),
        encoding: 'ndjson',
      }),
      ['/0/value', '/1/value'],
    );
  });
  it('does not duplicate invalid scalar member findings', () => {
    assert.deepEqual(paths([null, {}, 1], requiredFields('id')), ['/1/id']);
  });
  it('does not treat empty arrays, objects or wrong scalar types as missing', () => {
    assert.deepEqual(paths({ a: [], b: {}, c: 1 }, requiredFields('a', 'b', 'c')), []);
  });
  it('supports severity and disable overrides', () => {
    const options = {
      rules: { [genericId]: { options: { requiredFields: ['id'] }, severity: 'warning' as const } },
    };
    assert.equal(lint.analyze({}, options).valid, true);
    assert.equal(lint.analyze({}, options).summary.warnings, 1);
    assert.deepEqual(
      paths(
        {},
        { rules: { [genericId]: { enabled: false, options: { requiredFields: ['id'] } } } },
      ),
      [],
    );
  });
  it('fails atomically on invalid rule-specific configuration', () => {
    for (const options of [
      { requiredFields: 'id' },
      { requiredFields: ['id', 'id'] },
      { requiredFields: [' '] },
      { requiredFields: [2] },
      { typo: true },
    ]) {
      const report = lint.analyze({}, { rules: { [genericId]: { options } } });
      assert.equal(report.summary.rulesFailed, 1);
      assert.equal(report.complete, false);
      assert.equal(report.valid, false);
    }
  });
  it('does not expose raw values, and includes only absence descriptions as evidence', () => {
    const source = [{ private: 'DO-NOT-EXPOSE', id: null }, { id: '' }];
    const options = requiredFields('id');
    const plain = lint.analyze(source, options);
    assert.equal(
      plain.issues.every((issue) => !Object.hasOwn(issue, 'actual')),
      true,
    );
    const report = lint.analyze(source, { ...options, includeEvidence: true });
    assert.deepEqual(
      report.issues.map((issue) => issue.actual),
      ['null', 'blank string'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.recordIndex),
      [0, 1],
    );
    assert.equal(JSON.stringify(report).includes('DO-NOT-EXPOSE'), false);
    assert.deepEqual(report, lint.analyze(source, { ...options, includeEvidence: true }));
  });
});

describe('MedMock completeness', () => {
  it('accepts a complete independent patient without optional address/contact', () =>
    assert.deepEqual(paths(patient()), []));
  it('checks absent patient fields with explicit format when auto markers are missing', () => {
    const { givenName, birthDate, ...rest } = patient();
    assert.equal(givenName.length > 0 && birthDate.length > 0, true);
    assert.deepEqual(paths(rest, medmock), ['/givenName', '/birthDate']);
  });
  it('checks blank names and null age', () =>
    assert.deepEqual(paths({ ...patient(), givenName: '', age: null }), ['/givenName', '/age']));
  it('checks supplied optional address and contact objects', () => {
    assert.deepEqual(paths({ ...patient(), address: { line: [] }, contact: { synthetic: true } }), [
      '/address/city',
      '/address/postalCode',
      '/address/country',
      '/address/countryCode',
      '/address/synthetic',
      '/address/line',
      '/contact/email',
      '/contact/phone',
    ]);
  });
  it('accepts empty scenario collections', () => assert.deepEqual(paths(scenario()), []));
  it('checks scenario member paths and indices', () => {
    const source = { ...scenario(), patients: [{ ...patient(), id: null }] };
    const finding = lint.analyze(source).issues.find((issue) => issue.ruleId === medmockId);
    assert.equal(finding?.path, '/patients/0/id');
    assert.equal(finding?.recordIndex, 0);
  });
  it('requires end date only for finished encounters', () => {
    const entity = {
      id: 'E',
      patientId: 'P',
      type: 'outpatient',
      startDate: '2026-01-01',
      synthetic: true,
    };
    assert.deepEqual(
      paths({
        ...scenario(),
        encounters: [
          { ...entity, status: 'finished' },
          { ...entity, status: 'planned' },
        ],
      }),
      ['/encounters/0/endDate'],
    );
  });
  it('requires resolution date for resolved conditions and allergies', () => {
    const base = {
      id: 'C',
      patientId: 'P',
      code: 'code',
      display: 'test',
      clinicalStatus: 'resolved',
      onsetDate: '2026-01-01',
      recordedDate: '2026-01-01',
      synthetic: true,
    };
    assert.deepEqual(
      paths({
        ...scenario(),
        conditions: [{ ...base, codeSystem: 'healthkitos-condition' }],
        allergies: [
          {
            ...base,
            codeSystem: 'healthkitos-allergy',
            type: 'allergy',
            category: 'food',
            criticality: 'low',
          },
        ],
      }),
      ['/conditions/0/resolvedDate', '/allergies/0/resolvedDate'],
    );
  });
  it('requires end date for completed or stopped medications', () => {
    const base = {
      id: 'M',
      patientId: 'P',
      code: 'code',
      codeSystem: 'healthkitos-medication',
      display: 'test',
      authoredDate: '2026-01-01',
      synthetic: true,
    };
    assert.deepEqual(
      paths({
        ...scenario(),
        medications: ['completed', 'stopped', 'active'].map((status) => ({ ...base, status })),
      }),
      ['/medications/0/endDate', '/medications/1/endDate'],
    );
  });
  it('recognizes independent coded entities under explicit MedMock format', () => {
    const source = {
      id: 'O',
      patientId: 'P',
      code: 'code',
      codeSystem: 'healthkitos-observation',
      display: 'test',
      category: 'laboratory',
      status: 'final',
      value: 0,
      effectiveDate: '2026-01-01',
      synthetic: true,
    };
    assert.deepEqual(paths(source, medmock), ['/unit']);
  });
  it('accepts complete clinical containers with empty histories and nullable dates', () =>
    assert.deepEqual(paths(clinical()), []));
  it('distinguishes an omitted clinical collection from an empty collection', () => {
    const { allergies, ...source } = clinical();
    assert.equal(allergies.length, 0);
    assert.deepEqual(paths(source), ['/allergies']);
  });
  it('checks nested patient address/contact requirements', () => {
    const source = { ...clinical(), patient: patient() };
    assert.deepEqual(paths(source), ['/patient/address', '/patient/contact']);
  });
  it('checks nested family entries without requiring any entry', () => {
    const source = clinical();
    assert.deepEqual(
      paths({
        ...source,
        familyHistory: {
          ...source.familyHistory,
          entries: [{ relationship: 'mother', conditionCode: 'C', onsetAge: 0 }],
        },
      }),
      ['/familyHistory/entries/0/conditionDisplay'],
    );
  });
  it('checks required nullable history keys without inventing smoking facts', () => {
    const source = clinical();
    const { smokingStoppedDate, ...history } = source.socialHistory;
    assert.equal(smokingStoppedDate, null);
    assert.deepEqual(paths({ ...source, socialHistory: history }), [
      '/socialHistory/smokingStoppedDate',
    ]);
  });
  it('checks physical measurement fields and timeline event keys', () => {
    const source = clinical();
    assert.deepEqual(
      paths({
        ...source,
        physicalProfile: {
          ...source.physicalProfile,
          baseline: { date: '2026-01-01', heightCm: 0, weightKg: 0 },
        },
        timeline: { ...source.timeline, events: [{ date: '2026-01-01', kind: 'test' }] },
      }),
      ['/physicalProfile/baseline/bmi', '/timeline/events/0/recordId'],
    );
  });
  it('checks missing laboratory result fields and reference interval fields', () => {
    const panel = {
      id: 'L',
      patientId: 'P',
      synthetic: true,
      encounterId: 'E',
      conditionIds: [],
      code: 'cbc',
      collectedAt: 'test',
      reportedAt: 'test',
      specimen: 'serum',
      fasting: false,
      status: 'final',
      results: [
        {
          code: 'a',
          display: 'a',
          value: 0,
          unit: 'mg',
          reference: { low: 0, high: 1, unit: 'mg' },
        },
      ],
    };
    assert.deepEqual(paths({ ...clinical(), laboratoryPanels: [panel] }), [
      '/laboratoryPanels/0/results/0/interpretation',
      '/laboratoryPanels/0/results/0/reference/population',
    ]);
    assert.deepEqual(paths({ ...clinical(), laboratoryPanels: [{ ...panel, results: [] }] }), [
      '/laboratoryPanels/0/results',
    ]);
  });
  it('preserves wrapper path and record index for nested clinical findings', () => {
    const source = { synthetic: true, records: [clinical(), { ...clinical(), profile: '' }] };
    const issue = lint.analyze(source).issues.find((finding) => finding.ruleId === clinicalId);
    assert.equal(issue?.path, '/records/1/profile');
    assert.equal(issue?.recordIndex, 1);
  });
  it('does not mutate source or configuration', () => {
    const source = clinical();
    const before = JSON.stringify(source);
    const first = lint.analyze(source);
    assert.equal(first.valid, true);
    assert.deepEqual(first, lint.analyze(source));
    assert.equal(JSON.stringify(source), before);
  });
});

describe('FHIR completeness', () => {
  it('does not require synthetic-only Patient fields or reject unknown resource types', () => {
    for (const source of [
      { resourceType: 'Patient' },
      { resourceType: 'UnmodeledResource' },
      { resourceType: 'constructor' },
    ])
      assert.deepEqual(paths(source), []);
  });
  it('requires selected observation elements without assuming a measured value or subject', () => {
    assert.deepEqual(paths({ resourceType: 'Observation' }), ['/status', '/code']);
    assert.deepEqual(paths(observation()), []);
    for (const [resourceType, required] of [
      ['Encounter', ['status', 'class']],
      ['Condition', ['subject']],
      ['AllergyIntolerance', ['patient']],
      ['DiagnosticReport', ['status', 'code']],
      ['Procedure', ['status', 'subject']],
      ['FamilyMemberHistory', ['status', 'patient', 'relationship']],
    ] as const) {
      assert.deepEqual(
        paths({ resourceType }),
        required.map((key) => `/${key}`),
      );
    }
  });
  it('accepts primitive extensions but not empty extension wrappers', () => {
    const source = {
      resourceType: 'Observation',
      code: { text: 'test' },
      _status: { extension: [{ url: 'urn:test', valueCode: 'unknown' }] },
    };
    assert.deepEqual(paths(source), []);
    assert.deepEqual(paths({ ...source, _status: { extension: [] } }), ['/status']);
    assert.deepEqual(paths({ ...source, _status: { extension: [{}] } }), ['/status']);
  });
  it('does not accept primitive shadow properties for complex fields', () => {
    assert.deepEqual(
      paths({
        resourceType: 'Composition',
        status: 'final',
        date: 'test',
        title: 'test',
        author: [{}],
        _type: { extension: [{}] },
      }),
      ['/type'],
    );
  });
  it('requires medication choice without assuming a specific representation', () => {
    const source = {
      resourceType: 'MedicationRequest',
      status: 'active',
      intent: 'order',
      subject: {},
    };
    assert.deepEqual(paths(source), ['/medication[x]']);
    assert.deepEqual(paths({ ...source, medicationReference: {} }), []);
    assert.deepEqual(paths({ ...source, medicationCodeableConcept: {} }), []);
  });
  it('requires immunization occurrence choice', () => {
    const source = {
      resourceType: 'Immunization',
      status: 'completed',
      vaccineCode: {},
      patient: {},
    };
    assert.deepEqual(paths(source), ['/occurrence[x]']);
    assert.deepEqual(paths({ ...source, occurrenceString: 'historical' }), []);
  });
  it('checks DocumentReference content and attachments', () => {
    assert.deepEqual(paths({ resourceType: 'DocumentReference', status: 'current', content: [] }), [
      '/content',
    ]);
    assert.deepEqual(
      paths({ resourceType: 'DocumentReference', status: 'current', content: [{}] }),
      ['/content/0/attachment'],
    );
  });
  it('checks Composition author cardinality without requiring a patient', () => {
    assert.deepEqual(
      paths({
        resourceType: 'Composition',
        status: 'final',
        type: {},
        date: 'test',
        title: 'test',
        author: [],
      }),
      ['/author'],
    );
  });
  it('walks contained and nested bundle resources with original paths', () => {
    const source = bundle('collection', [
      {
        resource: bundle('collection', [
          { resource: { resourceType: 'Patient', contained: [{ resourceType: 'Observation' }] } },
        ]),
      },
    ]);
    assert.deepEqual(paths(source), [
      '/entry/0/resource/entry/0/resource/contained/0/status',
      '/entry/0/resource/entry/0/resource/contained/0/code',
    ]);
    assert.equal(
      lint.analyze(source).issues.find((issue) => issue.ruleId === fhirId)?.recordIndex,
      0,
    );
  });
  it('ignores arbitrary nested resourceType-like objects', () =>
    assert.deepEqual(
      paths({ resourceType: 'Patient', arbitrary: { resourceType: 'Observation' } }),
      [],
    ));
  it('checks missing Bundle type but preserves empty known Bundles', () => {
    assert.deepEqual(paths({ resourceType: 'Bundle' }), ['/type']);
    assert.deepEqual(paths(bundle('collection', [])), []);
  });
  it('checks request fields without requiring a resource for GET', () => {
    assert.deepEqual(
      paths(bundle('batch', [{ request: { method: 'GET', url: 'Patient/x' } }])),
      [],
    );
    assert.deepEqual(paths(bundle('batch', [{ request: {} }])), [
      '/entry/0/request/method',
      '/entry/0/request/url',
    ]);
  });
  it('checks request/response presence for the corresponding Bundle types', () => {
    assert.deepEqual(paths(bundle('transaction', [{ resource: { resourceType: 'Patient' } }])), [
      '/entry/0/request',
    ]);
    assert.deepEqual(
      paths(bundle('transaction-response', [{ resource: { resourceType: 'Patient' } }])),
      ['/entry/0/response'],
    );
  });
  it('accepts response-only entries and checks their status', () => {
    assert.deepEqual(paths(bundle('batch-response', [{ response: { status: '204' } }])), []);
    assert.deepEqual(paths(bundle('batch-response', [{ response: {} }])), [
      '/entry/0/response/status',
    ]);
  });
  it('keeps structural diagnostics separate from completeness and never claims official conformance', () => {
    const report = lint.analyze(
      bundle('collection', [{ resource: { resourceType: 'Observation', meta: null } }]),
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.category),
      ['structure', 'completeness', 'completeness'],
    );
    assert.equal(report.score, null);
    assert.deepEqual(report.metrics, {});
    assert.equal(report.summary.rulesFailed, 0);
  });
});
