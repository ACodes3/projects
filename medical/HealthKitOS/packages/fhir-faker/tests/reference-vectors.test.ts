import { assert, describe, it } from 'vitest';
import * as api from '../src/index.js';
import { referenceCases } from '../../../specs/test-vectors/fhir-reference-cases.mjs';
import specification from '../../../specs/test-vectors/fhir-reference-vectors.json';

const cases = referenceCases(api);

describe('FHIR portable reference vectors', () => {
  it('matches the complete versioned reference catalog', () => {
    assert.equal(specification.version, '1.0.0');
    assert.equal(specification.fhirVersion, api.FHIR_R4_VERSION);
    assert.deepEqual(
      cases.map(({ id, inputs }) => ({ id, inputs })),
      specification.cases.map(({ id, inputs }) => ({ id, inputs })),
    );
    assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
  });

  for (const reference of cases) {
    it(`matches ${reference.id}`, () => {
      const vector = specification.cases.find(({ id }) => id === reference.id);
      if (vector === undefined) throw new Error(`Missing reference vector: ${reference.id}`);
      assert.deepEqual(reference.run(), vector.expected);
    }, 60000);
  }
});
