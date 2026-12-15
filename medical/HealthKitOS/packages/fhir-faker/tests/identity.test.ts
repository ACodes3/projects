import { assert, describe, it } from 'vitest';
import {
  createBusinessIdentifier,
  createFhirFullUrl,
  createFhirIdentity,
  createFhirReference,
  createSyntheticMeta,
  deriveFhirId,
  FhirIdentityRegistry,
  isFhirLogicalId,
  isFhirResourceType,
} from '../src/index.js';
import specification from '../../../specs/test-vectors/fhir-identities.json';

describe('FHIR identity and references', () => {
  it('accepts supported logical ID boundaries and preserves case', () => {
    for (const id of ['A', 'PAT-A0DA341E1935', 'a.b-1', 'A'.repeat(64)]) {
      assert.equal(isFhirLogicalId(id), true);
      assert.equal(createFhirIdentity('Patient', id).id, id);
    }
  });

  it('rejects invalid IDs, including trailing line breaks', () => {
    for (const id of ['', 'A'.repeat(65), 'a_b', 'a/b', 'a\n', ' a', 'Ž', '.', '..', null, 123]) {
      assert.equal(isFhirLogicalId(id), false);
    }
    assert.throws(() => createFhirIdentity('Patient', 'a/b'), RangeError);
  });

  it('recognizes lowercase UUIDs and rejects uppercase UUID strings', () => {
    assert.equal(isFhirLogicalId('12345678-abcd-4123-8123-123456789abc'), true);
    assert.equal(isFhirLogicalId('12345678-ABCD-4123-8123-123456789ABC'), false);
  });

  it('recognizes the supported resource types only', () => {
    assert.equal(isFhirResourceType('Observation'), true);
    assert.equal(isFhirResourceType('Timeline'), false);
    assert.equal(isFhirResourceType('patient'), false);
  });

  it('derives deterministic, unambiguous logical IDs', () => {
    assert.equal(deriveFhirId('bp', 'VSET-123'), 'd.2.bp8.VSET-123');
    assert.notEqual(deriveFhirId('lab', 'a.b', 'c'), deriveFhirId('lab', 'a', 'b.c'));
    assert.notEqual(deriveFhirId('lab', 'a', 'b'), deriveFhirId('lab', 'b', 'a'));
  });

  it('matches shared identity reference vectors', () => {
    for (const vector of specification.derivedIds) {
      assert.equal(deriveFhirId(vector.namespace, ...vector.parts), vector.expected);
    }
    for (const vector of specification.logicalIds) {
      assert.equal(isFhirLogicalId(vector.input), vector.valid);
    }
    const identity = createFhirIdentity('Patient', specification.patient.id);
    assert.equal(createFhirReference(identity).reference, specification.patient.reference);
    assert.equal(createFhirFullUrl(identity), specification.patient.fullUrl);
  });

  it('rejects invalid derived IDs rather than truncating', () => {
    assert.throws(() => deriveFhirId('bp'), RangeError);
    assert.throws(() => deriveFhirId('bp', 'a_b'), RangeError);
    assert.throws(() => deriveFhirId('bp', 'x'.repeat(64)), RangeError);
  });

  it('preserves business identifiers independently of logical IDs', () => {
    assert.equal(createBusinessIdentifier('source/123').value, 'source/123');
    assert.throws(() => createBusinessIdentifier('  '), RangeError);
    assert.throws(() => createBusinessIdentifier('x\u0000'), RangeError);
  });

  it('creates independent synthetic tags without arbitrary resource fields', () => {
    const first = createSyntheticMeta();
    const second = createSyntheticMeta();
    assert.deepEqual(first, second);
    first.tag.length = 0;
    assert.equal(second.tag[0]?.code, 'synthetic');
  });

  it('creates coherent relative and absolute references', () => {
    const identity = createFhirIdentity('Patient', 'PAT-123');
    assert.deepEqual(createFhirReference(identity), {
      reference: 'Patient/PAT-123',
      type: 'Patient',
    });
    assert.equal(createFhirFullUrl(identity), 'https://healthkitos.invalid/fhir/Patient/PAT-123');
    assert.equal(createFhirReference(identity, 'absolute').reference, createFhirFullUrl(identity));
  });

  it('rejects duplicate type and ID pairs but allows equal IDs across resource types', () => {
    const registry = new FhirIdentityRegistry();
    registry.register('Patient', 'A', ['source-a']);
    registry.register('Encounter', 'A', ['source-b']);
    assert.throws(() => registry.register('Patient', 'A', ['source-c']), RangeError);
    assert.equal(registry.size, 2);
    assert.deepEqual(registry.targets('source-c'), []);
  });

  it('does not partially register invalid source keys', () => {
    const registry = new FhirIdentityRegistry();
    assert.throws(() => registry.register('Patient', 'A', ['x', 'x']), RangeError);
    assert.throws(() => registry.register('Patient', 'A', ['x', ' ']), RangeError);
    assert.equal(registry.size, 0);
    assert.deepEqual(registry.targets('x'), []);
  });

  it('supports many-to-one mappings', () => {
    const registry = new FhirIdentityRegistry();
    const identity = registry.register('Observation', 'BP-1', ['systolic', 'diastolic']);
    assert.deepEqual(registry.targets('systolic'), [identity]);
    assert.deepEqual(
      registry.referenceForSource('systolic'),
      registry.referenceForSource('diastolic'),
    );
  });

  it('supports one-to-many mappings and rejects ambiguous lookups', () => {
    const registry = new FhirIdentityRegistry();
    registry.register('DiagnosticReport', 'LAB-1', ['panel']);
    registry.register('Observation', 'OBS-1', ['panel', 'result-1']);
    registry.register('Observation', 'OBS-2', ['panel', 'result-2']);
    assert.equal(registry.targets('panel').length, 3);
    assert.throws(() => registry.referenceForSource('panel'), RangeError);
    assert.throws(() => registry.referenceForSource('panel', 'Observation'), RangeError);
    assert.equal(
      registry.referenceForSource('panel', 'DiagnosticReport').reference,
      'DiagnosticReport/LAB-1',
    );
    assert.equal(registry.referenceForSource('result-1').reference, 'Observation/OBS-1');
  });

  it('resolves registered identities without accepting foreign URLs or history references', () => {
    const registry = new FhirIdentityRegistry();
    const identity = registry.register('Patient', 'A');
    assert.equal(registry.resolve('Patient/A'), identity);
    assert.equal(registry.resolve(createFhirFullUrl(identity)), identity);
    assert.equal(registry.resolve('Patient/a'), undefined);
    assert.equal(registry.resolve('Patient/A/_history/1'), undefined);
    assert.equal(registry.resolve('https://elsewhere.invalid/Patient/A'), undefined);
    assert.throws(() => registry.reference('Patient', 'B'), RangeError);
    assert.throws(() => registry.referenceForSource('missing'), RangeError);
  });

  it('protects registry state from returned collection mutation', () => {
    const registry = new FhirIdentityRegistry();
    const identity = registry.register('Patient', 'A', ['source']);
    assert.equal(Object.isFrozen(identity), true);
    assert.equal(registry.entries() === registry.entries(), false);
    assert.equal(registry.targets('source') === registry.targets('source'), false);
    assert.equal(registry.size, 1);
  });
});
