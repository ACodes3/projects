import { assert, describe, it } from 'vitest';
import {
  HealthLint,
  HEALTHLINT_STRUCTURAL_RULES,
  HEALTHLINT_COMPLETENESS_RULES,
} from '../src/index.js';

const lint = new HealthLint([...HEALTHLINT_STRUCTURAL_RULES, ...HEALTHLINT_COMPLETENESS_RULES]);
const structure = 'structure.fhir-bundle';
const completeness = 'completeness.fhir-bundle';
const patient = { resourceType: 'Patient', id: 'p' };
const write = (method: string, url: unknown) => ({
  resourceType: 'Bundle',
  type: 'transaction',
  entry: [{ resource: patient, request: { method, url } }],
});
const search = (total: unknown, modes: readonly string[] = ['match']) => ({
  resourceType: 'Bundle',
  type: 'searchset',
  total,
  entry: modes.map((mode) => ({ resource: patient, search: { mode } })),
});
const document = (identifier?: unknown) => ({
  resourceType: 'Bundle',
  type: 'document',
  ...(identifier === undefined ? {} : { identifier }),
});
const findings = (value: unknown) =>
  lint
    .analyze(value)
    .issues.filter((issue) => [structure, completeness].includes(issue.ruleId))
    .map(({ ruleId, path }) => [ruleId, path]);

describe('Selected FHIR Bundle workflow constraints', () => {
  for (const [method, url] of [
    ['POST', 'Patient'],
    ['PUT', 'Patient/p'],
    ['PUT', 'Patient?identifier=urn:test|p'],
    ['POST', 'Patient/$custom'],
    ['POST', 'https://example.org/fhir/Patient'],
    ['PUT', '/fhir/Patient/p'],
    ['PATCH', 'Patient/p'],
  ] as const) {
    it(`accepts ${method} ${url}`, () => assert.deepEqual(findings(write(method, url)), []));
  }
  for (const [method, url] of [
    ['POST', 'invalid-request-url'],
    ['POST', 'Observation'],
    ['POST', 'Patient/p'],
    ['PUT', 'Patient'],
    ['PUT', 'Patient/other'],
    ['PUT', 'Observation/p'],
    ['PUT', 'Patient/bad id'],
    ['PUT', 'Patient/p#fragment'],
  ] as const) {
    it(`rejects ${method} ${url}`, () =>
      assert.deepEqual(findings(write(method, url)), [[structure, '/entry/0/request/url']]));
  }
  it('rejects unknown HTTP methods', () =>
    assert.deepEqual(findings(write('TRACE', 'Patient/p')), [
      [structure, '/entry/0/request/method'],
    ]));
  it('rejects nonstring URL', () =>
    assert.deepEqual(findings(write('POST', 5)), [[structure, '/entry/0/request/url']]));
  it('allows mixed methods and request-only entries', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        type: 'batch',
        entry: [
          { request: { method: 'GET', url: 'Patient?name=Example' } },
          { request: { method: 'DELETE', url: 'Patient/p' } },
          { resource: patient, request: { method: 'POST', url: 'Patient' } },
        ],
      }),
      [],
    ));
  it('accepts idless create', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        type: 'transaction',
        entry: [
          { resource: { resourceType: 'Patient' }, request: { method: 'POST', url: 'Patient' } },
        ],
      }),
      [],
    ));
  for (const total of [-1, 0.5, 2147483648, '1', null]) {
    it(`rejects invalid total ${String(total)}`, () =>
      assert.deepEqual(findings(search(total)), [[structure, '/total']]));
  }
  it('rejects total below explicit match count', () =>
    assert.deepEqual(findings(search(0)), [[structure, '/total']]));
  it('accepts paginated total', () => assert.deepEqual(findings(search(100)), []));
  it('does not count includes or outcomes', () =>
    assert.deepEqual(findings(search(1, ['match', 'include', 'outcome'])), []));
  it('does not infer matches from omitted search metadata', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        type: 'searchset',
        total: 0,
        entry: [{ resource: patient }],
      }),
      [],
    ));
  it('accepts absent total', () =>
    assert.deepEqual(findings({ resourceType: 'Bundle', type: 'searchset' }), []));
  it('accepts history total', () =>
    assert.deepEqual(findings({ resourceType: 'Bundle', type: 'history', total: 10 }), []));
  it('rejects collection total', () =>
    assert.deepEqual(findings({ resourceType: 'Bundle', type: 'collection', total: 0 }), [
      [structure, '/total'],
    ]));
  it('requires document identifier', () =>
    assert.deepEqual(findings(document()), [[completeness, '/identifier']]));
  it('requires document identifier system and value', () =>
    assert.deepEqual(findings(document({})), [
      [completeness, '/identifier/system'],
      [completeness, '/identifier/value'],
    ]));
  it('rejects blank and null identifier elements', () =>
    assert.deepEqual(findings(document({ system: '', value: null })), [
      [completeness, '/identifier/system'],
      [completeness, '/identifier/value'],
    ]));
  it('rejects nonstring identifier elements', () =>
    assert.deepEqual(findings(document({ system: 1, value: false })), [
      [structure, '/identifier/system'],
      [structure, '/identifier/value'],
    ]));
  it('accepts complete document identifier', () =>
    assert.deepEqual(findings(document({ system: 'urn:test', value: 'doc' })), []));
  it('does not require identifier for collection', () =>
    assert.deepEqual(findings({ resourceType: 'Bundle', type: 'collection' }), []));
  it('preserves nested paths', () =>
    assert.deepEqual(
      findings([{ resourceType: 'Bundle', type: 'collection', entry: [{ resource: document() }] }]),
      [[completeness, '/0/entry/0/resource/identifier']],
    ));
  it('preserves representation parity and immutability', () => {
    const value = write('POST', 'invalid-request-url');
    const before = JSON.stringify(value);
    const report = lint.analyze(value);
    assert.deepEqual(lint.analyze(before), report);
    assert.deepEqual(lint.analyze(`${before}\n`, { encoding: 'ndjson' }), report);
    assert.equal(JSON.stringify(value), before);
  });
  it('respects rule severity overrides', () => {
    const report = lint.analyze(search(0), { rules: { [structure]: { severity: 'warning' } } });
    assert.equal(report.issues[0]?.severity, 'warning');
  });
});
