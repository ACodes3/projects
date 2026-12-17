import { assert, describe, it } from 'vitest';
import {
  createHealthLint,
  HealthLint,
  HEALTHLINT_STRUCTURAL_RULES,
  HEALTHLINT_COMPLETENESS_RULES,
  HEALTHLINT_IDENTITY_RULES,
  HEALTHLINT_REFERENCE_RULES,
  HEALTHLINT_TEMPORAL_RULES,
  HEALTHLINT_CLINICAL_RULES,
  HEALTHLINT_TERMINOLOGY_RULES,
} from '../src/index.js';
import type { HealthLintOptions, HealthLintRule } from '../src/index.js';

const genericId = 'identity.generic-keys';
const medmockId = 'identity.medmock-id';
const medmockDuplicate = 'identity.medmock-duplicate';
const fhirId = 'identity.fhir-logical-id';
const fhirDuplicate = 'identity.fhir-duplicate';
const fullUrlId = 'identity.fhir-bundle-fullurl';
const ids = [genericId, medmockId, medmockDuplicate, fhirId, fhirDuplicate, fullUrlId];
const lint = new HealthLint(HEALTHLINT_IDENTITY_RULES);
const medmock: HealthLintOptions = { format: 'medmock' };
const fhir: HealthLintOptions = { format: 'fhir-r4' };

function keys(...keyFields: string[]): HealthLintOptions {
  return { rules: { [genericId]: { options: { keyFields } } } };
}
function paths(source: unknown, options?: HealthLintOptions) {
  const report = lint.analyze(source, options);
  assert.equal(report.summary.rulesFailed, 0);
  return report.issues.map((issue) => [issue.ruleId, issue.path]);
}
function resource(id?: string, resourceType = 'Patient', versionId?: string) {
  return {
    resourceType,
    ...(id === undefined ? {} : { id }),
    ...(versionId === undefined ? {} : { meta: { versionId } }),
  };
}
function bundle(entry: unknown[], type = 'collection') {
  return { resourceType: 'Bundle', type, entry };
}
function scenario() {
  return {
    synthetic: true,
    patients: [{ id: 'P' }],
    encounters: [{ id: 'E', patientId: 'P' }],
    conditions: [],
    allergies: [],
    medications: [],
    observations: [],
  };
}
function clinical(prefix: string) {
  const entity = (suffix: string) => ({
    id: `${prefix}-${suffix}`,
    patientId: `${prefix}-P`,
    synthetic: true,
  });
  return {
    synthetic: true,
    ruleVersion: '1.0.0',
    patient: entity('P'),
    physicalProfile: entity('PHY'),
    encounters: [entity('E')],
    conditions: [entity('C')],
    allergies: [],
    medications: [],
    observations: [],
    laboratoryPanels: [],
    procedures: [],
    immunizations: [],
    clinicalNotes: [],
    familyHistory: { ...entity('FAM'), entries: [] },
    socialHistory: entity('SOC'),
    timeline: { ...entity('T'), events: [] },
  };
}

describe('Identity catalog', () => {
  it('exports six frozen rules in stable order', () => {
    assert.deepEqual(
      HEALTHLINT_IDENTITY_RULES.map((rule) => rule.id),
      ids,
    );
    assert.equal(Object.isFrozen(HEALTHLINT_IDENTITY_RULES), true);
    assert.equal(
      HEALTHLINT_IDENTITY_RULES.every(
        (rule) =>
          Object.isFrozen(rule) &&
          Object.isFrozen(rule.formats) &&
          rule.category === 'identity' &&
          rule.severity === 'error',
      ),
      true,
    );
  });
  it('registers structure, completeness, identity and custom rules in order', () => {
    const custom: HealthLintRule = {
      id: 'custom.after-identity',
      category: 'identity',
      severity: 'info',
      description: 'Custom rule.',
      formats: ['generic'],
      evaluate: () => [],
    };
    assert.deepEqual(
      createHealthLint([custom])
        .analyze({})
        .ruleResults.map((result) => result.ruleId),
      [
        ...HEALTHLINT_STRUCTURAL_RULES.map((rule) => rule.id),
        ...HEALTHLINT_COMPLETENESS_RULES.map((rule) => rule.id),
        ...ids,
        ...HEALTHLINT_REFERENCE_RULES.map((rule) => rule.id),
        ...HEALTHLINT_TEMPORAL_RULES.map((rule) => rule.id),
        ...HEALTHLINT_CLINICAL_RULES.map((rule) => rule.id),
        ...HEALTHLINT_TERMINOLOGY_RULES.map((rule) => rule.id),
        custom.id,
      ],
    );
    const first = HEALTHLINT_IDENTITY_RULES[0];
    assert.ok(first);
    assert.throws(() => createHealthLint([first]));
    assert.equal(new HealthLint().analyze({}).complete, false);
  });
  it('runs identity rules only for the selected format', () => {
    assert.equal(lint.analyze({}).summary.rulesExecuted, 1);
    assert.equal(lint.analyze({}, medmock).summary.rulesExecuted, 2);
    assert.equal(lint.analyze(resource()).summary.rulesExecuted, 3);
  });
  it('supports disabling rules and severity overrides', () => {
    const source = [resource('A'), resource('A')];
    const warning = lint.analyze(source, { rules: { [fhirDuplicate]: { severity: 'warning' } } });
    assert.equal(warning.valid, true);
    assert.equal(warning.summary.warnings, 1);
    assert.deepEqual(paths(source, { rules: { [fhirDuplicate]: { enabled: false } } }), []);
  });
  it('rejects unsupported options for nonconfigurable rules atomically', () => {
    const report = lint.analyze(resource('A'), {
      rules: { [fhirId]: { options: { typo: true } } },
    });
    assert.equal(report.complete, false);
    assert.equal(report.valid, false);
    assert.equal(report.summary.rulesFailed, 1);
  });
  it('does not expose raw duplicate IDs, even with evidence enabled', () => {
    const source = [resource('private-ID'), resource('private-ID')];
    const plain = lint.analyze(source);
    const evidence = lint.analyze(source, { includeEvidence: true });
    assert.equal(plain.issues[0]?.actual, undefined);
    assert.deepEqual(evidence.issues[0]?.actual, { firstPath: '/0/id' });
    assert.equal(evidence.issues[0]?.recordIndex, 1);
    assert.equal(JSON.stringify(evidence).includes('private-ID'), false);
  });
});

describe('Generic identities', () => {
  it('does not assume an identity contract without configured keys', () =>
    assert.deepEqual(paths([{ id: null }, { id: 'A' }, { id: 'A' }]), []));
  it('reports the second and later occurrences in input order', () => {
    assert.deepEqual(paths([{ id: 'A' }, { id: 'A' }, { id: 'B' }, { id: 'A' }], keys('id')), [
      [genericId, '/1/id'],
      [genericId, '/3/id'],
    ]);
  });
  it('requires all configured components but never indexes an invalid composite key', () => {
    assert.deepEqual(paths([{ x: 1 }, { x: 1 }, { x: null, y: '' }], keys('x', 'y')), [
      [genericId, '/0/y'],
      [genericId, '/1/y'],
      [genericId, '/2/x'],
      [genericId, '/2/y'],
    ]);
  });
  it('handles composite keys without delimiter collisions', () => {
    assert.deepEqual(
      paths(
        [
          { a: 'x|y', b: 'z' },
          { a: 'x', b: 'y|z' },
          { a: 'x|y', b: 'z' },
        ],
        keys('a', 'b'),
      ),
      [[genericId, '/2/a']],
    );
  });
  it('distinguishes numbers from strings and preserves case, whitespace and leading zeros', () => {
    assert.deepEqual(
      paths(
        [0, '0', '00', 'A', 'a', ' A ', 0].map((id) => ({ id })),
        keys('id'),
      ),
      [[genericId, '/6/id']],
    );
  });
  it('rejects noninteger or unsafe numeric keys, boolean keys and complex values', () => {
    assert.deepEqual(
      paths(
        [1.5, Number.MAX_SAFE_INTEGER + 1, false, [], {}].map((id) => ({ id })),
        keys('id'),
      ),
      [0, 1, 2, 3, 4].map((index) => [genericId, `/${index}/id`]),
    );
  });
  it('uses exact own field names and JSON Pointer escaping', () => {
    assert.deepEqual(paths([{ 'a/b~': 'x' }, { 'a/b~': 'x' }, {}], keys('a/b~')), [
      [genericId, '/1/a~1b~0'],
      [genericId, '/2/a~1b~0'],
    ]);
    assert.deepEqual(paths({}, keys('toString')), [[genericId, '/toString']]);
  });
  it('handles an explicitly configured single root record', () =>
    assert.deepEqual(paths({}, keys('id')), [[genericId, '/id']]));
  it('ignores malformed scalar members rather than inventing fields', () =>
    assert.deepEqual(paths([null, 1, {}, []], keys('id')), [[genericId, '/2/id']]));
  it('preserves CSV key strings including leading zeros', () =>
    assert.deepEqual(
      paths('id,site\r\n01,A\r\n1,A\r\n01,A\r\n', { ...keys('id', 'site'), encoding: 'csv' }),
      [[genericId, '/2/id']],
    ));
  it('handles JSON and NDJSON equivalently', () => {
    const source = [{ id: 'A' }, { id: 'A' }];
    const options = keys('id');
    assert.deepEqual(lint.analyze(source, options), lint.analyze(JSON.stringify(source), options));
    assert.deepEqual(
      lint.analyze(source, options),
      lint.analyze(source.map((item) => JSON.stringify(item)).join('\n'), {
        ...options,
        encoding: 'ndjson',
      }),
    );
  });
  it('fails atomically for invalid configured keys', () => {
    for (const options of [
      { keyFields: [] },
      { keyFields: ['id', 'id'] },
      { keyFields: [' '] },
      { keyFields: [2] },
      { keyFields: 'id' },
      { keyFields: null },
      { typo: true },
    ]) {
      const report = lint.analyze([{ id: 'A' }, { id: 'A' }], {
        rules: { [genericId]: { options } },
      });
      assert.equal(report.summary.rulesFailed, 1);
      assert.equal(report.complete, false);
      assert.deepEqual(report.issues, []);
    }
  });
});

describe('MedMock identities', () => {
  it('checks supplied IDs without imposing generated prefix patterns', () => {
    assert.deepEqual(paths([{ id: 'custom-id' }, { id: 'CUSTOM-ID' }], medmock), []);
    assert.deepEqual(
      paths(
        [null, '', ' ', 'a b', 1, false, {}].map((id) => ({ id })),
        medmock,
      ),
      [0, 1, 2, 3, 4, 5, 6].map((index) => [medmockId, `/${index}/id`]),
    );
  });
  it('leaves absent MedMock IDs to completeness', () => assert.deepEqual(paths({}, medmock), []));
  it('detects duplicates in an independent record array', () =>
    assert.deepEqual(paths([{ id: 'P' }, { id: 'P' }], medmock), [[medmockDuplicate, '/1/id']]));
  it('detects duplicate IDs across scenario collections', () => {
    const source = { ...scenario(), conditions: [{ id: 'E' }, { id: 'P' }] };
    const report = lint.analyze(source, { includeEvidence: true });
    assert.deepEqual(
      report.issues.map((issue) => [issue.ruleId, issue.path, issue.recordIndex, issue.actual]),
      [
        [medmockDuplicate, '/conditions/0/id', 2, { firstPath: '/encounters/0/id' }],
        [medmockDuplicate, '/conditions/1/id', 3, { firstPath: '/patients/0/id' }],
      ],
    );
  });
  it('does not treat references as repeated entity identities', () => {
    const source = {
      ...scenario(),
      observations: [
        { id: 'O1', patientId: 'P', measurementSetId: 'S', encounterId: 'E' },
        { id: 'O2', patientId: 'P', measurementSetId: 'S', encounterId: 'E' },
      ],
    };
    assert.deepEqual(paths(source), []);
  });
  it('checks nested clinical singletons and collection entities', () => {
    const source = clinical('A');
    assert.deepEqual(
      paths({
        ...source,
        familyHistory: { ...source.familyHistory, id: source.patient.id },
        clinicalNotes: [{ id: source.encounters[0]?.id ?? '' }],
      }),
      [
        [medmockDuplicate, '/clinicalNotes/0/id'],
        [medmockDuplicate, '/familyHistory/id'],
      ],
    );
  });
  it('checks invalid IDs in nested clinical models', () => {
    const source = clinical('A');
    assert.deepEqual(
      paths({ ...source, physicalProfile: { id: null }, timeline: { id: 'bad id' } }),
      [
        [medmockId, '/physicalProfile/id'],
        [medmockId, '/timeline/id'],
      ],
    );
  });
  it('uses a dataset-wide namespace across clinical patients', () => {
    const a = clinical('A');
    const b = clinical('B');
    const source = { synthetic: true, records: [a, { ...b, conditions: [{ id: a.patient.id }] }] };
    const report = lint.analyze(source);
    assert.deepEqual(paths(source), [[medmockDuplicate, '/records/1/conditions/0/id']]);
    assert.equal(report.issues[0]?.recordIndex, 1);
  });
  it('detects repeated clinical patient IDs across top-level records', () => {
    const a = clinical('A');
    const b = clinical('B');
    assert.deepEqual(paths([a, { ...b, patient: a.patient }]), [
      [medmockDuplicate, '/1/patient/id'],
    ]);
  });
  it('does not interpret family entries, laboratory results or timeline references as entities', () => {
    const source = clinical('A');
    assert.deepEqual(
      paths({
        ...source,
        familyHistory: { ...source.familyHistory, entries: [{ id: source.patient.id }] },
        laboratoryPanels: [{ id: 'L', results: [{ id: source.patient.id }] }],
        timeline: {
          ...source.timeline,
          events: [{ recordId: source.patient.id }, { recordId: source.patient.id }],
        },
      }),
      [],
    );
  });
  it('skips malformed containers without failing the identity rule', () => {
    assert.deepEqual(
      paths({ synthetic: true, patients: [null, { id: 'P' }], encounters: null, observations: {} }),
      [],
    );
  });
});

describe('FHIR logical identity', () => {
  it('allows absent logical IDs, including POST resource bodies', () => {
    assert.deepEqual(paths(resource()), []);
    assert.deepEqual(
      paths(
        bundle(
          [{ request: { method: 'POST', url: 'Patient' }, resource: resource() }],
          'transaction',
        ),
      ),
      [],
    );
  });
  it('accepts the R4 lexical domain including 64 characters and uppercase IDs', () => {
    assert.deepEqual(
      paths([
        resource('A.-0'),
        resource('a'.repeat(64)),
        resource('A0B1C2D3-E4F5-4678-9ABC-DEF012345678'),
      ]),
      [],
    );
  });
  it('rejects invalid ID lexical forms and lengths', () => {
    const source = ['', ' ', 'é', 'a_b', 'a/b', 'a\n', 'x'.repeat(65), 7, null].map((id) => ({
      resourceType: 'Patient',
      id,
    }));
    assert.deepEqual(
      paths(source),
      source.map((_, index) => [fhirId, `/${index}/id`]),
    );
  });
  it('checks version IDs at their original paths', () =>
    assert.deepEqual(paths({ ...resource('A'), meta: { versionId: 'bad version' } }), [
      [fhirId, '/meta/versionId'],
    ]));
  it('does not validate arbitrary nested ID-like fields', () =>
    assert.deepEqual(
      paths({
        ...resource('A'),
        identifier: [{ id: 'not an identity', system: 'urn:test', value: 'A' }],
        arbitrary: { resourceType: 'Patient', id: 1 },
      }),
      [],
    ));
  it('distinguishes resource types, case and version in flat datasets', () => {
    assert.deepEqual(
      paths([
        resource('A'),
        resource('A', 'Observation'),
        resource('a'),
        resource('A', 'Patient', '1'),
        resource('A', 'Patient', '2'),
        resource('A', 'Patient', '1'),
      ]),
      [[fhirDuplicate, '/5/id']],
    );
  });
  it('detects repeated unversioned resources even with different content', () =>
    assert.deepEqual(paths([resource('A'), { ...resource('A'), active: false }]), [
      [fhirDuplicate, '/1/id'],
    ]));
  it('does not assume business identifiers are globally unique', () => {
    const identifier = [{ system: 'urn:test', value: 'same' }];
    assert.deepEqual(
      paths([
        { ...resource('A'), identifier },
        { ...resource('B'), identifier },
      ]),
      [],
    );
  });
  it('does not group invalid IDs as valid duplicate keys', () =>
    assert.deepEqual(paths([resource('invalid id'), resource('invalid id')]), [
      [fhirId, '/0/id'],
      [fhirId, '/1/id'],
    ]));
  it('checks contained identity within a resource across types and versions', () => {
    assert.deepEqual(
      paths({ ...resource('A'), contained: [resource('X'), resource('X', 'Observation', '2')] }),
      [[fhirDuplicate, '/contained/1/id']],
    );
  });
  it('does not compare contained IDs to the containing resource or other containers', () => {
    assert.deepEqual(
      paths([
        { ...resource('A'), contained: [resource('A')] },
        { ...resource('B'), contained: [resource('A')] },
      ]),
      [],
    );
  });
  it('walks actual contained and nested bundle resources with record indices', () => {
    const source = bundle([
      { resource: bundle([{ resource: { ...resource('X'), contained: [resource('bad id')] } }]) },
    ]);
    const report = lint.analyze(source);
    assert.deepEqual(paths(source), [
      [fhirId, '/entry/0/resource/entry/0/resource/contained/0/id'],
    ]);
    assert.equal(report.issues[0]?.recordIndex, 0);
  });
  it('checks Bundle root identity without comparing it to its entries', () => {
    assert.deepEqual(paths({ ...bundle([{ resource: resource('B', 'Bundle') }]), id: 'B' }), []);
    assert.deepEqual(paths({ ...bundle([]), id: 'bad id' }), [[fhirId, '/id']]);
  });
  it('preserves malformed marker and container handling under explicit FHIR format', () => {
    assert.deepEqual(
      paths([{}, null, { resourceType: 'Patient', contained: {} }, bundle([null, {}])], fhir),
      [],
    );
  });
});

describe('FHIR Bundle identity scopes', () => {
  const url = 'https://example.invalid/fhir/Patient/A';
  it('reports duplicate fullUrl/version pairs and correct prepared record ownership', () => {
    const source = bundle([
      { fullUrl: url, resource: resource('A') },
      { fullUrl: url, resource: resource('A') },
    ]);
    const report = lint.analyze(source, { includeEvidence: true });
    assert.deepEqual(paths(source), [[fullUrlId, '/entry/1/fullUrl']]);
    assert.equal(report.issues[0]?.recordIndex, 1);
    assert.deepEqual(report.issues[0]?.actual, { firstPath: '/entry/0/fullUrl' });
  });
  it('allows the same fullUrl with distinct version IDs', () => {
    assert.deepEqual(
      paths(
        bundle([
          { fullUrl: url, resource: resource('A', 'Patient', '1') },
          { fullUrl: url, resource: resource('A', 'Patient', '2') },
        ]),
      ),
      [],
    );
  });
  it('detects the repeated version even after another version of the same URL', () => {
    assert.deepEqual(
      paths(
        bundle(
          ['1', '2', '1'].map((versionId) => ({
            fullUrl: url,
            resource: resource('A', 'Patient', versionId),
          })),
        ),
      ),
      [[fullUrlId, '/entry/2/fullUrl']],
    );
  });
  it('does not infer equivalence of different URLs or namespaces', () => {
    assert.deepEqual(
      paths(
        bundle([
          { fullUrl: url, resource: resource('A') },
          { fullUrl: 'https://other.invalid/fhir/Patient/A', resource: resource('A') },
          { fullUrl: 'urn:uuid:11111111-1111-4111-8111-111111111111', resource: resource('A') },
        ]),
      ),
      [],
    );
  });
  it('detects duplicate logical identities in unqualified entries only', () => {
    assert.deepEqual(
      paths(
        bundle([
          { resource: resource('A') },
          { resource: resource('A') },
          { fullUrl: url, resource: resource('A') },
        ]),
      ),
      [[fhirDuplicate, '/entry/1/resource/id']],
    );
  });
  it('exempts history Bundles from duplicate entry constraints', () => {
    assert.deepEqual(
      paths(
        bundle(
          [
            { fullUrl: url, resource: resource('A') },
            { fullUrl: url, resource: resource('A') },
            { resource: resource('B') },
            { resource: resource('B') },
          ],
          'history',
        ),
      ),
      [],
    );
  });
  it('checks version-specific and relative fullUrls even in history Bundles', () => {
    assert.deepEqual(
      paths(
        bundle(
          [
            { fullUrl: `${url}/_history/1` },
            { fullUrl: 'Patient/A' },
            { fullUrl: 'urn:' },
            { fullUrl: 'https://example.invalid/A B' },
          ],
          'history',
        ),
      ),
      [0, 1, 2, 3].map((index) => [fullUrlId, `/entry/${index}/fullUrl`]),
    );
  });
  it('does not repeat structural wrong-type and blank fullUrl findings', () => {
    assert.deepEqual(paths(bundle([{ fullUrl: null }, { fullUrl: 1 }, { fullUrl: ' ' }])), []);
    const report = createHealthLint().analyze(bundle([{ fullUrl: null, resource: resource() }]));
    assert.equal(report.issues.filter((issue) => issue.path === '/entry/0/fullUrl').length, 1);
  });
  it('supports resource-free request or response entries with explicit fullUrls', () => {
    const source = bundle(
      [
        { fullUrl: 'urn:test:A', response: { status: '204' } },
        { fullUrl: 'urn:test:A', response: { status: '204' } },
      ],
      'batch-response',
    );
    const report = lint.analyze(source);
    assert.deepEqual(paths(source), [[fullUrlId, '/entry/1/fullUrl']]);
    assert.equal(report.issues[0]?.recordIndex, 1);
  });
  it('keeps duplicate URL indexes separate for each nested Bundle', () => {
    const nested = bundle([{ fullUrl: url, resource: resource('A') }]);
    assert.deepEqual(paths(bundle([{ resource: nested }, { resource: nested }])), []);
    const source = bundle([{ resource: bundle([{ fullUrl: url }, { fullUrl: url }]) }]);
    assert.deepEqual(paths(source), [[fullUrlId, '/entry/0/resource/entry/1/fullUrl']]);
  });
  it('preserves the source and configuration across deterministic analyses', () => {
    const source = bundle([
      { fullUrl: url, resource: resource('A') },
      { fullUrl: url, resource: resource('A') },
    ]);
    const options: HealthLintOptions = {
      includeEvidence: true,
      rules: { [fullUrlId]: { severity: 'warning' } },
    };
    const before = JSON.stringify([source, options]);
    const report = lint.analyze(source, options);
    assert.deepEqual(report, lint.analyze(source, options));
    assert.equal(report.valid, true);
    assert.equal(JSON.stringify([source, options]), before);
  });
  it('retains the combined catalog and existing completeness behavior', () => {
    const report = createHealthLint().analyze([
      resource('A'),
      resource('A'),
      { resourceType: 'Observation' },
    ]);
    assert.deepEqual(
      report.issues.map((issue) => issue.category),
      ['completeness', 'completeness', 'identity'],
    );
    assert.equal(report.summary.rulesFailed, 0);
    assert.equal(report.score, null);
  });
});
