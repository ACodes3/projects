import { describe, expect, it } from 'vitest';
import { RandomGenerator } from '../src/index.js';

import specification from '../../../specs/test-vectors/mulberry32.json';

describe('Mulberry32 specification compatibility', () => {
  for (const vector of specification.vectors) {
    it(`matches the reference vector for seed ${vector.seed}`, () => {
      const random = new RandomGenerator(vector.seed);

      const actual = vector.expected.map(() => random.nextUint32());

      expect(actual).toEqual(vector.expected);
    });

    it(`reproduces the sequence after reset for seed ${vector.seed}`, () => {
      const random = new RandomGenerator(vector.seed);

      vector.expected.forEach(() => random.nextUint32());

      random.reset();

      const actual = vector.expected.map(() => random.nextUint32());

      expect(actual).toEqual(vector.expected);
    });
  }
});
