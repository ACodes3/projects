import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import {
  deriveFhirId,
  FhirIdentityRegistry,
  mapClinicalLaboratories,
  toFhirQuantity,
} from '../src/index.js';
import type { FhirReference } from '../src/index.js';

describe('Clinical laboratory integration', () => {
  it('preserves all modeled laboratory results, intervals and references across profiles and locales', () => {
    let panels = 0;
    let analytes = 0;
    const panelCodes = new Set<string>();
    const analyteCodes = new Set<string>();
    const unitCodes = new Set<string>();
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          const record = new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient(
            { profile },
          );
          assert.equal(validateClinicalPatient(record).valid, true);
          const before = JSON.stringify(record);
          const relative = mapClinicalLaboratories(record);
          assert.deepEqual(mapClinicalLaboratories(record).resources, relative.resources);
          for (const mode of ['relative', 'absolute'] as const) {
            const { resources, registry } =
              mode === 'relative' ? relative : mapClinicalLaboratories(record, mode);
            const all = new FhirIdentityRegistry();
            all.register('Patient', record.patient.id);
            for (const encounter of record.encounters) all.register('Encounter', encounter.id);
            for (const resource of resources) all.register(resource.resourceType, resource.id);
            const byId = new Map(resources.map((entry) => [entry.id, entry]));
            const resolve = (reference: FhirReference) => {
              const identity = all.resolve(reference.reference);
              assert.ok(identity);
              assert.equal(identity.resourceType, reference.type);
              return identity.id;
            };
            for (const panel of record.laboratoryPanels) {
              const report = byId.get(panel.id);
              const specimen = byId.get(deriveFhirId('specimen', panel.id));
              assert.ok(
                report?.resourceType === 'DiagnosticReport' &&
                  specimen?.resourceType === 'Specimen',
              );
              assert.equal(resolve(report.subject), record.patient.id);
              assert.equal(resolve(report.encounter), panel.encounterId);
              assert.equal(resolve(specimen.subject), record.patient.id);
              const specimenRef = report.specimen[0];
              assert.ok(specimenRef);
              assert.equal(resolve(specimenRef), specimen.id);
              assert.equal(report.effectiveDateTime, panel.collectedAt);
              assert.equal(report.issued, panel.reportedAt);
              assert.equal(specimen.type.coding[0]?.code, panel.specimen);
              assert.equal(specimen.collection.collectedDateTime, panel.collectedAt);
              assert.equal(
                specimen.collection.fastingStatusCodeableConcept.coding[0]?.code,
                panel.fasting ? 'F' : 'NF',
              );
              assert.equal(report.result.length, panel.results.length);
              assert.equal(registry.targets(panel.id).length, panel.results.length + 2);
              assert.equal(
                resolve(registry.referenceForSource(panel.id, 'DiagnosticReport', mode)),
                report.id,
              );
              assert.equal(
                resolve(registry.referenceForSource(panel.id, 'Specimen', mode)),
                specimen.id,
              );
              for (const [index, result] of panel.results.entries()) {
                const id = deriveFhirId('lab', panel.id, result.code);
                const resource = byId.get(id);
                const resultRef: FhirReference | undefined = report.result[index];
                assert.ok(resource?.resourceType === 'Observation' && resultRef);
                assert.equal(resolve(resultRef), id);
                assert.equal(resolve(registry.referenceForSource(id, 'Observation', mode)), id);
                assert.equal(resolve(resource.specimen), specimen.id);
                assert.equal(resolve(resource.subject), record.patient.id);
                assert.equal(resolve(resource.encounter), panel.encounterId);
                assert.equal(resource.effectiveDateTime, panel.collectedAt);
                assert.equal(resource.issued, panel.reportedAt);
                assert.equal(resource.code.coding[0]?.code, result.code);
                assert.equal(resource.code.text, result.display);
                assert.deepEqual(resource.valueQuantity, toFhirQuantity(result.value, result.unit));
                assert.deepEqual(resource.referenceRange, [
                  {
                    low: toFhirQuantity(result.reference.low, result.unit),
                    high: toFhirQuantity(result.reference.high, result.unit),
                    text: result.reference.population,
                  },
                ]);
                assert.equal(
                  resource.interpretation[0]?.coding[0]?.code,
                  result.interpretation === 'low'
                    ? 'L'
                    : result.interpretation === 'high'
                      ? 'H'
                      : 'N',
                );
                assert.ok(resource.valueQuantity.code);
                if (mode === 'relative') {
                  analyteCodes.add(result.code);
                  unitCodes.add(result.unit);
                  analytes++;
                }
              }
              if (mode === 'relative') {
                panelCodes.add(panel.code);
                panels++;
              }
            }
            for (const note of record.clinicalNotes) {
              for (const id of note.laboratoryPanelIds) {
                assert.equal(
                  resolve(registry.referenceForSource(id, 'DiagnosticReport', mode)),
                  id,
                );
              }
            }
            assert.equal(
              resources.length,
              record.laboratoryPanels.reduce((sum, panel) => sum + panel.results.length + 2, 0),
            );
          }
          assert.equal(JSON.stringify(record), before);
        }
      }
    }
    assert.equal(panelCodes.size, 6);
    assert.equal(analyteCodes.size, 34);
    assert.equal(unitCodes.size, 13);
    assert.ok(panels > 0 && analytes > 0);
  }, 60000);
});
