import { assert, describe, it } from 'vitest';
// Workspace integration test only. HealthLint production code has no MedMock dependency.
import {
  MedMock,
  exportCSV,
  exportClinicalPatientCSV,
  validateClinicalPatient,
  validateDataset,
} from '../../medmock/src/index.js';
import type {
  ClinicalPatientRecord,
  ClinicalCSVExport,
  ScenarioDataset,
  CSVExport,
} from '../../medmock/src/index.js';
import { createHealthLint, prepareHealthLintInput } from '../src/index.js';
import type { HealthLintMedMockCsvOptions } from '../src/index.js';

const lint = createHealthLint();
const locales = ['en', 'sl'] as const;
const profiles = ['general', 'healthy', 'chronic-care', 'acute-care'] as const;
const delimiters = [',', ';', '\t'] as const;
function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}
function expectedClinical(
  record: ClinicalPatientRecord,
): Record<keyof ClinicalCSVExport, readonly unknown[]> {
  const { patient, physicalProfile, familyHistory, socialHistory, timeline } = record;
  return {
    patients: [
      {
        ...patient,
        recordMetadata: {
          ruleVersion: record.ruleVersion,
          profile: record.profile,
          synthetic: record.synthetic,
        },
      },
    ],
    physicalProfiles: [
      {
        id: physicalProfile.id,
        patientId: physicalProfile.patientId,
        baseline: physicalProfile.baseline,
        synthetic: physicalProfile.synthetic,
      },
    ],
    physicalSnapshots: physicalProfile.snapshots.map((item) => ({
      ...item,
      physicalProfileId: physicalProfile.id,
      patientId: patient.id,
    })),
    encounters: record.encounters,
    conditions: record.conditions,
    allergies: record.allergies,
    medications: record.medications,
    observations: record.observations,
    laboratoryPanels: record.laboratoryPanels.map((panel) => ({
      id: panel.id,
      patientId: panel.patientId,
      encounterId: panel.encounterId,
      conditionIds: panel.conditionIds,
      code: panel.code,
      collectedAt: panel.collectedAt,
      reportedAt: panel.reportedAt,
      specimen: panel.specimen,
      fasting: panel.fasting,
      status: panel.status,
      synthetic: panel.synthetic,
    })),
    laboratoryResults: record.laboratoryPanels.flatMap((panel) =>
      panel.results.map((item) => ({
        ...item,
        panelId: panel.id,
        patientId: panel.patientId,
        encounterId: panel.encounterId,
      })),
    ),
    procedures: record.procedures,
    immunizations: record.immunizations,
    familyHistory: [
      {
        id: familyHistory.id,
        patientId: familyHistory.patientId,
        recordedDate: familyHistory.recordedDate,
        synthetic: familyHistory.synthetic,
      },
    ],
    familyHistoryEntries: familyHistory.entries.map((item, index) => ({
      ...item,
      familyHistoryId: familyHistory.id,
      patientId: patient.id,
      entryNumber: index + 1,
    })),
    socialHistory: [socialHistory],
    clinicalNotes: record.clinicalNotes,
    timelines: [
      {
        id: timeline.id,
        patientId: timeline.patientId,
        startDate: timeline.startDate,
        endDate: timeline.endDate,
        synthetic: timeline.synthetic,
      },
    ],
    timelineEvents: timeline.events.map((item, index) => ({
      ...item,
      timelineId: timeline.id,
      patientId: patient.id,
      sequence: index + 1,
    })),
  };
}
function verify<T extends keyof ClinicalCSVExport>(
  tables: Record<T, string>,
  expected: Record<T, readonly unknown[]>,
  schema: HealthLintMedMockCsvOptions['schema'],
  delimiter: (typeof delimiters)[number],
  spreadsheetSafe: boolean,
): void {
  for (const collection of Object.keys(tables) as T[]) {
    const source = tables[collection];
    const options = {
      encoding: 'csv' as const,
      csvDelimiter: delimiter,
      medmockCsv: { schema, collection, spreadsheetSafe },
    };
    const parsed = prepareHealthLintInput(source, options);
    assert.deepEqual(
      parsed.root,
      plain(expected[collection]),
      `${schema}/${collection} typed projection`,
    );
    assert.equal(parsed.format, 'medmock');
    assert.equal(parsed.records.length, expected[collection].length);
    assert.ok(
      parsed.records.every(
        (row) => row.collection === collection && row.line !== undefined && row.line >= 2,
      ),
    );
    const report = lint.analyze(source, options);
    assert.equal(report.complete, true, `${schema}/${collection} execution`);
    assert.equal(report.valid, true, JSON.stringify(report.issues));
    assert.equal(report.ruleResults.length, 46);
    assert.deepEqual(lint.analyze(source, options), report);
    const generic = prepareHealthLintInput(source, { encoding: 'csv', csvDelimiter: delimiter });
    assert.equal(generic.format, 'generic');
    assert.ok(
      generic.records.every((row) =>
        Object.values(row.value as Record<string, unknown>).every(
          (value) => typeof value === 'string',
        ),
      ),
    );
  }
}
function scenarioFixture(locale: (typeof locales)[number]): ScenarioDataset {
  return new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' }).scenario({
    patientCount: 4,
    encountersPerPatient: 2,
    conditionsPerPatient: 2,
    allergiesPerPatient: 1,
    medicationsPerPatient: 2,
    observationsPerEncounter: 3,
    includeAddress: true,
    includeContact: true,
  });
}

describe('MedMock export integration', () => {
  for (const locale of locales) {
    for (const profile of profiles) {
      it(`maps all eighteen clinical tables for ${locale}/${profile} across three delimiters`, () => {
        const record = new MedMock({
          seed: 42,
          locale,
          referenceDate: '2026-12-09',
        }).clinicalPatient({ profile });
        assert.equal(validateClinicalPatient(record).valid, true);
        const before = JSON.stringify(record);
        for (const delimiter of delimiters)
          verify(
            exportClinicalPatientCSV(record, { delimiter }),
            expectedClinical(record),
            'clinical',
            delimiter,
            true,
          );
        assert.equal(JSON.stringify(record), before);
      });
    }
    it(`maps all six scenario tables for ${locale} across three delimiters`, () => {
      const scenario = scenarioFixture(locale);
      assert.equal(validateDataset(scenario).valid, true);
      const before = JSON.stringify(scenario);
      const expected: Record<keyof CSVExport, readonly unknown[]> = scenario;
      for (const delimiter of delimiters)
        verify(exportCSV(scenario, { delimiter }), expected, 'scenario', delimiter, true);
      assert.equal(JSON.stringify(scenario), before);
    });
    it(`maps exports without spreadsheet escaping for ${locale}`, () => {
      const record = new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' }).clinicalPatient(
        { profile: 'general' },
      );
      verify(
        exportClinicalPatientCSV(record, { spreadsheetSafe: false }),
        expectedClinical(record),
        'clinical',
        ',',
        false,
      );
    });
    for (const delimiter of delimiters) {
      it(`detects the original scenario CSV unit defect for ${locale}/${JSON.stringify(delimiter)}`, () => {
        const scenario = scenarioFixture(locale);
        const observation = scenario.observations[0];
        assert.ok(observation);
        if (!observation) throw new Error('Expected generated observation.');
        observation.unit = 'invalid-unit';
        assert.equal(validateDataset(scenario).valid, false);
        const source = exportCSV(scenario, { delimiter }).observations;
        const generic = lint.analyze(source, { encoding: 'csv', csvDelimiter: delimiter });
        assert.equal(generic.valid, true);
        const typed = lint.analyze(source, {
          csvDelimiter: delimiter,
          medmockCsv: { schema: 'scenario', collection: 'observations', spreadsheetSafe: true },
        });
        assert.equal(typed.valid, false);
        const issue = typed.issues.find(
          (item) => item.ruleId === 'terminology.medmock-measurements' && item.path === '/0/unit',
        );
        assert.ok(issue);
        assert.deepEqual(issue?.csvLocation, { line: 2, column: 'unit' });
      });
    }
  }
});
