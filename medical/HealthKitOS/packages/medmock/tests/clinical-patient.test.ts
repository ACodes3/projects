import { assert, describe, it } from 'vitest';
import {
  MedMock,
  validateClinicalPatient,
  exportClinicalPatientJSON,
  exportClinicalPatientCSV,
} from '../src/index.js';
import type {
  ClinicalRecordOptions,
  ClinicalPatientRecord,
  ClinicalCSVExport,
} from '../src/index.js';
import { calculateBMI } from '../src/clinical/rules.js';
import { ALLERGY_RULES } from '../src/datasets/clinical-rules.js';
import { buildClinicalTimeline } from '../src/clinical/timeline.js';

// Keep this suite in the existing packages/medmock/tests directory.
const REFERENCE_DATE = '2026-12-09';
const seeds = [0, 1, 2, 7, 17, 42, 99, 12345, 4294967295];
function generate(seed = 42, options: ClinicalRecordOptions = {}) {
  return new MedMock({ seed, locale: 'sl', referenceDate: REFERENCE_DATE }).clinicalPatient(
    options,
  );
}
function chronicRecord() {
  return generate(42, {
    profile: 'chronic-care',
    minAge: 65,
    maxAge: 75,
    historyDays: 730,
    conditionCodes: ['HK-CON-001', 'HK-CON-002'],
  });
}
function expectValid(record: ClinicalPatientRecord): void {
  const report = validateClinicalPatient(record);
  assert.equal(report.valid, true, JSON.stringify(report.issues, null, 2));
  assert.deepEqual(report.issues, []);
}
function expectIssue(record: unknown, code: string): void {
  const report = validateClinicalPatient(record);
  assert.equal(report.valid, false);
  assert.ok(
    report.issues.some((issue) => issue.code === code),
    JSON.stringify(report.issues),
  );
}

// Small independent parser for the emitted quoted CSV, including embedded CR/LF.
function parseCSV(input: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < input.length; index++) {
    const character = input[index]!;
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell === '') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell);
      cell = '';
    } else if (character === '\r' && input[index + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      index++;
    } else {
      cell += character;
    }
  }
  assert.equal(quoted, false, 'Unclosed CSV quote');
  assert.equal(row.length, 0, 'Missing CSV record terminator');
  assert.equal(cell, '', 'Unexpected trailing CSV cell');
  return rows;
}
function checkExports(record: ClinicalPatientRecord): void {
  const json = exportClinicalPatientJSON(record);
  assert.deepEqual(JSON.parse(json), record);
  assert.deepEqual(JSON.parse(exportClinicalPatientJSON(record, { pretty: false })), record);
  const csv = exportClinicalPatientCSV(record);
  const counts: Record<keyof ClinicalCSVExport, number> = {
    patients: 1,
    physicalProfiles: 1,
    physicalSnapshots: record.physicalProfile.snapshots.length,
    encounters: record.encounters.length,
    conditions: record.conditions.length,
    allergies: record.allergies.length,
    medications: record.medications.length,
    observations: record.observations.length,
    laboratoryPanels: record.laboratoryPanels.length,
    laboratoryResults: record.laboratoryPanels.reduce(
      (total, panel) => total + panel.results.length,
      0,
    ),
    procedures: record.procedures.length,
    immunizations: record.immunizations.length,
    familyHistory: 1,
    familyHistoryEntries: record.familyHistory.entries.length,
    socialHistory: 1,
    clinicalNotes: record.clinicalNotes.length,
    timelines: 1,
    timelineEvents: record.timeline.events.length,
  };
  assert.deepEqual(Object.keys(csv).sort(), Object.keys(counts).sort());
  for (const key of Object.keys(counts) as (keyof ClinicalCSVExport)[]) {
    const rows = parseCSV(csv[key]);
    const header = rows[0]!;
    assert.ok(header.length > 0);
    assert.equal(rows.length, counts[key] + 1, key);
    for (const row of rows) assert.equal(row.length, header.length, key);
  }
  const notes = parseCSV(csv.clinicalNotes);
  const objectiveIndex = notes[0]!.indexOf('objective');
  assert.equal(notes[1]![objectiveIndex], record.clinicalNotes[0]!.objective);
  const patients = parseCSV(csv.patients);
  assert.equal(patients[1]![patients[0]!.indexOf('familyName')], record.patient.familyName);
}

describe('Clinical patient end-to-end generation', () => {
  it('generates and validates independent general patients from seed alone', () => {
    for (const seed of seeds) {
      const record = generate(seed);
      expectValid(record);
      checkExports(record);
      assert.ok(record.patient.address.line.length > 0);
      assert.ok(record.patient.contact.email.value.endsWith('@healthkitos.invalid'));
      assert.ok(record.encounters.length > 0);
      assert.equal(record.clinicalNotes.length, record.encounters.length);
    }
  });
  it('generates modeled chronic-care histories and corresponding treatments', () => {
    for (const seed of seeds) {
      const record = generate(seed, {
        profile: 'chronic-care',
        minAge: 40,
        maxAge: 85,
        historyDays: 730,
      });
      expectValid(record);
      checkExports(record);
      assert.ok(record.conditions.length > 0);
      assert.ok(record.conditions.every((condition) => condition.course !== 'acute'));
    }
    const record = chronicRecord();
    assert.ok(record.medications.length > 0);
    assert.ok(record.laboratoryPanels.length > 0);
  });
  it('generates elderly patients with consistent longitudinal adult height and BMI', () => {
    for (const seed of seeds) {
      const record = generate(seed, { minAge: 65, maxAge: 95, historyDays: 1095 });
      expectValid(record);
      checkExports(record);
      assert.ok(record.patient.age >= 65 && record.patient.age <= 95);
      for (const snapshot of record.physicalProfile.snapshots) {
        assert.equal(snapshot.heightCm, record.physicalProfile.baseline.heightCm);
        assert.equal(snapshot.bmi, calculateBMI(snapshot.heightCm, snapshot.weightKg));
      }
    }
  });
  it('supports pediatric growth and modeled childhood immunizations', () => {
    for (const seed of seeds) {
      const record = generate(seed, { minAge: 0, maxAge: 5, historyDays: 1825 });
      expectValid(record);
      checkExports(record);
      assert.ok(record.patient.age <= 5);
      assert.equal(record.socialHistory.alcoholUnitsPerWeek, 0);
      assert.equal(record.socialHistory.smokingStatus, 'never');
    }
  });
  it('generates allergies across seeds 1–20 without medication conflicts or stale review dates', () => {
    let patientsWithAllergies = 0;
    let patientsWithDrugAllergies = 0;
    let completedReviews = 0;
    let singularAssessments = 0;
    let pluralAssessments = 0;

    for (let seed = 1; seed <= 20; seed++) {
      const record = generate(seed);
      expectValid(record);

      if (record.allergies.length > 0) patientsWithAllergies++;
      if (record.allergies.some((allergy) => allergy.category === 'medication')) {
        patientsWithDrugAllergies++;
      }

      for (const allergy of record.allergies) {
        const rule = ALLERGY_RULES[allergy.code];
        if (rule === undefined) throw new Error(`Unknown allergy: ${allergy.code}`);
        const excluded = new Set([
          ...rule.excludedMedicationCodes,
          ...allergy.excludedMedicationCodes,
        ]);
        for (const medication of record.medications) {
          assert.ok(
            !excluded.has(medication.code),
            `Seed ${seed}: ${allergy.code} conflicts with ${medication.code}`,
          );
        }
      }

      for (const note of record.clinicalNotes) {
        const day = note.authoredAt.slice(0, 10);
        for (const match of note.plan.matchAll(/Review scheduled for (\d{4}-\d{2}-\d{2})/g)) {
          assert.ok(match[1]! >= day, `Seed ${seed}: stale review in ${note.id}`);
        }
        for (const medication of record.medications) {
          if (
            note.medicationIds.includes(medication.id) &&
            medication.reviewDate !== null &&
            medication.reviewDate < day &&
            medication.intendedDurationDays === null &&
            (medication.endDate === undefined || medication.endDate > day)
          ) {
            assert.ok(
              note.plan.includes(
                `Ongoing maintenance therapy; review completed on ${medication.reviewDate}.`,
              ),
            );
            completedReviews++;
          }
        }
        const panels = record.laboratoryPanels.filter(
          (panel) => panel.encounterId === note.encounterId,
        );
        if (panels.length === 0) continue;
        const count = panels.reduce(
          (total, panel) =>
            total +
            panel.results.filter((result) => result.interpretation !== 'within-range').length,
          0,
        );
        const expected = `${count} laboratory ${count === 1 ? 'result' : 'results'} outside the modeled reference intervals.`;
        assert.ok(
          note.assessment.split('\n').includes(expected),
          `Seed ${seed}: invalid assessment grammar in ${note.id}`,
        );
        if (count === 1) singularAssessments++;
        if (count > 1) pluralAssessments++;
      }
    }

    assert.ok(patientsWithAllergies > 1);
    assert.ok(patientsWithDrugAllergies > 0);
    assert.ok(completedReviews > 0);
    assert.ok(singularAssessments > 0);
    assert.ok(pluralAssessments > 0);
  });

  it('aligns synthetic given names with administrative gender in both locales', () => {
    const femaleNames = new Set([
      'Ana',
      'Marija',
      'Maja',
      'Nika',
      'Lana',
      'Eva',
      'Sara',
      'Nina',
      'Tina',
      'Petra',
      'Katja',
      'Urška',
      'Špela',
      'Maša',
      'Zala',
      'Emma',
      'Olivia',
      'Amelia',
      'Charlotte',
      'Sophia',
      'Isabella',
      'Mia',
      'Grace',
      'Alice',
      'Emily',
    ]);
    const maleNames = new Set([
      'Luka',
      'Jan',
      'Miha',
      'Žan',
      'Nejc',
      'Matej',
      'Marko',
      'Andrej',
      'Jure',
      'Tomaž',
      'Blaž',
      'Rok',
      'Peter',
      'David',
      'Jakob',
      'James',
      'Oliver',
      'William',
      'Noah',
      'Henry',
      'Lucas',
      'Benjamin',
      'Ethan',
      'Daniel',
      'Alexander',
    ]);
    for (const locale of ['sl', 'en'] as const) {
      const genders = new Set<string>();
      for (let seed = 1; seed <= 20; seed++) {
        const record = new MedMock({
          seed,
          locale,
          referenceDate: REFERENCE_DATE,
        }).clinicalPatient();
        const { givenName, administrativeGender } = record.patient;
        assert.ok(maleNames.has(givenName) || femaleNames.has(givenName));
        assert.equal(administrativeGender, femaleNames.has(givenName) ? 'female' : 'male');
        genders.add(administrativeGender);
      }
      assert.deepEqual(genders, new Set(['male', 'female']));
    }
  });

  it('preserves explicit administrative gender overrides and the original fixture RNG sequence', () => {
    const config = { seed: 42, locale: 'sl' as const, referenceDate: REFERENCE_DATE };
    const original = new MedMock(config).clinicalPatient();
    for (const administrativeGender of ['male', 'female', 'other', 'unknown'] as const) {
      const record = new MedMock(config).clinicalPatient({ administrativeGender });
      assert.equal(record.patient.administrativeGender, administrativeGender);
      assert.equal(record.patient.givenName, original.patient.givenName);
      assert.deepEqual(
        record,
        Object.assign({}, original, {
          patient: Object.assign({}, original.patient, { administrativeGender }),
        }),
      );
      expectValid(record);
    }
    const fixture = new MedMock(config).patient({ includeAddress: true, includeContact: true });
    assert.equal(fixture.id, original.patient.id);
    assert.equal(fixture.givenName, original.patient.givenName);
    assert.equal(fixture.administrativeGender, 'other');
    assert.equal(original.patient.administrativeGender, 'female');
  });

  it('reproduces complete records and all exports after reset', () => {
    const mock = new MedMock({ seed: 42, locale: 'sl', referenceDate: REFERENCE_DATE });
    const first = mock.clinicalPatient();
    const second = mock.clinicalPatient();
    assert.notEqual(first.patient.id, second.patient.id);
    mock.reset();
    const repeated = mock.clinicalPatient();
    assert.deepEqual(repeated, first);
    assert.equal(exportClinicalPatientJSON(first), exportClinicalPatientJSON(repeated));
    assert.deepEqual(exportClinicalPatientCSV(first), exportClinicalPatientCSV(repeated));
    expectValid(first);
    expectValid(second);
  });
  it('rejects missing sections and malformed nested fields without throwing', () => {
    expectIssue(null, 'INVALID_STRUCTURE');
    const { clinicalNotes: omittedNotes, ...incomplete } = generate();
    assert.ok(Array.isArray(omittedNotes));
    expectIssue(incomplete, 'INVALID_STRUCTURE');
    const invalid = generate();
    const observation = invalid.observations[0]!;
    observation.value = NaN;
    expectIssue(invalid, 'INVALID_STRUCTURE');
  });
  it('rejects inconsistent physical measurements and broken references', () => {
    const record = chronicRecord();
    record.physicalProfile.snapshots[0]!.heightCm += 10;
    expectIssue(record, 'PHYSICAL_MISMATCH');
    record.observations[0]!.encounterId = 'ENC-000000000000';
    expectIssue(record, 'MISSING_REFERENCE');
  });
  it('rejects unrelated medication indications and allergy conflicts', () => {
    const record = chronicRecord();
    const medication = record.medications[0]!;
    medication.conditionId = record.conditions.find(
      (condition) => condition.id !== medication.conditionId,
    )!.id;
    expectIssue(record, 'MEDICATION_INDICATION_MISMATCH');
    const migraineOptions: ClinicalRecordOptions = {
      profile: 'chronic-care',
      minAge: 30,
      maxAge: 55,
      historyDays: 730,
      conditionCodes: ['HK-CON-004'],
    };
    const treated = generate(42, migraineOptions);
    assert.ok(treated.medications.some((item) => item.code === 'HK-MED-003'));
    const allergic = generate(
      42,
      Object.assign({}, migraineOptions, { allergyCodes: ['HK-CALG-001', 'HK-ALG-007'] }),
    );
    expectValid(allergic);
    assert.ok(
      allergic.medications.every(
        (item) => item.code !== 'HK-MED-003' && item.code !== 'HK-MED-005',
      ),
    );
    const reaction = allergic.allergies.find((item) => item.code === 'HK-CALG-001')!;
    treated.allergies.push(
      Object.assign({}, reaction, {
        patientId: treated.patient.id,
        onsetDate: treated.patient.birthDate,
        recordedDate: treated.patient.referenceDate,
      }),
    );
    treated.timeline = buildClinicalTimeline(treated);
    expectIssue(treated, 'ALLERGY_CONFLICT');
  });
  it('rejects invalid laboratory metadata, derived values and vaccination ages', () => {
    const record = chronicRecord();
    const panel = record.laboratoryPanels.find((item) => item.code === 'cbc')!;
    const result = panel.results.find((item) => item.code === 'hemoglobin')!;
    result.value += 10;
    result.reference.unit = 'invalid-unit';
    expectIssue(record, 'CATALOG_MISMATCH');
    expectIssue(record, 'LAB_CORRELATION_MISMATCH');
    record.immunizations[0]!.ageMonthsAtAdministration += 12;
    expectIssue(record, 'VACCINE_AGE_MISMATCH');
  });
  it('rejects missing note links and reordered timelines', () => {
    const record = chronicRecord();
    record.clinicalNotes[0]!.observationIds.pop();
    expectIssue(record, 'NOTE_REFERENCE_MISMATCH');
    record.timeline.events.reverse();
    expectIssue(record, 'TIMELINE_MISMATCH');
  });
  it('exports Unicode, quotes, delimiters and formula-like text without mutation', () => {
    const record = chronicRecord();
    record.patient.familyName = 'Korošec, "Novak"';
    record.clinicalNotes[0]!.subjective = '=1+1\nClinical note';
    const original = JSON.stringify(record);
    const csv = exportClinicalPatientCSV(record, { delimiter: ';' });
    const patients = parseCSV(csv.patients, ';');
    assert.equal(patients[1]![patients[0]!.indexOf('familyName')], record.patient.familyName);
    const notes = parseCSV(csv.clinicalNotes, ';');
    assert.equal(notes[1]![notes[0]!.indexOf('subjective')], "'=1+1\nClinical note");
    const raw = parseCSV(
      exportClinicalPatientCSV(record, { spreadsheetSafe: false }).clinicalNotes,
    );
    assert.equal(raw[1]![raw[0]!.indexOf('subjective')], record.clinicalNotes[0]!.subjective);
    assert.equal(JSON.stringify(record), original);
  });
});
