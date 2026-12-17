import { assert, describe, it } from 'vitest';
import {
  createHealthLint,
  HEALTHLINT_STRUCTURAL_RULES,
  HealthLint,
  HealthLintInputError,
} from '../src/index.js';
import type { HealthLintOptions, HealthLintRule } from '../src/index.js';

const recordId = 'structure.record-object';
const collectionsId = 'structure.medmock-collections';
const medmockId = 'structure.medmock-fields';
const resourceId = 'structure.fhir-resource-type';
const containersId = 'structure.fhir-containers';
const bundleId = 'structure.fhir-bundle';
const ids = [recordId, collectionsId, medmockId, resourceId, containersId, bundleId];

function createStructuralEngine(additionalRules: readonly HealthLintRule[] = []) {
  return new HealthLint([...HEALTHLINT_STRUCTURAL_RULES, ...additionalRules]);
}

function analyze(input: unknown, options?: HealthLintOptions) {
  return createStructuralEngine().analyze(input, options);
}

function paths(input: unknown, options?: HealthLintOptions) {
  return analyze(input, options).issues.map((issue) => issue.path);
}

function scenario() {
  return {
    synthetic: true,
    patients: [],
    encounters: [],
    conditions: [],
    allergies: [],
    medications: [],
    observations: [],
  };
}

function clinical() {
  return {
    synthetic: true,
    ruleVersion: '1.0.0',
    profile: 'general',
    patient: { givenName: 'Živa', birthDate: '2000-01-01', age: 26, synthetic: true },
    observations: [],
    laboratoryPanels: [{ results: [{ value: 0 }] }],
    physicalProfile: { baseline: {}, snapshots: [{}] },
    familyHistory: { entries: [] },
    socialHistory: { smokingStartedDate: null },
    timeline: { events: [] },
  };
}

function bundle(entry: unknown[]) {
  return { resourceType: 'Bundle', type: 'collection', entry };
}

const medmock: HealthLintOptions = { format: 'medmock' };
const fhir: HealthLintOptions = { format: 'fhir-r4' };

function customRule(): HealthLintRule {
  return {
    id: 'custom.after-structure',
    category: 'structure',
    severity: 'info',
    description: 'Custom rule appended to the standard catalog.',
    formats: ['generic'],
    evaluate: () => [
      {
        ruleId: 'custom.after-structure',
        category: 'structure',
        severity: 'info',
        path: '',
        message: 'Custom finding.',
      },
    ],
  };
}

describe('HealthLint structural catalog', () => {
  it('exports six stable, frozen structural rules in registration order', () => {
    assert.deepEqual(
      HEALTHLINT_STRUCTURAL_RULES.map((rule) => rule.id),
      ids,
    );
    assert.equal(Object.isFrozen(HEALTHLINT_STRUCTURAL_RULES), true);
    assert.equal(
      HEALTHLINT_STRUCTURAL_RULES.every(
        (rule) =>
          Object.isFrozen(rule) &&
          Object.isFrozen(rule.formats) &&
          rule.category === 'structure' &&
          rule.severity === 'error',
      ),
      true,
    );
  });
  it('keeps the original constructor empty and explicitly opts into built-ins', () => {
    assert.equal(new HealthLint().analyze({}).complete, false);
    assert.deepEqual(
      createHealthLint()
        .analyze({})
        .ruleResults.slice(0, ids.length)
        .map((result) => result.ruleId),
      ids,
    );
    assert.deepEqual(
      createStructuralEngine().analyze({}),
      new HealthLint(HEALTHLINT_STRUCTURAL_RULES).analyze({}),
    );
  });
  it('accepts and reports valid generic records without inferring healthcare meaning', () => {
    const report = analyze({ arbitrary: { values: [null, 0, false, ''] } });
    assert.equal(report.valid, true);
    assert.equal(report.complete, true);
    assert.equal(report.summary.rulesExecuted, 1);
    assert.equal(report.summary.rulesSkipped, 5);
    assert.equal(report.score, null);
    assert.deepEqual(report.metrics, {});
    assert.equal(report.format, 'generic');
  });
  it('allows structurally empty generic data without claiming completeness of clinical content', () => {
    for (const source of [[], {}, '[]']) {
      assert.equal(analyze(source).valid, true);
      assert.deepEqual(analyze(source).issues, []);
    }
    assert.equal(analyze([]).summary.records, 0);
  });
  it('checks primitive and array members using ordered paths and record indices', () => {
    const report = analyze([{}, null, 3, 'private value', [], false]);
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/1', '/2', '/3', '/4', '/5'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.recordIndex),
      [1, 2, 3, 4, 5],
    );
    assert.equal(
      report.issues.every((issue) => issue.ruleId === recordId),
      true,
    );
    assert.equal(report.summary.errors, 5);
    assert.equal(report.complete, true);
    assert.equal(report.valid, false);
    assert.equal(JSON.stringify(report).includes('private value'), false);
  });
  it('supports CSV with no implicit conversion or healthcare inference', () => {
    const report = analyze('id,age\r\n001,42\r\n', { encoding: 'csv' });
    assert.equal(report.valid, true);
    assert.equal(report.summary.records, 1);
    assert.equal(report.format, 'generic');
  });
  it('retains the input-error boundary for malformed text and scalar roots', () => {
    assert.throws(() => analyze('{bad', { encoding: 'json' }), HealthLintInputError);
    assert.throws(() => analyze(null), HealthLintInputError);
    assert.throws(() => analyze('{"x":1,"x":2}', { encoding: 'json' }), HealthLintInputError);
  });
  it('retains automatic mixed-format rejection and permits explicit generic analysis', () => {
    const source = [{ resourceType: 'Patient' }, { arbitrary: 1 }];
    assert.throws(() => analyze(source), HealthLintInputError);
    assert.equal(analyze(source, { format: 'generic' }).valid, true);
  });
  it('allows explicit generic analysis of malformed specialized-looking objects', () => {
    assert.equal(analyze({ resourceType: null, entry: false }, { format: 'generic' }).valid, true);
  });
  it('includes type descriptions only when evidence is enabled', () => {
    const source = ['private value', null];
    const noEvidence = analyze(source);
    assert.equal(
      noEvidence.issues.every(
        (issue) => !Object.hasOwn(issue, 'expected') && !Object.hasOwn(issue, 'actual'),
      ),
      true,
    );
    const evidence = analyze(source, { includeEvidence: true });
    assert.deepEqual(
      evidence.issues.map((issue) => [issue.expected, issue.actual]),
      [
        ['object', 'string'],
        ['object', 'null'],
      ],
    );
    assert.equal(JSON.stringify(evidence).includes('private value'), false);
  });
  it('supports disabling rules and severity overrides without changing defaults', () => {
    const engine = createStructuralEngine();
    const warning = engine.analyze([null], { rules: { [recordId]: { severity: 'warning' } } });
    assert.equal(warning.valid, true);
    assert.equal(warning.summary.warnings, 1);
    const skipped = engine.analyze([null], { rules: { [recordId]: { enabled: false } } });
    assert.equal(skipped.complete, false);
    assert.equal(skipped.valid, false);
    assert.equal(skipped.summary.rulesSkipped, 6);
    assert.equal(engine.analyze([null]).summary.errors, 1);
  });
  it('keeps custom rules after built-ins and rejects ID collisions', () => {
    const engine = createStructuralEngine([customRule()]);
    const report = engine.analyze([null]);
    assert.deepEqual(
      report.ruleResults.map((result) => result.ruleId),
      [...ids, 'custom.after-structure'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.ruleId),
      [recordId, 'custom.after-structure'],
    );
    assert.throws(() => createStructuralEngine([customRule(), customRule()]));
    assert.throws(() => engine.registerRule({ ...customRule(), id: recordId }));
  });
  it('isolates a failed custom rule without discarding built-in findings', () => {
    const engine = createStructuralEngine([
      {
        ...customRule(),
        evaluate: () => {
          throw new Error('private data');
        },
      },
    ]);
    const report = engine.analyze([null]);
    assert.equal(report.summary.rulesFailed, 1);
    assert.equal(report.complete, false);
    assert.deepEqual(
      report.issues.map((issue) => issue.ruleId),
      [recordId],
    );
    assert.equal(JSON.stringify(report).includes('private data'), false);
  });
});

describe('MedMock structural rules', () => {
  it('accepts recognized patient shapes and validates only supplied field types', () => {
    const report = analyze({
      synthetic: true,
      givenName: 'Ana',
      birthDate: 'not a checked date',
      age: -1,
    });
    assert.equal(report.format, 'medmock');
    assert.equal(report.valid, true);
    assert.equal(report.summary.rulesExecuted, 3);
  });
  it('reports incorrect patient field types and nested object shapes', () => {
    const input = {
      synthetic: true,
      givenName: 17,
      birthDate: null,
      age: '26',
      active: 1,
      address: { line: ['Valid', false] },
      contact: { email: [] },
    };
    assert.deepEqual(paths(input), [
      '/givenName',
      '/birthDate',
      '/age',
      '/active',
      '/address/line/1',
      '/contact/email',
    ]);
  });
  it('reports address, contact and synthetic marker types without checking their values', () => {
    const input = { synthetic: 'wrong', familyName: 'X', address: [], contact: null };
    assert.deepEqual(paths(input, medmock), ['/synthetic', '/address', '/contact']);
    assert.equal(analyze({ synthetic: false, familyName: 'X' }, medmock).valid, true);
  });
  it('does not silently treat an unrecognized explicit MedMock object as a supported record', () => {
    assert.deepEqual(paths({}, medmock), ['']);
    assert.equal(analyze({ patientId: 'x', synthetic: true }, medmock).valid, true);
  });
  it('accepts clinical patient container shapes including zero values and nullable history fields', () => {
    const input = clinical();
    assert.equal(analyze(input).valid, true);
    assert.equal(analyze(input).summary.records, 1);
  });
  it('reports malformed clinical field and nested collection shapes', () => {
    const input = {
      ...clinical(),
      ruleVersion: 1,
      profile: null,
      patient: [],
      observations: [null],
      laboratoryPanels: [{ results: 'bad' }],
      physicalProfile: { baseline: 1, snapshots: [false] },
      familyHistory: { entries: {} },
      socialHistory: [],
      timeline: { events: [null] },
    };
    assert.deepEqual(paths(input), [
      '/ruleVersion',
      '/profile',
      '/patient',
      '/observations/0',
      '/laboratoryPanels/0/results',
      '/physicalProfile/baseline',
      '/physicalProfile/snapshots/0',
      '/familyHistory/entries',
      '/socialHistory',
      '/timeline/events/0',
    ]);
  });
  it('requires a patient object in clinical dataset record positions', () => {
    const report = analyze({ synthetic: true, records: [{}, { patient: null }, clinical()] });
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/records/0/patient', '/records/1/patient'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.recordIndex),
      [0, 1],
    );
    assert.equal(report.summary.records, 3);
  });
  it('checks a malformed clinical dataset collection even with no extracted records', () => {
    const report = analyze({ synthetic: true, records: {} }, { includeEvidence: true });
    assert.equal(report.summary.records, 0);
    assert.equal(report.valid, false);
    assert.equal(report.complete, true);
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path, issue.actual, issue.recordIndex]),
      [[collectionsId, '/records', 'object', undefined]],
    );
  });
  it('does not duplicate invalid elements in extracted clinical datasets', () => {
    const report = analyze({ synthetic: true, records: [false, clinical(), []] });
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path]),
      [
        [recordId, '/records/0'],
        [recordId, '/records/2'],
      ],
    );
  });
  it('accepts an empty clinical dataset and all six empty scenario collections', () => {
    assert.equal(analyze({ synthetic: true, records: [] }).valid, true);
    assert.equal(analyze(scenario()).valid, true);
    assert.equal(analyze(scenario()).summary.records, 0);
  });
  it('reports missing and wrong scenario collections in fixed order', () => {
    const report = analyze(
      { synthetic: true, patients: null, conditions: [], medications: {} },
      { includeEvidence: true },
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/patients', '/encounters', '/allergies', '/medications', '/observations'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.actual),
      ['null', 'missing', 'missing', 'object', 'missing'],
    );
    assert.equal(report.summary.records, 0);
  });
  it('checks scenario row shapes exactly once and preserves collection record indices', () => {
    const report = analyze({
      ...scenario(),
      patients: [{ age: 'wrong' }],
      encounters: [false],
      observations: [{}],
    });
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path, issue.recordIndex]),
      [
        [recordId, '/encounters/0', 1],
        [medmockId, '/patients/0/age', 0],
      ],
    );
  });
  it('checks MedMock wrapper collections nested in a top-level array', () => {
    const input = [
      { synthetic: true, records: [false, {}] },
      { ...scenario(), encounters: null },
    ];
    const report = analyze(input);
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/0/records/0', '/1/encounters', '/0/records/1/patient'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.recordIndex),
      [0, 1, 0],
    );
  });
  it('accepts empty clinical event collections and does not invent required clinical content', () => {
    assert.equal(
      analyze({
        synthetic: true,
        ruleVersion: 'v',
        patient: {},
        conditions: [],
        allergies: [],
        medications: [],
      }).valid,
      true,
    );
  });
  it('supports JSON serialization and is deterministic without mutating nested source objects', () => {
    const source = {
      synthetic: true,
      records: [clinical(), { ...clinical(), observations: [null] }],
    };
    const before = JSON.stringify(source);
    const first = analyze(source);
    assert.deepEqual(first, analyze(source));
    assert.deepEqual(first, analyze(before, { encoding: 'json' }));
    assert.equal(JSON.stringify(source), before);
    assert.equal(Object.isFrozen(source), false);
    assert.equal(Object.isFrozen(source.records), false);
  });
});

describe('FHIR structural rules', () => {
  it('accepts unfamiliar resource types without claiming R4 conformance', () => {
    const report = analyze({ resourceType: 'ExternalResource', id: 17, extra: true });
    assert.equal(report.valid, true);
    assert.equal(report.format, 'fhir-r4');
    assert.equal(report.summary.rulesExecuted, 4);
  });
  it('reports missing, non-string and blank resource type markers in explicit FHIR arrays', () => {
    const report = analyze(
      [{}, { resourceType: null }, { resourceType: 1 }, { resourceType: '  ' }],
      { ...fhir, includeEvidence: true },
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      ['/0/resourceType', '/1/resourceType', '/2/resourceType', '/3/resourceType'],
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.actual),
      ['missing', 'null', 'number', 'blank string'],
    );
    assert.equal(
      report.issues.every((issue) => issue.ruleId === resourceId),
      true,
    );
  });
  it('detects malformed resource markers automatically when present', () => {
    assert.deepEqual(paths({ resourceType: false }), ['/resourceType']);
  });
  it('reports primitive FHIR array members once', () => {
    assert.deepEqual(
      analyze([null, { resourceType: 'Patient' }, []], fhir).issues.map((issue) => [
        issue.ruleId,
        issue.path,
      ]),
      [
        [recordId, '/0'],
        [recordId, '/2'],
      ],
    );
  });
  it('checks common FHIR container shapes', () => {
    const source = {
      resourceType: 'Patient',
      meta: [],
      text: false,
      contained: {},
      extension: [null, {}],
      modifierExtension: 'bad',
    };
    assert.deepEqual(paths(source), [
      '/meta',
      '/text',
      '/contained',
      '/extension/0',
      '/modifierExtension',
    ]);
    assert.equal(
      analyze(source).issues.every((issue) => issue.ruleId === containersId),
      true,
    );
  });
  it('walks contained resource positions but does not walk arbitrary extension payloads', () => {
    const source = {
      resourceType: 'Patient',
      contained: [{ resourceType: 'Observation', contained: [{}] }],
      extension: [{ valueCodeableConcept: { resourceType: null } }],
    };
    assert.deepEqual(paths(source), ['/contained/0/contained/0/resourceType']);
  });
  it('allows an omitted or empty Bundle entry collection', () => {
    assert.equal(analyze({ resourceType: 'Bundle', type: 'collection' }).valid, true);
    assert.equal(analyze(bundle([])).valid, true);
    assert.equal(analyze(bundle([])).summary.records, 0);
  });
  it('reports malformed Bundle entry collection even if no record was extracted', () => {
    for (const entry of [false, null, {}, 'bad']) {
      const report = analyze({ resourceType: 'Bundle', entry });
      assert.equal(report.summary.records, 0);
      assert.deepEqual(
        report.issues.map((issue) => [issue.ruleId, issue.path]),
        [[bundleId, '/entry']],
      );
      assert.equal(report.valid, false);
    }
  });
  it('allows request-only and response-only entries without inventing a required resource', () => {
    const source = {
      resourceType: 'Bundle',
      type: 'batch',
      entry: [{ request: { method: 'GET', url: 'Patient/1' } }, { response: { status: '204' } }],
    };
    const report = analyze(source);
    assert.equal(report.valid, true);
    assert.equal(report.summary.records, 2);
    assert.equal(report.summary.rulesExecuted, 4);
  });
  it('reports invalid entries, empty entry objects and invalid entry metadata once', () => {
    const report = analyze(
      bundle([
        false,
        {},
        { resource: null },
        { request: [] },
        { response: false },
        { search: [], resource: { resourceType: 'Patient' }, link: [null], fullUrl: 3 },
      ]),
    );
    assert.deepEqual(
      report.issues.map((issue) => issue.path),
      [
        '/entry/0',
        '/entry/1',
        '/entry/2/resource',
        '/entry/3/request',
        '/entry/4/response',
        '/entry/5/search',
        '/entry/5/link/0',
        '/entry/5/fullUrl',
      ],
    );
    assert.equal(
      report.issues.every((issue) => issue.ruleId === bundleId),
      true,
    );
    assert.equal(report.summary.errors, 8);
  });
  it('checks resource markers and containers under original Bundle resource paths', () => {
    const report = analyze(
      bundle([{ resource: {} }, { resource: { resourceType: 'Patient', meta: [] } }]),
    );
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path, issue.recordIndex]),
      [
        [resourceId, '/entry/0/resource/resourceType', 0],
        [containersId, '/entry/1/resource/meta', 1],
      ],
    );
  });
  it('checks Bundle-level link and supplied type shape without enforcing workflow enums', () => {
    assert.deepEqual(paths({ resourceType: 'Bundle', type: null, link: [null] }), [
      '/type',
      '/link/0',
    ]);
    assert.equal(analyze({ resourceType: 'Bundle', type: 'unmodeled' }).valid, true);
  });
  it('checks nested Bundles in arrays and resource positions without flattening the input', () => {
    const source = [
      bundle([{ resource: bundle([{ resource: {} }]) }]),
      { resourceType: 'Patient' },
    ];
    const report = analyze(source);
    assert.equal(report.summary.records, 2);
    assert.deepEqual(
      report.issues.map((issue) => [issue.path, issue.recordIndex]),
      [['/0/entry/0/resource/entry/0/resource/resourceType', 0]],
    );
  });
  it('keeps wrapper-level findings separate from unrelated prepared resource indices', () => {
    const report = analyze(bundle([{ resource: { resourceType: 'Patient' }, request: false }]));
    assert.equal(report.issues[0]?.recordIndex, undefined);
    assert.equal(report.issues[0]?.path, '/entry/0/request');
  });
  it('handles NDJSON FHIR records with deterministic source paths', () => {
    const report = analyze(
      '{"resourceType":"Patient"}\r\n\r\n{"resourceType":"Observation","meta":false}\r\n',
      { encoding: 'ndjson' },
    );
    assert.deepEqual(
      report.issues.map((issue) => [issue.path, issue.recordIndex]),
      [['/1/meta', 1]],
    );
  });
  it('respects FHIR rule configuration and preserves later rule execution', () => {
    const source = bundle([{ resource: { resourceType: null }, search: false }]);
    const report = analyze(source, {
      rules: { [resourceId]: { enabled: false }, [bundleId]: { severity: 'warning' } },
    });
    assert.equal(report.valid, true);
    assert.equal(report.summary.warnings, 1);
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path]),
      [[bundleId, '/entry/0/search']],
    );
    assert.equal(
      report.ruleResults.find((result) => result.ruleId === resourceId)?.reason,
      'disabled',
    );
  });
});
