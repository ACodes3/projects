import { assert, describe, it } from 'vitest';
import { HealthLintInputError, prepareHealthLintInput } from '../src/index.js';
import type { HealthLintInputErrorCode, HealthLintInputOptions } from '../src/index.js';

function rejects(
  input: unknown,
  code: HealthLintInputErrorCode,
  options?: HealthLintInputOptions,
): HealthLintInputError {
  try {
    prepareHealthLintInput(input, options);
  } catch (error) {
    if (!(error instanceof HealthLintInputError)) throw error;
    assert.equal(error.code, code);
    return error;
  }
  throw new Error('Expected input rejection.');
}

describe('HealthLint input preparation', () => {
  it('accepts a generic record without claiming clinical validity', () => {
    const result = prepareHealthLintInput({ id: '001', age: 0 });
    assert.equal(result.format, 'generic');
    assert.equal(result.encoding, 'object');
    assert.equal(result.shape, 'record');
    assert.deepEqual(result.records, [{ value: { id: '001', age: 0 }, path: '' }]);
  });
  it('creates a frozen detached snapshot of nested input', () => {
    const source = { nested: { value: 'Ž' } };
    const result = prepareHealthLintInput(source);
    assert.notEqual(result.root, source);
    assert.equal(Object.isFrozen(result.root), true);
    assert.equal(Object.isFrozen(result.records[0]), true);
    assert.equal(Object.isFrozen(result.records), true);
    source.nested.value = 'changed';
    assert.deepEqual(result.root, { nested: { value: 'Ž' } });
  });
  it('preserves array order and exact JSON Pointer locations', () => {
    const data = [{ id: 'A' }, null, 0];
    const result = prepareHealthLintInput(data);
    assert.deepEqual(
      result.records.map((record) => record.path),
      ['/0', '/1', '/2'],
    );
    assert.deepEqual(
      result.records.map((record) => record.value),
      data,
    );
  });
  it('handles empty arrays without inventing records', () => {
    assert.deepEqual(prepareHealthLintInput([]).records, []);
  });
  it('parses JSON including BOM and Unicode', () => {
    const result = prepareHealthLintInput('\ufeff{"name":"Živa","active":false,"n":0}');
    assert.equal(result.encoding, 'json');
    assert.deepEqual(result.root, { name: 'Živa', active: false, n: 0 });
  });
  it('does not confuse pretty JSON with NDJSON', () => {
    assert.equal(prepareHealthLintInput('[\n {"id":"a"},\n {"id":"b"}\n]').encoding, 'json');
  });
  it('detects NDJSON with blank lines and CRLF', () => {
    const result = prepareHealthLintInput('{"id":"a"}\r\n\r\n{"id":"b"}\r\n');
    assert.equal(result.encoding, 'ndjson');
    assert.deepEqual(
      result.records.map((record) => record.line),
      [1, 3],
    );
  });
  it('supports explicit single-line NDJSON', () => {
    assert.equal(prepareHealthLintInput('{"id":"a"}', { encoding: 'ndjson' }).shape, 'array');
  });
  it('reports the malformed NDJSON line without leaking its contents', () => {
    const error = rejects('{"id":"a"}\n{private}', 'INVALID_NDJSON', { encoding: 'ndjson' });
    assert.equal(error.line, 2);
    assert.equal(error.path, '/1');
    assert.equal(error.message.includes('private'), false);
  });
  it('rejects NDJSON scalars and arrays', () => {
    for (const text of ['null', '[]', '1']) rejects(text, 'INVALID_NDJSON', { encoding: 'ndjson' });
  });
  it('rejects malformed JSON without echoing input', () => {
    const error = rejects('{"secret":}', 'INVALID_JSON');
    assert.equal(error.message.includes('secret'), false);
  });
  it('rejects duplicate JSON member names including escaped equivalents', () => {
    rejects('{"id":1,"id":2}', 'INVALID_JSON');
    rejects('{"outer":{"a":1,"\\u0061":2}}', 'INVALID_JSON');
    assert.deepEqual(prepareHealthLintInput('{"a":{"id":1},"b":{"id":2}}').root, {
      a: { id: 1 },
      b: { id: 2 },
    });
  });
  it('rejects duplicate members inside NDJSON and retains the line number', () => {
    const error = rejects('{"id":1}\n{"id":2,"id":3}', 'INVALID_NDJSON');
    assert.equal(error.line, 2);
    assert.equal(error.path, '/1');
  });
  it('rejects unrecognized text and primitive roots', () => {
    rejects('not a dataset', 'UNKNOWN_ENCODING');
    for (const value of [null, 1, true, 'null', '"text"']) rejects(value, 'INVALID_ROOT');
  });
  it('detects CSV and preserves strings and leading zeroes', () => {
    const result = prepareHealthLintInput('id,age,active\n001,0,false\n002,,true\n');
    assert.equal(result.encoding, 'csv');
    assert.equal(result.format, 'generic');
    assert.deepEqual(result.root, [
      { id: '001', age: '0', active: 'false' },
      { id: '002', age: '', active: 'true' },
    ]);
    assert.deepEqual(
      result.records.map((record) => record.line),
      [2, 3],
    );
  });
  it('parses quoted CSV delimiters, doubled quotes and multiline values', () => {
    const result = prepareHealthLintInput('id,note\r\n1,"a,b\r\n""quote"""\r\n2,end\r\n');
    assert.deepEqual(result.root, [
      { id: '1', note: 'a,b\r\n"quote"' },
      { id: '2', note: 'end' },
    ]);
    assert.deepEqual(
      result.records.map((record) => record.line),
      [2, 4],
    );
  });
  it('supports explicit semicolon, tab and single-column CSV', () => {
    assert.deepEqual(prepareHealthLintInput('a;b\n1;2', { csvDelimiter: ';' }).root, [
      { a: '1', b: '2' },
    ]);
    assert.deepEqual(prepareHealthLintInput('a\tb\n1\t2', { csvDelimiter: '\t' }).root, [
      { a: '1', b: '2' },
    ]);
    assert.deepEqual(prepareHealthLintInput('a\n1', { encoding: 'csv' }).root, [{ a: '1' }]);
  });
  it('handles header-only CSV explicitly', () => {
    assert.deepEqual(prepareHealthLintInput('id,name', { encoding: 'csv' }).root, []);
  });
  it('rejects duplicate or blank CSV headers', () => {
    for (const text of ['a,a\n1,2', 'a, \n1,2', ''])
      rejects(text, 'INVALID_CSV', { encoding: 'csv' });
  });
  it('rejects malformed quotes and inconsistent row widths', () => {
    for (const text of ['a,b\n1', 'a,b\n1,"x', 'a,b\n1,"x"z', 'a,b\n1,x"'])
      rejects(text, 'INVALID_CSV', { encoding: 'csv' });
  });
  it('preserves special object keys without prototype pollution', () => {
    const result = prepareHealthLintInput('__proto__,constructor\nhello,world', {
      encoding: 'csv',
    });
    assert.equal(JSON.stringify(result.root), '[{"__proto__":"hello","constructor":"world"}]');
    assert.equal(Object.getPrototypeOf(result.records[0]?.value), Object.prototype);
  });
  it('does not infer healthcare semantics from CSV headers', () => {
    assert.equal(prepareHealthLintInput('resourceType,id\nPatient,p1').format, 'generic');
    rejects('id,name\n1,A', 'FORMAT_MISMATCH', { encoding: 'csv', format: 'fhir-r4' });
  });
  it('recognizes FHIR single resources and homogeneous arrays', () => {
    const patient = { resourceType: 'Patient', id: 'p' };
    assert.equal(prepareHealthLintInput(patient).format, 'fhir-r4');
    assert.equal(
      prepareHealthLintInput([patient, { resourceType: 'Observation' }]).format,
      'fhir-r4',
    );
  });
  it('keeps complete Bundle metadata and original entry paths', () => {
    const bundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [
        {
          fullUrl: 'urn:uuid:p',
          resource: { resourceType: 'Patient' },
          request: { method: 'POST' },
        },
      ],
    };
    const result = prepareHealthLintInput(bundle);
    assert.equal(result.shape, 'bundle');
    assert.deepEqual(result.root, bundle);
    assert.equal(result.records[0]?.path, '/entry/0/resource');
  });
  it('retains malformed Bundle entries for subsequent structure checks', () => {
    const result = prepareHealthLintInput({
      resourceType: 'Bundle',
      entry: [null, { request: { method: 'GET' } }, { resource: null }],
    });
    assert.deepEqual(
      result.records.map((record) => record.path),
      ['/entry/0', '/entry/1', '/entry/2/resource'],
    );
    assert.equal(result.records[2]?.value, null);
  });
  it('detects MedMock patients and clinical records by structural markers', () => {
    assert.equal(
      prepareHealthLintInput({ synthetic: true, givenName: 'A', birthDate: '2000-01-01' }).format,
      'medmock',
    );
    assert.equal(
      prepareHealthLintInput({ synthetic: true, patient: {}, ruleVersion: '1' }).format,
      'medmock',
    );
  });
  it('preserves MedMock clinical dataset locations', () => {
    const result = prepareHealthLintInput({ synthetic: true, records: [{ patient: {} }, null] });
    assert.equal(result.shape, 'clinical-dataset');
    assert.deepEqual(
      result.records.map((record) => record.path),
      ['/records/0', '/records/1'],
    );
  });
  it('flattens scenario collections in fixed order with source locations', () => {
    const result = prepareHealthLintInput({
      synthetic: true,
      observations: [{ id: 'O' }],
      patients: [{ id: 'P' }],
      encounters: [{ id: 'E' }],
    });
    assert.equal(result.shape, 'scenario');
    assert.deepEqual(
      result.records.map((record) => record.path),
      ['/patients/0', '/encounters/0', '/observations/0'],
    );
    assert.equal(result.records[2]?.collection, 'observations');
  });
  it('rejects mixed auto-detected formats and supports explicit override', () => {
    const values = [{ resourceType: 'Patient' }, { id: 'generic' }];
    rejects(values, 'AMBIGUOUS_FORMAT');
    assert.equal(prepareHealthLintInput(values, { format: 'generic' }).format, 'generic');
    assert.equal(prepareHealthLintInput(values, { format: 'fhir-r4' }).format, 'fhir-r4');
  });
  it('rejects invalid runtime options', () => {
    rejects({}, 'INVALID_OPTIONS', { encoding: 'json' });
    rejects({}, 'INVALID_OPTIONS', { maxDepth: 0 });
    rejects({}, 'INVALID_OPTIONS', { maxDepth: 257 });
  });
  it('rejects non-JSON values, sparse arrays and cycles', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    for (const value of [
      new Date(),
      { x: undefined },
      { x: NaN },
      { x: Infinity },
      { x: 1n },
      Array(2),
      cyclic,
    ])
      rejects(value, 'INVALID_VALUE');
  });
  it('does not execute getters and reports escaped paths', () => {
    let accessed = false;
    const value = {
      get 'a/b~c'() {
        accessed = true;
        return 'secret';
      },
    };
    assert.equal(rejects(value, 'INVALID_VALUE').path, '/a~1b~0c');
    assert.equal(accessed, false);
  });
  it('enforces bounded nesting and permits shared acyclic objects', () => {
    assert.equal(rejects({ a: { b: 1 } }, 'DEPTH_LIMIT', { maxDepth: 1 }).path, '/a/b');
    const shared = { id: 'a' };
    assert.deepEqual(prepareHealthLintInput([shared, shared]).root, [shared, shared]);
  });
  it('produces deterministic results without modifying source objects', () => {
    const source = Object.freeze({ resourceType: 'Patient', id: 'p' });
    assert.deepEqual(prepareHealthLintInput(source), prepareHealthLintInput(source));
  });
});
