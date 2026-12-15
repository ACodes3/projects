import { assert, describe, it } from 'vitest';
import { MedMock, validateClinicalPatient } from '@healthkitos/medmock';
import type { ClinicalImmunization, ClinicalProcedure } from '@healthkitos/medmock';
import {
  FHIR_SYNTHETIC_BASE,
  HEALTHKITOS_CODE_SYSTEMS,
  mapClinicalInterventions,
  mapImmunization,
  mapProcedure,
} from '../src/index.js';

const options = { seed: 42, locale: 'sl', referenceDate: '2026-12-09' } as const;
function fixture() {
  const record = new MedMock(options).clinicalPatient();
  const procedure = record.procedures.find((entry) => entry.conditionIds.length > 0);
  const vaccine = record.immunizations[0];
  assert.ok(procedure);
  assert.ok(vaccine);
  return { record, procedure, vaccine };
}
function pediatric(age: number) {
  const record = new MedMock(options).clinicalPatient({
    profile: 'healthy',
    minAge: age,
    maxAge: age,
    historyDays: 3650,
    allergyCodes: [],
  });
  assert.equal(validateClinicalPatient(record).valid, true);
  return record;
}

describe('FHIR Procedure mapping', () => {
  it('preserves modeled identity, descriptors, timestamp and condition references', () => {
    const { record, procedure } = fixture();
    const mapped = mapProcedure(procedure, record.patient);
    assert.equal(mapped.resourceType, 'Procedure');
    assert.equal(mapped.id, procedure.id);
    assert.equal(mapped.identifier[0]?.value, procedure.id);
    assert.equal(mapped.meta?.tag[0]?.code, 'synthetic');
    assert.equal(mapped.status, procedure.status);
    assert.deepEqual(mapped.category, { text: procedure.category });
    assert.deepEqual(mapped.code.coding, [
      {
        system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-procedure'],
        code: procedure.code,
        display: procedure.display,
      },
    ]);
    assert.equal(mapped.code.text, procedure.display);
    assert.equal(mapped.performedDateTime, procedure.performedAt);
    assert.deepEqual(mapped.subject, {
      reference: `Patient/${record.patient.id}`,
      type: 'Patient',
    });
    assert.deepEqual(mapped.encounter, {
      reference: `Encounter/${procedure.encounterId}`,
      type: 'Encounter',
    });
    assert.deepEqual(
      mapped.reasonReference,
      procedure.conditionIds.map((id) => ({ reference: `Condition/${id}`, type: 'Condition' })),
    );
    assert.deepEqual(mapped.outcome, { text: procedure.outcome });
    assert.deepEqual(mapped.bodySite, [{ text: procedure.bodySite }]);
    assert.deepEqual(mapped.note, [{ text: `Source anesthesia: ${procedure.anesthesia}.` }]);
    assert.equal(Object.hasOwn(mapped, 'performer'), false);
    assert.equal(Object.hasOwn(mapped, 'usedCode'), false);
    assert.equal(Object.hasOwn(mapped, 'complication'), false);
  });

  it('preserves actual surgical source anesthesia and a deliberate complication fixture', () => {
    const record = new MedMock(options).clinicalPatient({
      profile: 'acute-care',
      minAge: 12,
      maxAge: 12,
      conditionCodes: ['HK-CCON-001'],
    });
    const source = record.procedures.find((entry) => entry.code === 'appendectomy');
    assert.ok(source);
    assert.equal(source.anesthesia, 'general');
    assert.equal(mapProcedure(source, record.patient).note[0]?.text, 'Source anesthesia: general.');
    const fixtureWithComplication = {
      ...source,
      complications: ['Synthetic documented complication'],
    };
    assert.deepEqual(mapProcedure(fixtureWithComplication, record.patient).complication, [
      { text: 'Synthetic documented complication' },
    ]);
    assert.deepEqual(source.complications, []);
  });

  it('omits empty reason and complication arrays', () => {
    const { record, procedure } = fixture();
    const mapped = mapProcedure(
      { ...procedure, conditionIds: [], complications: [] },
      record.patient,
    );
    assert.equal(Object.hasOwn(mapped, 'reasonReference'), false);
    assert.equal(Object.hasOwn(mapped, 'complication'), false);
  });

  it('supports absolute patient, encounter and condition references', () => {
    const { record, procedure } = fixture();
    const mapped = mapProcedure(procedure, record.patient, 'absolute');
    assert.equal(mapped.subject.reference, `${FHIR_SYNTHETIC_BASE}/Patient/${record.patient.id}`);
    assert.equal(
      mapped.encounter.reference,
      `${FHIR_SYNTHETIC_BASE}/Encounter/${procedure.encounterId}`,
    );
    assert.deepEqual(
      mapped.reasonReference?.map((link) => link.reference),
      procedure.conditionIds.map((id) => `${FHIR_SYNTHETIC_BASE}/Condition/${id}`),
    );
  });

  it('rejects invalid patient, event chronology, catalog descriptors and condition IDs', () => {
    const { record, procedure } = fixture();
    const invalid: ClinicalProcedure[] = [
      { ...procedure, patientId: 'PAT-000000000001' },
      { ...procedure, id: 'IMM-000000000001' },
      { ...procedure, performedAt: '2026-12-10T08:00:00.000Z' },
      { ...procedure, performedAt: '2026-02-30T08:00:00.000Z' },
      { ...procedure, bodySite: 'Unsupported site' },
      { ...procedure, display: 'Incorrect description' },
      { ...procedure, outcome: ' ' },
      { ...procedure, complications: [''] },
      { ...procedure, conditionIds: ['PAT-000000000001'] },
      { ...procedure, conditionIds: ['CON-000000000001', 'CON-000000000001'] },
    ];
    for (const entry of invalid)
      assert.throws(() => mapProcedure(entry, record.patient), RangeError);
  });
});

describe('FHIR Immunization mapping', () => {
  it('preserves the recorded vaccine, age, dose, route and site without invented product details', () => {
    const { record, vaccine } = fixture();
    const mapped = mapImmunization(vaccine, record.patient);
    assert.equal(mapped.resourceType, 'Immunization');
    assert.equal(mapped.id, vaccine.id);
    assert.equal(mapped.identifier[0]?.value, vaccine.id);
    assert.equal(mapped.meta?.tag[0]?.code, 'synthetic');
    assert.equal(mapped.status, vaccine.status);
    assert.deepEqual(mapped.vaccineCode.coding, [
      {
        system: HEALTHKITOS_CODE_SYSTEMS['healthkitos-vaccine'],
        code: vaccine.code,
        display: vaccine.display,
      },
    ]);
    assert.equal(mapped.occurrenceDateTime, vaccine.administeredAt);
    assert.deepEqual(mapped.patient, {
      reference: `Patient/${record.patient.id}`,
      type: 'Patient',
    });
    assert.deepEqual(mapped.encounter, {
      reference: `Encounter/${vaccine.encounterId}`,
      type: 'Encounter',
    });
    assert.deepEqual(mapped.route, { text: vaccine.route });
    assert.deepEqual(mapped.site, { text: vaccine.site });
    assert.deepEqual(mapped.protocolApplied, [{ doseNumberPositiveInt: vaccine.doseNumber }]);
    assert.deepEqual(mapped.note, [
      {
        text: `Source age at administration: ${vaccine.ageAtAdministration} completed years; ${vaccine.ageMonthsAtAdministration} completed months.`,
      },
    ]);
    for (const field of [
      'manufacturer',
      'lotNumber',
      'primarySource',
      'performer',
      'doseQuantity',
      'reaction',
      'recorded',
    ]) {
      assert.equal(Object.hasOwn(mapped, field), false);
    }
  });

  it('covers infant, preschool and adolescent dose histories and both routes and sites', () => {
    const codes = new Set<string>();
    const routes = new Set<string>();
    const sites = new Set<string>();
    for (const age of [0, 4, 11]) {
      const record = pediatric(age);
      for (const vaccine of record.immunizations) {
        const mapped = mapImmunization(vaccine, record.patient, 'absolute');
        assert.equal(
          mapped.patient.reference,
          `${FHIR_SYNTHETIC_BASE}/Patient/${record.patient.id}`,
        );
        assert.equal(
          mapped.encounter.reference,
          `${FHIR_SYNTHETIC_BASE}/Encounter/${vaccine.encounterId}`,
        );
        assert.equal(mapped.protocolApplied[0]?.doseNumberPositiveInt, vaccine.doseNumber);
        codes.add(vaccine.code);
        routes.add(vaccine.route);
        sites.add(vaccine.site);
      }
    }
    assert.equal(codes.size, 6);
    assert.equal(routes.size, 2);
    assert.equal(sites.size, 2);
  });

  it('preserves repeated seasonal dose numbers and partial historical series', () => {
    const record = pediatric(4);
    const result = mapClinicalInterventions(record);
    const flu = result.resources.filter(
      (entry) =>
        entry.resourceType === 'Immunization' &&
        entry.vaccineCode.coding[0]?.code === 'influenza-inactivated',
    );
    assert.ok(
      flu.filter(
        (entry) =>
          entry.resourceType === 'Immunization' &&
          entry.protocolApplied[0]?.doseNumberPositiveInt === 1,
      ).length > 1,
    );
    const adult = new MedMock(options).clinicalPatient({
      profile: 'healthy',
      minAge: 70,
      maxAge: 70,
      historyDays: 3650,
      allergyCodes: [],
    });
    const booster = adult.immunizations.find((entry) => entry.code === 'tdap');
    assert.ok(booster);
    assert.ok(booster.doseNumber > 1);
    assert.equal(
      mapImmunization(booster, adult.patient).protocolApplied[0]?.doseNumberPositiveInt,
      booster.doseNumber,
    );
  });

  it('handles clamped month-end birthdays without altering completed-year age', () => {
    const record = pediatric(0);
    const first = record.immunizations[0];
    assert.ok(first);
    const patient = { ...record.patient, birthDate: '2026-01-31' };
    const source: ClinicalImmunization = {
      ...first,
      administeredAt: '2026-02-28T15:00:00.000Z',
      ageAtAdministration: 0,
      ageMonthsAtAdministration: 1,
      doseNumber: 2,
    };
    assert.equal(mapImmunization(source, patient).protocolApplied[0]?.doseNumberPositiveInt, 2);
    assert.throws(
      () => mapImmunization({ ...source, ageMonthsAtAdministration: 0 }, patient),
      RangeError,
    );
  });

  it('rejects invalid age, dose, route, site and timestamp data', () => {
    const { record, vaccine } = fixture();
    const invalid: ClinicalImmunization[] = [
      { ...vaccine, ageAtAdministration: vaccine.ageAtAdministration + 1 },
      { ...vaccine, ageMonthsAtAdministration: vaccine.ageMonthsAtAdministration + 1 },
      { ...vaccine, doseNumber: 0 },
      { ...vaccine, doseNumber: 1.5 },
      { ...vaccine, doseNumber: 2147483648 },
      { ...vaccine, route: vaccine.route === 'intramuscular' ? 'subcutaneous' : 'intramuscular' },
      { ...vaccine, site: vaccine.site === 'deltoid' ? 'anterolateral-thigh' : 'deltoid' },
      { ...vaccine, administeredAt: '2026-12-10T15:00:00.000Z' },
      { ...vaccine, patientId: 'PAT-000000000001' },
    ];
    for (const entry of invalid)
      assert.throws(() => mapImmunization(entry, record.patient), RangeError);
  });
});

describe('Clinical intervention relationship mapping', () => {
  it('rejects missing and foreign encounter relationships and future condition records', () => {
    const { record, procedure, vaccine } = fixture();
    assert.throws(() => mapClinicalInterventions({ ...record, encounters: [] }), RangeError);
    assert.throws(
      () =>
        mapClinicalInterventions({
          ...record,
          encounters: record.encounters.map((entry) =>
            entry.id === procedure.encounterId
              ? { ...entry, patientId: 'PAT-000000000001' }
              : entry,
          ),
        }),
      RangeError,
    );
    assert.throws(() => mapClinicalInterventions({ ...record, conditions: [] }), RangeError);
    assert.throws(
      () =>
        mapClinicalInterventions({
          ...record,
          conditions: record.conditions.map((entry) =>
            procedure.conditionIds.includes(entry.id)
              ? { ...entry, recordedDate: '2026-12-10' }
              : entry,
          ),
        }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalInterventions({
          ...record,
          immunizations: [{ ...vaccine, encounterId: 'ENC-000000000001' }],
        }),
      RangeError,
    );
  });

  it('rejects duplicate identities and duplicate vaccine events with different IDs', () => {
    const { record, procedure, vaccine } = fixture();
    assert.throws(
      () => mapClinicalInterventions({ ...record, procedures: [...record.procedures, procedure] }),
      RangeError,
    );
    assert.throws(
      () =>
        mapClinicalInterventions({
          ...record,
          immunizations: [...record.immunizations, { ...vaccine, id: 'IMM-000000000001' }],
        }),
      RangeError,
    );
  });

  it('rejects source vaccine exclusions without treating them as real-world contraindications', () => {
    const { record, vaccine } = fixture();
    const withAllergy = new MedMock(options).clinicalPatient({ allergyCodes: ['HK-ALG-001'] });
    const allergy = withAllergy.allergies[0];
    assert.ok(allergy);
    const conflict = {
      ...allergy,
      patientId: record.patient.id,
      onsetDate: record.patient.birthDate,
      excludedVaccineCodes: [vaccine.code],
    };
    assert.throws(() => mapClinicalInterventions({ ...record, allergies: [conflict] }), RangeError);
  });

  it('accepts empty intervention histories and still validates reference mode', () => {
    const { record } = fixture();
    const empty = { ...record, procedures: [], immunizations: [] };
    const result = mapClinicalInterventions(empty);
    assert.deepEqual(result.resources, []);
    assert.equal(result.registry.size, 0);
    assert.throws(() => mapClinicalInterventions(empty, 'invalid' as 'relative'), RangeError);
  });
});
