import { describe, expect, it } from 'vitest';

import { MedMock, exportJSON, exportCSV } from '../src/index.js';

import type { CSVExportOptions } from '../src/index.js';

function createMock(seed = 42): MedMock {
  return new MedMock({
    seed,
    locale: 'sl',
    referenceDate: '2026-01-01',
  });
}

describe('MedMock dataset exports', () => {
  it('exports complete JSON datasets', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
      includeAddress: true,
      includeContact: true,
    });

    const json = exportJSON(dataset);

    expect(JSON.parse(json)).toEqual(dataset);
  });

  it('formats JSON with indentation by default', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    const json = exportJSON(dataset);

    expect(json).toContain('\n  "patients"');
  });

  it('supports compact JSON exports', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
    });

    const compact = exportJSON(dataset, {
      pretty: false,
    });

    expect(compact).not.toContain('\n');
    expect(JSON.parse(compact)).toEqual(dataset);
    expect(compact.length).toBeLessThan(exportJSON(dataset).length);
  });

  it('exports all six CSV collections', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
    });

    const csv = exportCSV(dataset);

    expect(Object.keys(csv)).toEqual([
      'patients',
      'encounters',
      'conditions',
      'allergies',
      'medications',
      'observations',
    ]);

    expect(csv.patients.startsWith('id,givenName,')).toBe(true);
    expect(csv.encounters.startsWith('id,patientId,')).toBe(true);
  });

  it('exports the correct number of CSV records', () => {
    const dataset = createMock().scenario({
      patientCount: 10,
      encountersPerPatient: 3,
      observationsPerEncounter: 5,
    });

    const csv = exportCSV(dataset);

    expect(csv.patients.trimEnd().split('\r\n')).toHaveLength(11);
    expect(csv.encounters.trimEnd().split('\r\n')).toHaveLength(31);
    expect(csv.observations.trimEnd().split('\r\n')).toHaveLength(151);
  });

  it('exports empty datasets with headers only', () => {
    const dataset = createMock().scenario({
      patientCount: 0,
    });

    const csv = exportCSV(dataset);

    for (const table of Object.values(csv)) {
      expect(table.trimEnd().split('\r\n')).toHaveLength(1);
      expect(table.endsWith('\r\n')).toBe(true);
    }
  });

  it('preserves patient identifiers and Unicode text', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    const patient = dataset.patients[0]!;

    patient.givenName = 'Špela';
    patient.familyName = 'Korošec';

    const csv = exportCSV(dataset);

    expect(csv.patients).toContain(patient.id);
    expect(csv.patients).toContain('Špela');
    expect(csv.patients).toContain('Korošec');
  });

  it('escapes delimiters, quotes and multiline values', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    const patient = dataset.patients[0]!;

    patient.givenName = 'Ana, Eva';
    patient.familyName = 'Test "Name"\nSecond line';

    const csv = exportCSV(dataset);

    expect(csv.patients).toContain('"Ana, Eva"');
    expect(csv.patients).toContain('"Test ""Name""\nSecond line"');
  });

  it('serializes nested addresses and contact objects', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
      includeAddress: true,
      includeContact: true,
    });

    const patient = dataset.patients[0]!;

    const address = JSON.stringify(patient.address);
    const contact = JSON.stringify(patient.contact);

    const csv = exportCSV(dataset);

    expect(csv.patients).toContain(`"${address.replace(/"/g, '""')}"`);

    expect(csv.patients).toContain(`"${contact.replace(/"/g, '""')}"`);
  });

  it('supports semicolon and tab delimiters', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    const semicolon = exportCSV(dataset, {
      delimiter: ';',
    });

    const tab = exportCSV(dataset, {
      delimiter: '\t',
    });

    expect(semicolon.patients.startsWith('id;givenName;')).toBe(true);
    expect(tab.patients.startsWith('id\tgivenName\t')).toBe(true);
  });

  it('protects formula-like string values by default', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    const patient = dataset.patients[0]!;

    for (const value of ['=1+1', '+123', '-123', '@TEST', '  =1+1']) {
      patient.givenName = value;

      expect(exportCSV(dataset).patients).toContain(`,'${value},`);
    }
  });

  it('supports disabling spreadsheet protection', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    dataset.patients[0]!.givenName = '=1+1';

    const csv = exportCSV(dataset, {
      spreadsheetSafe: false,
    });

    expect(csv.patients).toContain(',=1+1,');
    expect(csv.patients).not.toContain(",'=1+1,");
  });

  it('preserves numeric values without formula escaping', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    dataset.observations[0]!.value = -123;

    const csv = exportCSV(dataset);

    expect(csv.observations).toContain(',-123,');
    expect(csv.observations).not.toContain(",'-123,");
  });

  it('rejects invalid export options', () => {
    const dataset = createMock().scenario({
      patientCount: 1,
    });

    expect(() =>
      exportJSON(dataset, {
        pretty: 'true' as unknown as boolean,
      }),
    ).toThrow(TypeError);

    expect(() =>
      exportCSV(dataset, {
        delimiter: '|' as CSVExportOptions['delimiter'] & string,
      }),
    ).toThrow(RangeError);

    expect(() =>
      exportCSV(dataset, {
        spreadsheetSafe: 'false' as unknown as boolean,
      }),
    ).toThrow(TypeError);
  });

  it('does not mutate datasets or consume randomness', () => {
    const first = createMock();
    const second = createMock();

    const dataset = first.scenario({
      patientCount: 10,
    });

    const original = JSON.stringify(dataset);

    second.scenario({
      patientCount: 10,
    });

    exportJSON(dataset);
    exportCSV(dataset);

    expect(JSON.stringify(dataset)).toBe(original);
    expect(first.patient()).toEqual(second.patient());
  });
});
