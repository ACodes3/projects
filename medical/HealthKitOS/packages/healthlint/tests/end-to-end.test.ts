import { assert, describe, it } from 'vitest';
import {
  MedMock,
  exportClinicalPatientCSV,
  exportClinicalPatientJSON,
} from '../../medmock/src/index.js';
import { FhirFaker, exportFHIRJSON, exportFHIRNDJSON } from '../../fhir-faker/src/index.js';
import {
  createHealthLint,
  exportHealthLintJSON,
  exportHealthLintCSV,
  exportHealthLintMarkdown,
  exportHealthLintText,
  HealthLintInputError,
} from '../src/index.js';
import type { HealthLintReport, HealthLintRule } from '../src/index.js';

const referenceDate = '2026-12-09';
const engine = createHealthLint([], { referenceDate, calculateScore: true });

function verifyExports(report: HealthLintReport): void {
  const before = JSON.stringify(report);
  assert.deepEqual(JSON.parse(exportHealthLintJSON(report)), report);
  for (const exporter of [
    exportHealthLintJSON,
    exportHealthLintCSV,
    exportHealthLintMarkdown,
    exportHealthLintText,
  ]) {
    assert.equal(exporter(report), exporter(report));
  }
  assert.include(exportHealthLintText(report), `Score: ${report.score ?? 'N/A'}`);
  assert.include(exportHealthLintMarkdown(report), '# HealthLint report');
  assert.equal(JSON.stringify(report), before);
}

function verifyClean(report: HealthLintReport): void {
  assert.equal(report.valid, true);
  assert.equal(report.complete, true);
  assert.equal(report.score, 100);
  assert.deepEqual(report.issues, []);
  assert.equal(report.summary.rulesFailed, 0);
  assert.equal(report.summary.rulesExecuted + report.summary.rulesSkipped, 46);
  verifyExports(report);
}

describe('HealthLint public end-to-end acceptance', () => {
  for (const locale of ['en', 'sl'] as const) {
    it(`MedMock ${locale}: generation, JSON, typed CSV and reporting`, () => {
      const record = new MedMock({ seed: 42, locale, referenceDate }).clinicalPatient({
        profile: 'healthy',
      });
      const before = JSON.stringify(record);
      const report = engine.analyze(record);
      verifyClean(report);
      assert.deepEqual(engine.analyze(exportClinicalPatientJSON(record)), report);
      const csv = exportClinicalPatientCSV(record).patients;
      const typed = engine.analyze(csv, {
        medmockCsv: { schema: 'clinical', collection: 'patients' },
      });
      verifyClean(typed);
      assert.equal(typed.summary.records, 1);
      assert.equal(typed.medmockCsv?.collection, 'patients');
      assert.equal(JSON.stringify(record), before);
    });
    it(`FHIR ${locale}: generation, JSON, NDJSON and scoring`, () => {
      const { resources } = new FhirFaker({ seed: 42, locale, referenceDate }).clinicalPatient({
        profile: 'healthy',
      });
      const before = JSON.stringify(resources);
      const options = { rules: { 'reference.fhir-targets': { options: { closed: true } } } };
      const report = engine.analyze(resources, options);
      verifyClean(report);
      assert.deepEqual(engine.analyze(exportFHIRJSON(resources), options), report);
      assert.deepEqual(
        engine.analyze(exportFHIRNDJSON(resources), { ...options, encoding: 'ndjson' }),
        report,
      );
      assert.equal(JSON.stringify(resources), before);
    });
  }
  it('generic CSV: duplicate identity, severity override and reusable policy', () => {
    const policy = createHealthLint([], {
      calculateScore: true,
      rules: { 'identity.generic-keys': { options: { keyFields: ['id'] } } },
    });
    const csv = 'id,name\na,One\na,Two';
    const report = policy.analyze(csv, { encoding: 'csv' });
    assert.equal(report.valid, false);
    assert.equal(report.score, 85.71);
    assert.deepEqual(
      report.issues.map(({ ruleId, path, severity }) => [ruleId, path, severity]),
      [['identity.generic-keys', '/1/id', 'error']],
    );
    const warning = policy.analyze(csv, {
      encoding: 'csv',
      rules: { 'identity.generic-keys': { severity: 'warning' } },
    });
    assert.equal(warning.valid, true);
    assert.equal(warning.score, 92.86);
    verifyExports(report);
    verifyExports(warning);
    assert.deepEqual(policy.analyze(csv, { encoding: 'csv' }), report);
  });
  it('custom rule failure is exported as incomplete and cannot produce a score', () => {
    const broken: HealthLintRule = {
      id: 'acceptance.failure',
      description: 'Controlled failure',
      category: 'structure',
      severity: 'error',
      formats: ['generic'],
      evaluate() {
        throw new Error('Controlled failure');
      },
    };
    const report = createHealthLint([broken], { calculateScore: true }).analyze({ id: 'a' });
    assert.equal(report.complete, false);
    assert.equal(report.valid, false);
    assert.equal(report.score, null);
    assert.equal(report.summary.rulesFailed, 1);
    assert.equal(report.metrics.structure?.score, null);
    assert.include(exportHealthLintText(report), 'acceptance.failure: failed');
    verifyExports(report);
  });
  it('malformed input is rejected and the reusable engine remains usable', () => {
    assert.throws(() => engine.analyze('{', { encoding: 'json' }), HealthLintInputError);
    verifyClean(engine.analyze({ resourceType: 'Patient', id: 'p' }));
  });
});
