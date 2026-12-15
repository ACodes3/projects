import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalPatientRecord } from '@healthkitos/medmock';
import {
  FhirIdentityRegistry,
  FHIR_SYNTHETIC_BASE,
  mapClinicalInterventions,
} from '../src/index.js';
import type { FhirReference } from '../src/index.js';

describe('Clinical intervention integration', () => {
  it('preserves all procedure and vaccination histories across locales, profiles and pediatric ages', () => {
    const procedureCodes = new Set<string>();
    const vaccineCodes = new Set<string>();
    let procedures = 0;
    let immunizations = 0;
    function verify(record: ClinicalPatientRecord): void {
      assert.equal(validateClinicalPatient(record).valid, true);
      const before = JSON.stringify(record);
      const relative = mapClinicalInterventions(record);
      assert.deepEqual(mapClinicalInterventions(record).resources, relative.resources);
      for (const mode of ['relative', 'absolute'] as const) {
        const { resources, registry } =
          mode === 'relative' ? relative : mapClinicalInterventions(record, mode);
        const all = new FhirIdentityRegistry();
        all.register('Patient', record.patient.id);
        for (const source of record.encounters) all.register('Encounter', source.id);
        for (const source of record.conditions) all.register('Condition', source.id);
        for (const resource of resources) all.register(resource.resourceType, resource.id);
        assert.equal(registry.size, resources.length);
        assert.equal(resources.length, record.procedures.length + record.immunizations.length);
        const byId = new Map(resources.map((entry) => [entry.id, entry]));
        function resolve(link: FhirReference): string {
          const identity = all.resolve(link.reference);
          assert.ok(identity);
          assert.equal(identity.resourceType, link.type);
          const expected = `${identity.resourceType}/${identity.id}`;
          assert.equal(
            link.reference,
            mode === 'absolute' ? `${FHIR_SYNTHETIC_BASE}/${expected}` : expected,
          );
          return identity.id;
        }
        for (const source of record.procedures) {
          const mapped = byId.get(source.id);
          assert.ok(mapped?.resourceType === 'Procedure');
          assert.equal(resolve(mapped.subject), record.patient.id);
          assert.equal(resolve(mapped.encounter), source.encounterId);
          assert.equal(mapped.code.coding[0]?.code, source.code);
          assert.equal(mapped.performedDateTime, source.performedAt);
          assert.equal(mapped.category.text, source.category);
          assert.equal(mapped.outcome.text, source.outcome);
          assert.deepEqual(
            mapped.bodySite.map((entry) => entry.text),
            [source.bodySite],
          );
          assert.deepEqual(
            mapped.complication?.map((entry) => entry.text) ?? [],
            source.complications,
          );
          assert.deepEqual(mapped.reasonReference?.map(resolve) ?? [], source.conditionIds);
          assert.equal(mapped.note[0]?.text, `Source anesthesia: ${source.anesthesia}.`);
          assert.equal(
            resolve(registry.referenceForSource(source.id, 'Procedure', mode)),
            source.id,
          );
        }
        for (const source of record.immunizations) {
          const mapped = byId.get(source.id);
          assert.ok(mapped?.resourceType === 'Immunization');
          assert.equal(resolve(mapped.patient), record.patient.id);
          assert.equal(resolve(mapped.encounter), source.encounterId);
          assert.equal(mapped.vaccineCode.coding[0]?.code, source.code);
          assert.equal(mapped.occurrenceDateTime, source.administeredAt);
          assert.equal(mapped.route.text, source.route);
          assert.equal(mapped.site.text, source.site);
          assert.equal(mapped.protocolApplied[0]?.doseNumberPositiveInt, source.doseNumber);
          assert.equal(
            mapped.note[0]?.text,
            `Source age at administration: ${source.ageAtAdministration} completed years; ${source.ageMonthsAtAdministration} completed months.`,
          );
          assert.equal(
            resolve(registry.referenceForSource(source.id, 'Immunization', mode)),
            source.id,
          );
        }
        for (const note of record.clinicalNotes) {
          for (const id of note.procedureIds)
            assert.equal(resolve(registry.referenceForSource(id, 'Procedure', mode)), id);
          for (const id of note.immunizationIds)
            assert.equal(resolve(registry.referenceForSource(id, 'Immunization', mode)), id);
        }
      }
      assert.equal(JSON.stringify(record), before);
      procedures += record.procedures.length;
      immunizations += record.immunizations.length;
      for (const entry of record.procedures) procedureCodes.add(entry.code);
      for (const entry of record.immunizations) vaccineCodes.add(entry.code);
    }
    for (const locale of ['en', 'sl'] as const) {
      for (const profile of ['general', 'healthy', 'chronic-care', 'acute-care'] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          verify(
            new MedMock({ seed, locale, referenceDate: '2026-12-09' }).clinicalPatient({ profile }),
          );
        }
      }
      for (const age of [0, 4, 11, 70]) {
        verify(
          new MedMock({ seed: 42, locale, referenceDate: '2026-12-09' }).clinicalPatient({
            profile: 'healthy',
            minAge: age,
            maxAge: age,
            historyDays: 3650,
            allergyCodes: [],
          }),
        );
      }
    }
    assert.ok(procedures > 0);
    assert.ok(immunizations > 0);
    assert.equal(procedureCodes.size, 12);
    assert.equal(vaccineCodes.size, 6);
  }, 60000);
});
