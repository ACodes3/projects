import { assert, describe, it } from 'vitest';
import { createHealthLint, HealthLintInputError, prepareHealthLintInput } from '../src/index.js';

const lint = createHealthLint();
const synthetic = true;
const patientId = 'PAT-A0DA341E1935';
const address = {
  synthetic,
  line: ['190 Demo Avenue'],
  city: 'Sample Town',
  postalCode: 'TEST-0000',
  country: 'United Kingdom',
  countryCode: 'GB',
};
const contact = {
  synthetic,
  email: { synthetic, system: 'email', value: 'user@healthkitos.invalid', use: 'home' },
  phone: { synthetic, system: 'phone', value: 'TEST-PHONE-123', use: 'mobile' },
};
const observation = {
  synthetic,
  patientId,
  id: 'OBS-E68E949B4DDE',
  code: 'HK-OBS-007',
  codeSystem: 'healthkitos-observation',
  display: 'Body weight',
  category: 'vital-signs',
  status: 'final',
  value: 79.5,
  unit: 'kg',
  effectiveDate: '2026-08-22',
};
const fixtures = {
  patient: { synthetic, givenName: 'Test', birthDate: '2000-01-01' },
  address,
  contact,
  encounter: {
    synthetic,
    patientId,
    id: 'ENC-961629E5F960',
    type: 'emergency',
    status: 'finished',
    startDate: '2026-05-21',
  },
  condition: {
    synthetic,
    patientId,
    id: 'CON-10B09CAC15A7',
    code: 'HK-CON-010',
    codeSystem: 'healthkitos-condition',
    clinicalStatus: 'active',
  },
  allergy: {
    synthetic,
    patientId,
    id: 'ALG-1B4C75FBA8CE',
    code: 'HK-ALG-001',
    codeSystem: 'healthkitos-allergy',
    criticality: 'low',
  },
  medication: {
    synthetic,
    patientId,
    id: 'MED-3D53B0434160',
    code: 'HK-MED-007',
    codeSystem: 'healthkitos-medication',
    authoredDate: '2026-02-18',
  },
  observation,
};

describe('MedMock standalone format integration', () => {
  for (const [name, fixture] of Object.entries(fixtures)) {
    it(`recognizes ${name} as object and JSON`, () => {
      const result = prepareHealthLintInput(fixture);
      assert.equal(result.format, 'medmock');
      assert.equal(result.shape, 'record');
      assert.deepEqual(result.records, [{ value: fixture, path: '' }]);
      assert.equal(prepareHealthLintInput(JSON.stringify(fixture)).format, 'medmock');
      assert.equal(prepareHealthLintInput(fixture, { format: 'generic' }).format, 'generic');
    });
    it(`does not recognize ${name} without the synthetic marker`, () => {
      assert.equal(prepareHealthLintInput({ ...fixture, synthetic: false }).format, 'generic');
    });
  }
  it('recognizes a heterogeneous MedMock entity array and NDJSON', () => {
    const values = Object.values(fixtures);
    assert.equal(prepareHealthLintInput(values).format, 'medmock');
    const input = prepareHealthLintInput(values.map((value) => JSON.stringify(value)).join('\n'));
    assert.equal(input.format, 'medmock');
    assert.equal(input.records[7]?.path, '/7');
    assert.equal(input.records[7]?.line, 8);
  });
  it('preserves FHIR marker precedence and mixed-format rejection', () => {
    assert.equal(
      prepareHealthLintInput({ ...observation, resourceType: 'Observation' }).format,
      'fhir-r4',
    );
    assert.throws(
      () => prepareHealthLintInput([observation, { id: 'generic' }]),
      HealthLintInputError,
    );
  });
  for (const fixture of [
    { synthetic, patientId, id: 'OBS-123', effectiveDate: '2024-01-01', value: 1 },
    { synthetic, patientId, code: '123', codeSystem: 'external' },
    { synthetic, patientId, startDate: '2024-01-01', status: 'finished' },
    { synthetic, email: 'a@example.invalid', phone: '123' },
    { synthetic, city: 'Sample Town', countryCode: 'GB' },
    { synthetic, id: 'OBS-E68E949B4DDE', value: 1 },
  ]) {
    it(`preserves generic classification for ${JSON.stringify(fixture)}`, () => {
      assert.equal(prepareHealthLintInput(fixture).format, 'generic');
    });
  }
  it('detects an invalid standalone observation unit without explicit format', () => {
    const source = { ...observation, unit: 'invalid-unit' };
    const before = JSON.stringify(source);
    const report = lint.analyze(source);
    assert.equal(report.format, 'medmock');
    assert.equal(report.valid, false);
    assert.ok(
      report.issues.some(
        (issue) => issue.ruleId === 'terminology.medmock-measurements' && issue.path === '/unit',
      ),
    );
    assert.deepEqual(report, lint.analyze(source, { format: 'medmock' }));
    assert.equal(JSON.stringify(source), before);
  });
  it('retains the observation marker when a code or unit is damaged', () => {
    for (const source of [
      { ...observation, code: 'invalid' },
      { ...observation, codeSystem: 'invalid' },
      { ...observation, unit: null },
    ]) {
      assert.equal(lint.analyze(source).format, 'medmock');
      assert.equal(lint.analyze(source).valid, false);
    }
  });
  it('checks standalone address and contact with the existing rules', () => {
    assert.equal(lint.analyze(address).valid, true);
    assert.equal(lint.analyze(contact).valid, true);
    const badAddress = lint.analyze({ ...address, line: [false], country: '' });
    assert.ok(
      badAddress.issues.some(
        (issue) => issue.ruleId === 'structure.medmock-fields' && issue.path === '/line/0',
      ),
    );
    assert.ok(
      badAddress.issues.some(
        (issue) => issue.ruleId === 'completeness.medmock-records' && issue.path === '/country',
      ),
    );
    const badContact = lint.analyze({ ...contact, phone: null });
    assert.ok(
      badContact.issues.some(
        (issue) => issue.ruleId === 'structure.medmock-fields' && issue.path === '/phone',
      ),
    );
    assert.ok(
      badContact.issues.some(
        (issue) => issue.ruleId === 'completeness.medmock-records' && issue.path === '/phone',
      ),
    );
  });
  it('preserves string-only CSV and rejects explicit MedMock CSV', () => {
    const csv =
      'synthetic,id,patientId,codeSystem,code\ntrue,OBS-E68E949B4DDE,P,healthkitos-observation,HK-OBS-007';
    assert.equal(prepareHealthLintInput(csv, { encoding: 'csv' }).format, 'generic');
    assert.throws(
      () => prepareHealthLintInput(csv, { encoding: 'csv', format: 'medmock' }),
      HealthLintInputError,
    );
  });
});
