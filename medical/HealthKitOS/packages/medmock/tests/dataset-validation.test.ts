import { describe, expect, it } from 'vitest';
import { MedMock } from '../src/index.js';
import { validateDataset } from '../src/validators/dataset.js';

function fixture() {
  return new MedMock({ seed: 42, referenceDate: '2026-01-01' }).scenario({
    patientCount: 2,
    encountersPerPatient: 2,
  });
}

describe('semantic dataset validation', () => {
  it('accepts generated scenarios without mutation', () => {
    const data = fixture();
    const before = JSON.stringify(data);
    expect(validateDataset(data)).toEqual({ valid: true, issues: [] });
    expect(JSON.stringify(data)).toBe(before);
  });
  it('accepts empty scenarios', () => {
    const data = new MedMock({ seed: 42, referenceDate: '2026-01-01' }).scenario({
      patientCount: 0,
    });
    expect(validateDataset(data).valid).toBe(true);
  });
  it('detects duplicate IDs', () => {
    const data = fixture();
    data.patients.push({ ...data.patients[0]! });
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'DUPLICATE_ID' }),
    );
  });
  it('detects missing references', () => {
    const data = fixture();
    data.observations[0]!.encounterId = 'ENC-000000000000';
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'MISSING_REFERENCE', field: 'encounterId' }),
    );
  });
  it('detects cross-patient references', () => {
    const data = fixture();
    data.observations[0]!.encounterId = data.encounters[2]!.id;
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'PATIENT_MISMATCH' }),
    );
  });
  it('detects conflicting encounter references', () => {
    const data = fixture();
    data.medications[0]!.encounterId = data.encounters[1]!.id;
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'ENCOUNTER_MISMATCH' }),
    );
  });
  it('detects invalid calendar dates', () => {
    const data = fixture();
    data.patients[0]!.birthDate = '2025-02-30';
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'INVALID_DATE' }),
    );
  });
  it('detects reversed chronology', () => {
    const data = fixture();
    data.encounters[0]!.endDate = '0001-01-01';
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'INVALID_CHRONOLOGY' }),
    );
  });
  it('detects inconsistent patient ages', () => {
    const data = fixture();
    data.patients[0]!.age += 1;
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'AGE_MISMATCH' }),
    );
  });
  it('detects missing status-dependent dates', () => {
    const data = fixture();
    delete data.encounters[0]!.endDate;
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'INVALID_STATUS' }),
    );
  });
  it('detects catalog mismatches', () => {
    const data = fixture();
    data.observations[0]!.unit = 'invalid';
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'CATALOG_MISMATCH' }),
    );
  });
  it('detects explicit allergy fixture conflicts', () => {
    const data = fixture();
    Object.assign(data.allergies[0]!, {
      code: 'HK-ALG-001',
      display: 'Penicillin',
      category: 'medication',
      type: 'allergy',
      clinicalStatus: 'active',
    });
    Object.assign(data.medications[0]!, { code: 'HK-MED-004', display: 'Penicillin' });
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'ALLERGY_CONFLICT' }),
    );
  });
  it('rejects non-finite observations but accepts finite overrides', () => {
    const data = fixture();
    data.observations[0]!.value = -123;
    expect(validateDataset(data).valid).toBe(true);
    data.observations[0]!.value = Infinity;
    expect(validateDataset(data).issues).toContainEqual(
      expect.objectContaining({ code: 'INVALID_VALUE' }),
    );
  });
  it('collects multiple issues deterministically', () => {
    const data = fixture();
    data.patients[0]!.age += 1;
    data.observations[0]!.value = NaN;
    const report = validateDataset(data);
    expect(report.valid).toBe(false);
    expect(report.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['AGE_MISMATCH', 'INVALID_VALUE']),
    );
    expect(validateDataset(data)).toEqual(report);
  });
});
