import { assert, describe, it } from 'vitest';
import { createHealthLint, prepareHealthLintInput } from '../src/index.js';

const patient = { resourceType: 'Patient', id: 'p' };
const bundle = {
  resourceType: 'Bundle',
  id: 'b',
  type: 'collection',
  entry: [{ fullUrl: 'urn:uuid:p', resource: patient }],
};
const ndjson = { encoding: 'ndjson' } as const;
const lint = createHealthLint();
const closed = { rules: { 'reference.fhir-bundle': { options: { closed: true } } } };

describe('Preserved FHIR Bundle NDJSON', () => {
  it('normalizes the root and preserves metadata, entry paths and physical lines', () => {
    const result = prepareHealthLintInput(`\ufeff\r\n\r\n${JSON.stringify(bundle)}\r\n`, ndjson);
    assert.equal(result.encoding, 'ndjson');
    assert.equal(result.shape, 'bundle');
    assert.equal(result.format, 'fhir-r4');
    assert.deepEqual(result.root, bundle);
    assert.deepEqual(result.records, [{ value: patient, path: '/entry/0/resource', line: 3 }]);
    assert.ok(Object.isFrozen(result.root));
    assert.ok(Object.isFrozen(result.records[0]));
  });
  it('produces identical reports for object, JSON and preserved NDJSON', () => {
    const expected = lint.analyze(bundle);
    assert.deepEqual(lint.analyze(JSON.stringify(bundle)), expected);
    assert.deepEqual(lint.analyze(JSON.stringify(bundle), ndjson), expected);
    assert.deepEqual(
      lint.analyze(JSON.stringify(bundle), { ...ndjson, format: 'fhir-r4' }),
      expected,
    );
  });
  it('keeps auto encoding as JSON for a single object', () => {
    assert.equal(prepareHealthLintInput(JSON.stringify(bundle)).encoding, 'json');
  });
  it('preserves request-only and response-only entries', () => {
    const value = {
      ...bundle,
      type: 'transaction',
      entry: [{ request: { method: 'DELETE', url: 'Patient/p' } }, { response: { status: '200' } }],
    };
    const prepared = prepareHealthLintInput(JSON.stringify(value), ndjson);
    assert.deepEqual(
      prepared.records.map((record) => record.path),
      ['/entry/0', '/entry/1'],
    );
    assert.deepEqual(lint.analyze(JSON.stringify(value), ndjson), lint.analyze(value));
  });
  it('preserves malformed entries and their diagnostic paths and indices', () => {
    const value = {
      ...bundle,
      entry: [null, { resource: { resourceType: 'Patient', id: 'bad id' } }],
    };
    const expected = lint.analyze(value);
    assert.ok(expected.issues.length > 0);
    assert.deepEqual(lint.analyze(JSON.stringify(value), ndjson), expected);
  });
  it('keeps empty and malformed entry containers equivalent', () => {
    for (const entry of [[], null, 'invalid']) {
      const value = { ...bundle, entry };
      assert.deepEqual(lint.analyze(JSON.stringify(value), ndjson), lint.analyze(value));
      assert.equal(prepareHealthLintInput(JSON.stringify(value), ndjson).records.length, 0);
    }
  });
  it('does not unwrap generic or MedMock overrides', () => {
    for (const format of ['generic', 'medmock'] as const) {
      const result = prepareHealthLintInput(JSON.stringify(bundle), { ...ndjson, format });
      assert.equal(result.shape, 'array');
      assert.deepEqual(result.root, [bundle]);
    }
  });
  it('keeps ordinary single and multiple resource streams as arrays', () => {
    for (const values of [[patient], [patient, { ...patient, id: 'q' }], []]) {
      const result = prepareHealthLintInput(
        values.map((value) => JSON.stringify(value)).join('\n'),
        ndjson,
      );
      assert.equal(result.shape, 'array');
      assert.deepEqual(result.root, values);
    }
  });
  it('keeps multiple Bundle scopes separate and preserves array paths', () => {
    const observation = {
      resourceType: 'Observation',
      id: 'o',
      status: 'final',
      code: { text: 'Example' },
      subject: { reference: 'Patient/p' },
    };
    const other = { ...bundle, id: 'other', entry: [{ resource: observation }] };
    const values = [bundle, other];
    const text = values.map((value) => JSON.stringify(value)).join('\n');
    const prepared = prepareHealthLintInput(text, ndjson);
    assert.equal(prepared.shape, 'array');
    assert.deepEqual(
      prepared.records.map((record) => record.path),
      ['/0', '/1'],
    );
    const expected = lint.analyze(values, closed);
    assert.ok(
      expected.issues.some(
        (issue) => issue.ruleId === 'reference.fhir-bundle' && issue.path.startsWith('/1/entry/'),
      ),
    );
    assert.deepEqual(lint.analyze(text, { ...closed, ...ndjson }), expected);
  });
  it('preserves closed reference resolution and diagnostic paths', () => {
    const value = {
      ...bundle,
      entry: [
        ...bundle.entry,
        {
          resource: {
            resourceType: 'Observation',
            id: 'o',
            status: 'final',
            code: { text: 'Example' },
            subject: { reference: 'Patient/missing' },
          },
        },
      ],
    };
    const expected = lint.analyze(value, closed);
    assert.ok(expected.issues.some((issue) => issue.ruleId === 'reference.fhir-bundle'));
    assert.deepEqual(lint.analyze(JSON.stringify(value), { ...closed, ...ndjson }), expected);
  });
  it('uses the same depth budget as object input', () => {
    const value = { resourceType: 'Bundle', type: 'collection', entry: [] };
    assert.deepEqual(
      prepareHealthLintInput(JSON.stringify(value), { ...ndjson, maxDepth: 1 }).root,
      prepareHealthLintInput(value, { maxDepth: 1 }).root,
    );
  });
});
