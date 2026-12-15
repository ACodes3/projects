import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import { createFhirFullUrl, deriveFhirId, FhirIdentityRegistry } from '../src/index.js';

describe('Clinical identity integration', () => {
  it('preserves real MedMock relationships across 20 deterministic patients', () => {
    let bloodPressureCount = 0;
    let laboratoryCount = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const record = new MedMock({
        seed,
        locale: 'sl',
        referenceDate: '2026-12-09',
      }).clinicalPatient();
      assert.equal(validateClinicalPatient(record).valid, true);
      const before = JSON.stringify(record);
      const registry = new FhirIdentityRegistry();
      registry.register('Patient', record.patient.id, [record.patient.id]);
      for (const encounter of record.encounters) {
        registry.register('Encounter', encounter.id, [encounter.id]);
      }
      for (const observation of record.observations) {
        if (observation.code === 'HK-OBS-002') {
          const pair = record.observations.find(
            (candidate) =>
              candidate.measurementSetId === observation.measurementSetId &&
              candidate.code === 'HK-OBS-003',
          );
          if (pair === undefined) {
            throw new Error('Missing source diastolic measurement.');
          }
          registry.register('Observation', deriveFhirId('bp', observation.measurementSetId), [
            observation.id,
            pair.id,
          ]);
          assert.deepEqual(
            registry.referenceForSource(observation.id),
            registry.referenceForSource(pair.id),
          );
          bloodPressureCount += 1;
        } else if (observation.code !== 'HK-OBS-003') {
          registry.register('Observation', observation.id, [observation.id]);
        }
      }
      for (const panel of record.laboratoryPanels) {
        registry.register('DiagnosticReport', panel.id, [panel.id]);
        for (const result of panel.results) {
          const id = deriveFhirId('lab', panel.id, result.code);
          registry.register('Observation', id, [panel.id, id]);
          assert.equal(registry.referenceForSource(id).reference, `Observation/${id}`);
          laboratoryCount += 1;
        }
        assert.equal(registry.targets(panel.id).length, panel.results.length + 1);
      }
      for (const identity of registry.entries()) {
        assert.equal(registry.resolve(createFhirFullUrl(identity)), identity);
      }
      for (const note of record.clinicalNotes) {
        for (const id of note.observationIds) {
          assert.equal(registry.referenceForSource(id, 'Observation').type, 'Observation');
        }
        for (const id of note.laboratoryPanelIds) {
          assert.equal(
            registry.referenceForSource(id, 'DiagnosticReport').type,
            'DiagnosticReport',
          );
        }
      }
      assert.equal(JSON.stringify(record), before);
    }
    assert.ok(bloodPressureCount > 0);
    assert.ok(laboratoryCount > 0);
  });
});
