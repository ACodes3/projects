import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import {
  mapClinicalObservations,
  getVitalMapping,
  deriveFhirId,
  FhirIdentityRegistry,
} from '../src/index.js';

describe('Clinical Observation integration', () => {
  it('preserves every vital measurement and physical snapshot across locales and profiles', () => {
    let measurements = 0;
    let pressurePairs = 0;
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          const record = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(record).valid, true);
          const before = JSON.stringify(record);
          const mapped = mapClinicalObservations(record);
          assert.deepEqual(mapped.resources, mapClinicalObservations(record).resources);
          for (const mode of ['relative', 'absolute'] as const) {
            const { resources, registry } =
              mode === 'relative' ? mapped : mapClinicalObservations(record, mode);
            const all = new FhirIdentityRegistry();
            all.register('Patient', record.patient.id);
            for (const encounter of record.encounters) all.register('Encounter', encounter.id);
            for (const resource of resources) all.register('Observation', resource.id);
            const byId = new Map(resources.map((resource) => [resource.id, resource]));
            for (const source of record.observations) {
              const ref = registry.referenceForSource(source.id, 'Observation', mode);
              const identity = all.resolve(ref.reference);
              assert.ok(identity);
              const result = byId.get(identity.id);
              const mapping = getVitalMapping(source.code);
              assert.ok(result && mapping);
              assert.equal(result.effectiveDateTime, source.measuredAt);
              assert.equal(all.resolve(result.subject.reference)?.id, record.patient.id);
              assert.equal(all.resolve(result.encounter?.reference ?? '')?.id, source.encounterId);
              const quantity = mapping.bloodPressureComponent
                ? result.component?.find(
                    (entry) => entry.code.coding[0]?.code === mapping.loincCode,
                  )?.valueQuantity
                : result.valueQuantity;
              assert.equal(quantity?.value, source.value);
              assert.equal(quantity?.unit, source.unit);
              assert.equal(quantity?.code, mapping.ucumCode);
              if (mapping.bloodPressureComponent)
                assert.equal(result.id, deriveFhirId('bp', source.measurementSetId));
              else assert.equal(result.id, source.id);
              if (source.code === 'HK-CVIT-001') {
                const related = result.derivedFrom?.map((link) => all.resolve(link.reference)?.id);
                assert.deepEqual(
                  related,
                  ['HK-OBS-008', 'HK-OBS-007'].map(
                    (code) =>
                      record.observations.find(
                        (v) => v.measurementSetId === source.measurementSetId && v.code === code,
                      )?.id,
                  ),
                );
              }
            }
            const count = record.observations.filter((v) => v.code === 'HK-OBS-002').length;
            assert.equal(resources.length, record.observations.length - count);
            assert.equal(
              registry.targets(record.physicalProfile.id).length,
              record.physicalProfile.snapshots.length * 3,
            );
            for (const note of record.clinicalNotes)
              for (const id of note.observationIds)
                assert.ok(
                  all.resolve(registry.referenceForSource(id, 'Observation', mode).reference),
                );
          }
          measurements += record.observations.length;
          pressurePairs += record.observations.filter((v) => v.code === 'HK-OBS-002').length;
          assert.equal(JSON.stringify(record), before);
        }
      }
    }
    assert.ok(measurements > 0 && pressurePairs > 0);
  }, 30000);
});
