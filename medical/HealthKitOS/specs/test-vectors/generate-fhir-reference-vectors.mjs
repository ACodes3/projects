import { writeFileSync } from 'node:fs';
import { referenceCases } from './fhir-reference-cases.mjs';
import * as api from '../../packages/fhir-faker/dist/index.js';

if (process.argv.length !== 3 || process.argv[2] !== '--write') {
  throw new Error('Explicit --write required to regenerate fixed reference vectors.');
}
const cases = referenceCases(api).map(({ id, inputs, run }) => ({ id, inputs, expected: run() }));
const vectors = { version: '1.0.0', fhirVersion: '4.0.1', cases };
writeFileSync(
  new URL('./fhir-reference-vectors.json', import.meta.url),
  `${JSON.stringify(vectors, null, 2)}\n`,
  'utf8',
);
console.log(`Generated ${cases.length} fixed FHIR reference cases.`);
