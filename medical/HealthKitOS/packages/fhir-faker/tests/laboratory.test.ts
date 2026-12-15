import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalLabPanel, LabResult } from '@healthkitos/medmock';
import {
  deriveFhirId,
  FHIR_CODE_SYSTEMS,
  FHIR_DIAGNOSTIC_SERVICE_SYSTEM,
  FHIR_FASTING_STATUS_SYSTEM,
  FHIR_OBSERVATION_INTERPRETATION_SYSTEM,
  FHIR_SYNTHETIC_BASE,
  HEALTHKITOS_CODE_SYSTEMS,
  mapClinicalLaboratories,
  mapLaboratoryPanel,
  toFhirQuantity,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;

function fixture() {
  const record = new MedMock(options).clinicalPatient();
  const panel = record.laboratoryPanels[0];
  assert.ok(panel);
  return { record, panel };
}

function changeFirstResult(
  panel: ClinicalLabPanel,
  change: (result: LabResult) => LabResult,
): ClinicalLabPanel {
  return {
    ...panel,
    results: panel.results.map((entry, index) => (index === 0 ? change(entry) : entry)),
  };
}

describe('FHIR laboratory mapping', () => {
  it('creates a report, one derived specimen and an atomic observation for each analyte', () => {
    const { record, panel } = fixture();
    const { report, specimen, observations, registry } = mapLaboratoryPanel(panel, record.patient);
    assert.equal(report.id, panel.id);
    assert.deepEqual(report.code.coding, [
      { system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-lab-panel'], code: panel.code },
    ]);
    assert.deepEqual(report.category[0]?.coding, [
      { system: FHIR_DIAGNOSTIC_SERVICE_SYSTEM, code: 'LAB' },
    ]);
    assert.equal(report.identifier[0]?.value, panel.id);
    assert.equal(specimen.id, deriveFhirId('specimen', panel.id));
    assert.equal(specimen.type.coding[0]?.code, panel.specimen);
    assert.equal(specimen.identifier[0]?.value, specimen.id);
    assert.equal(observations.length, panel.results.length);
    assert.equal(registry.size, observations.length + 2);
    assert.equal(report.subject.reference, `Patient/${record.patient.id}`);
    assert.equal(report.encounter.reference, `Encounter/${panel.encounterId}`);
    assert.equal(specimen.subject.reference, report.subject.reference);
    assert.deepEqual(report.specimen, [{ reference: `Specimen/${specimen.id}`, type: 'Specimen' }]);
    assert.deepEqual(
      report.result.map((entry) => entry.reference),
      observations.map((entry) => `Observation/${entry.id}`),
    );
    for (const resource of [report, specimen, ...observations]) {
      assert.equal(resource.meta?.tag[0]?.code, 'synthetic');
    }
  });

  it('preserves collection and report timestamps without inventing independent clinical events', () => {
    const { record, panel } = fixture();
    const { report, specimen, observations } = mapLaboratoryPanel(panel, record.patient);
    assert.equal(report.effectiveDateTime, panel.collectedAt);
    assert.equal(report.issued, panel.reportedAt);
    assert.equal(report.status, panel.status);
    assert.equal(specimen.collection.collectedDateTime, panel.collectedAt);
    assert.equal(Object.hasOwn(specimen, 'receivedTime'), false);
    assert.equal(Object.hasOwn(specimen, 'status'), false);
    assert.equal(Object.hasOwn(specimen.collection, 'collector'), false);
    assert.equal(Object.hasOwn(specimen.collection, 'method'), false);
    assert.equal(Object.hasOwn(report, 'performer'), false);
    assert.equal(Object.hasOwn(report, 'conclusion'), false);
    for (const observation of observations) {
      assert.equal(observation.effectiveDateTime, panel.collectedAt);
      assert.equal(observation.issued, panel.reportedAt);
      assert.equal(observation.status, 'final');
      assert.equal(Object.hasOwn(observation, 'method'), false);
    }
  });

  it('retains actual quantities, units, reference bounds and local analyte terminology', () => {
    const { record } = fixture();
    const interpretations = new Set<string>();
    for (const panel of record.laboratoryPanels) {
      const { observations, specimen } = mapLaboratoryPanel(panel, record.patient);
      for (const [index, result] of panel.results.entries()) {
        const observation = observations[index];
        assert.ok(observation);
        assert.equal(observation.id, deriveFhirId('lab', panel.id, result.code));
        assert.equal(observation.identifier[0]?.value, observation.id);
        assert.deepEqual(observation.code.coding, [
          {
            system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-lab-analyte'],
            code: result.code,
            display: result.display,
          },
        ]);
        assert.equal(observation.code.text, result.display);
        assert.equal(observation.category[0]?.coding[0]?.code, 'laboratory');
        assert.deepEqual(observation.valueQuantity, toFhirQuantity(result.value, result.unit));
        assert.equal(observation.valueQuantity.system, FHIR_CODE_SYSTEMS.ucum);
        assert.deepEqual(observation.referenceRange, [
          {
            low: toFhirQuantity(result.reference.low, result.unit),
            high: toFhirQuantity(result.reference.high, result.unit),
            text: result.reference.population,
          },
        ]);
        const code =
          result.interpretation === 'low' ? 'L' : result.interpretation === 'high' ? 'H' : 'N';
        assert.deepEqual(observation.interpretation, [
          { coding: [{ system: FHIR_OBSERVATION_INTERPRETATION_SYSTEM, code }] },
        ]);
        assert.equal(observation.specimen.reference, `Specimen/${specimen.id}`);
        interpretations.add(code);
      }
    }
    assert.deepEqual([...interpretations].sort(), ['H', 'L', 'N']);
  });

  it('represents fasting and nonfasting in the R4 specimen collection choice field', () => {
    const { record } = fixture();
    const codes = new Set<string>();
    for (const panel of record.laboratoryPanels) {
      const { specimen } = mapLaboratoryPanel(panel, record.patient);
      const code = panel.fasting ? 'F' : 'NF';
      assert.deepEqual(specimen.collection.fastingStatusCodeableConcept.coding, [
        { system: FHIR_FASTING_STATUS_SYSTEM, code },
      ]);
      assert.equal(Object.hasOwn(specimen.collection, 'fastingStatusBoolean'), false);
      assert.equal(Object.hasOwn(specimen.collection, 'fastingStatusDuration'), false);
      codes.add(code);
    }
    assert.deepEqual([...codes].sort(), ['F', 'NF']);
  });

  it('uses inclusive synthetic reference bounds without resampling or recalculating the value', () => {
    const { record, panel } = fixture();
    const original = panel.results[0];
    assert.ok(original);
    for (const value of [original.reference.low, original.reference.high]) {
      const candidate = changeFirstResult(panel, (entry) => ({
        ...entry,
        value,
        interpretation: 'within-range',
      }));
      const result = mapLaboratoryPanel(candidate, record.patient).observations[0];
      assert.ok(result);
      assert.equal(result.valueQuantity.value, value);
      assert.equal(result.interpretation[0]?.coding[0]?.code, 'N');
    }
  });

  it('preserves one-to-many identities, typed report and specimen aliases and absolute references', () => {
    const { record, panel } = fixture();
    const { report, specimen, observations, registry } = mapLaboratoryPanel(
      panel,
      record.patient,
      'absolute',
    );
    const prefix = FHIR_SYNTHETIC_BASE;
    assert.equal(registry.targets(panel.id).length, observations.length + 2);
    assert.equal(
      registry.referenceForSource(panel.id, 'DiagnosticReport', 'absolute').reference,
      `${prefix}/DiagnosticReport/${report.id}`,
    );
    assert.equal(
      registry.referenceForSource(panel.id, 'Specimen').reference,
      `Specimen/${specimen.id}`,
    );
    assert.equal(
      registry.referenceForSource(specimen.id, 'Specimen', 'absolute').reference,
      `${prefix}/Specimen/${specimen.id}`,
    );
    assert.throws(() => registry.referenceForSource(panel.id), RangeError);
    assert.throws(() => registry.referenceForSource(panel.id, 'Observation'), RangeError);
    for (const observation of observations) {
      const reference = registry.referenceForSource(observation.id, 'Observation', 'absolute');
      assert.equal(reference.reference, `${prefix}/Observation/${observation.id}`);
      assert.equal(registry.resolve(reference.reference)?.id, observation.id);
      assert.equal(observation.specimen.reference, `${prefix}/Specimen/${specimen.id}`);
      assert.equal(observation.encounter.reference, `${prefix}/Encounter/${panel.encounterId}`);
      assert.equal(observation.subject.reference, `${prefix}/Patient/${record.patient.id}`);
    }
    assert.deepEqual(mapLaboratoryPanel(panel, record.patient, 'absolute').report, report);
  });

  it('preserves actual pediatric reference intervals from a modeled pediatric episode', () => {
    const record = new MedMock(options).clinicalPatient({
      profile: 'acute-care',
      minAge: 12,
      maxAge: 12,
      conditionCodes: ['HK-CCON-001'],
    });
    assert.equal(validateClinicalPatient(record).valid, true);
    assert.ok(record.laboratoryPanels.length > 0);
    const { resources } = mapClinicalLaboratories(record);
    const observations = resources.filter((entry) => entry.resourceType === 'Observation');
    assert.ok(observations.length > 0);
    for (const observation of observations) {
      assert.equal(observation.referenceRange[0]?.text, 'synthetic-pediatric');
    }
  });

  it('supports empty laboratory subsets and leaves the original source unchanged', () => {
    const { record } = fixture();
    const before = JSON.stringify(record);
    const first = mapClinicalLaboratories(record);
    assert.deepEqual(mapClinicalLaboratories(record).resources, first.resources);
    assert.equal(JSON.stringify(record), before);
    const empty = mapClinicalLaboratories({ ...record, laboratoryPanels: [] });
    assert.equal(empty.resources.length, 0);
    assert.equal(empty.registry.size, 0);
  });

  it('rejects invalid patient ownership, resource identifiers and collection/report chronology', () => {
    const { record, panel } = fixture();
    const map = (source: ClinicalLabPanel) => mapLaboratoryPanel(source, record.patient);
    assert.throws(() => map({ ...panel, patientId: 'PAT-000000000001' }), RangeError);
    assert.throws(() => map({ ...panel, id: 'bad/panel' }), RangeError);
    assert.throws(() => map({ ...panel, encounterId: 'bad-encounter' }), RangeError);
    assert.throws(() => map({ ...panel, reportedAt: '2026-12-10T10:00:00.000Z' }), RangeError);
    assert.throws(() => map({ ...panel, collectedAt: '1900-01-01T08:30:00.000Z' }), RangeError);
    assert.throws(
      () => map({ ...panel, collectedAt: panel.reportedAt, reportedAt: panel.collectedAt }),
      RangeError,
    );
    assert.throws(() => map({ ...panel, collectedAt: '2026-02-30T08:30:00.000Z' }), RangeError);
    assert.throws(() => map({ ...panel, collectedAt: panel.collectedAt.slice(0, 10) }), RangeError);
  });

  it('rejects incomplete panels, duplicate analytes, incorrect panel composition and specimen types', () => {
    const { record, panel } = fixture();
    const first = panel.results[0];
    const second = panel.results[1];
    assert.ok(first && second);
    const map = (source: ClinicalLabPanel) => mapLaboratoryPanel(source, record.patient);
    assert.throws(() => map({ ...panel, results: [] }), RangeError);
    assert.throws(
      () => map({ ...panel, results: [...panel.results.slice(1), second] }),
      RangeError,
    );
    assert.throws(() => map({ ...panel, results: [...panel.results, first] }), RangeError);
    assert.throws(() => map({ ...panel, code: 'thyroid' }), RangeError);
    assert.throws(() => map({ ...panel, specimen: 'serum' }), RangeError);
  });

  it('rejects malformed quantities, units, bounds, population, labels and interpretations', () => {
    const { record, panel } = fixture();
    const map = (change: (entry: LabResult) => LabResult) =>
      mapLaboratoryPanel(changeFirstResult(panel, change), record.patient);
    assert.throws(() => map((entry) => ({ ...entry, value: NaN })), RangeError);
    assert.throws(() => map((entry) => ({ ...entry, unit: 'kg' })), RangeError);
    assert.throws(() => map((entry) => ({ ...entry, display: 'Incorrect label' })), RangeError);
    assert.throws(
      () => map((entry) => ({ ...entry, reference: { ...entry.reference, unit: 'kg' } })),
      RangeError,
    );
    assert.throws(
      () => map((entry) => ({ ...entry, reference: { ...entry.reference, high: Infinity } })),
      RangeError,
    );
    assert.throws(
      () =>
        map((entry) => ({
          ...entry,
          reference: { ...entry.reference, high: entry.reference.low },
        })),
      RangeError,
    );
    assert.throws(
      () =>
        map((entry) => ({
          ...entry,
          reference: { ...entry.reference, population: 'synthetic-pediatric' },
        })),
      RangeError,
    );
    assert.throws(
      () =>
        map((entry) => ({
          ...entry,
          value: entry.reference.high + 1,
          interpretation: 'within-range',
        })),
      RangeError,
    );
  });

  it('rejects duplicate panels and missing or foreign encounter and condition references', () => {
    const { record, panel } = fixture();
    assert.throws(
      () => mapClinicalLaboratories({ ...record, laboratoryPanels: [panel, panel] }),
      RangeError,
    );
    assert.throws(() => mapClinicalLaboratories({ ...record, encounters: [] }), RangeError);
    assert.throws(
      () =>
        mapClinicalLaboratories({
          ...record,
          encounters: record.encounters.map((entry) => ({
            ...entry,
            patientId: 'PAT-000000000001',
          })),
        }),
      RangeError,
    );
    assert.throws(() => mapClinicalLaboratories({ ...record, conditions: [] }), RangeError);
    assert.throws(
      () =>
        mapClinicalLaboratories({
          ...record,
          conditions: record.conditions.map((entry) => ({
            ...entry,
            patientId: 'PAT-000000000001',
          })),
        }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalLaboratories({
          ...record,
          laboratoryPanels: [{ ...panel, conditionIds: ['CON-000000000001'] }],
        }),
      RangeError,
    );
  });
});
