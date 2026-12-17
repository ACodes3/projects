import { assert, describe, it } from 'vitest';
import {
  createHealthLint,
  createHealthLintIssue,
  HealthLintInputError,
  prepareHealthLintInput,
} from '../src/index.js';
import type {
  HealthLintInputOptions,
  HealthLintMedMockCsvCollection,
  HealthLintMedMockCsvOptions,
} from '../src/index.js';

const lint = createHealthLint();
const observation = {
  id: 'OBS-000000000001',
  patientId: 'PAT-000000000001',
  encounterId: '',
  code: 'HK-OBS-007',
  codeSystem: 'healthkitos-observation',
  display: 'Body weight',
  category: 'vital-signs',
  status: 'final',
  value: '81.5',
  unit: 'kg',
  effectiveDate: '2026-01-01',
  synthetic: 'true',
};
const patient = {
  id: '000123',
  givenName: 'Živa',
  familyName: 'Test',
  birthDate: '2026-01-01',
  age: '0',
  administrativeGender: 'female',
  referenceDate: '2026-01-01',
  active: 'false',
  address: '',
  contact: '',
  synthetic: 'true',
};
const medication = {
  id: 'MED-000000000001',
  patientId: 'P1',
  encounterId: 'E1',
  conditionId: 'C1',
  code: 'HK-MED-001',
  codeSystem: 'healthkitos-medication',
  display: '',
  status: 'active',
  authoredDate: '2026-01-01',
  endDate: '',
  doseAmount: '1',
  doseUnit: 'mg',
  route: 'oral',
  frequency: 'twice-daily',
  maxAdministrationsPerDay: '2',
  formulation: 'tablet',
  administration: 'with water',
  intendedDurationDays: '',
  indication: 'test',
  reviewDate: '',
  synthetic: 'true',
};
const lab = {
  panelId: 'LP1',
  patientId: 'P1',
  encounterId: 'E1',
  code: 'hemoglobin',
  display: 'Hemoglobin',
  value: '14',
  unit: 'g/dL',
  referenceLow: '12',
  referenceHigh: '16',
  referenceUnit: 'g/dL',
  referencePopulation: 'synthetic-adult',
  interpretation: 'within-range',
};
const physical = {
  id: 'PH1',
  patientId: 'P1',
  baselineDate: '2026-01-01',
  heightCm: '180',
  weightKg: '81',
  bmi: '25',
  synthetic: 'true',
};
const snapshots = {
  physicalProfileId: 'PH1',
  patientId: 'P1',
  date: '2026-01-01',
  heightCm: '180',
  weightKg: '81',
  bmi: '25',
};
const timeline = {
  timelineId: 'T1',
  patientId: 'P1',
  sequence: '1',
  date: '2026-01-01',
  kind: 'encounter',
  recordId: 'E1',
  encounterId: 'E1',
};
function opts(
  collection: HealthLintMedMockCsvCollection,
  schema: HealthLintMedMockCsvOptions['schema'] = 'scenario',
): HealthLintInputOptions {
  return { medmockCsv: { schema, collection } };
}
function csv(rows: readonly Record<string, string>[], delimiter: ',' | ';' | '\t' = ','): string {
  const headers = Object.keys(rows[0] ?? {});
  function escape(value: string): string {
    return value.includes(delimiter) || /["\r\n]/.test(value)
      ? `"${value.replace(/"/g, '""')}"`
      : value;
  }
  return (
    [
      headers.join(delimiter),
      ...rows.map((row) => headers.map((name) => escape(row[name] ?? '')).join(delimiter)),
    ].join('\r\n') + '\r\n'
  );
}
function rejected(
  source: unknown,
  options: HealthLintInputOptions,
  code: string,
  path?: string,
  line?: number,
): void {
  try {
    prepareHealthLintInput(source, options);
  } catch (error) {
    if (!(error instanceof HealthLintInputError)) throw error;
    assert.equal(error.code, code);
    if (path !== undefined) assert.equal(error.path, path);
    if (line !== undefined) assert.equal(error.line, line);
    return;
  }
  throw new Error('Expected input rejection.');
}
function finding(
  rows: readonly Record<string, string>[],
  options: HealthLintInputOptions,
  ruleId: string,
  path: string,
  column: string,
  line = 2,
): void {
  const report = lint.analyze(csv(rows), options);
  assert.equal(report.complete, true);
  assert.equal(report.valid, false);
  const issue = report.issues.find((item) => item.ruleId === ruleId && item.path === path);
  assert.ok(issue);
  assert.deepEqual(issue?.csvLocation, { line, column });
}

describe('MedMock typed CSV preparation', () => {
  it('keeps generic CSV unchanged and explicitly maps only when requested', () => {
    const source = csv([observation]);
    const generic = prepareHealthLintInput(source, { encoding: 'csv' });
    assert.equal(generic.format, 'generic');
    assert.deepEqual(generic.root, [observation]);
    const typed = prepareHealthLintInput(source, opts('observations'));
    assert.equal(typed.format, 'medmock');
    assert.equal(typed.encoding, 'csv');
    assert.equal(typed.shape, 'array');
    const { encounterId, ...rest } = observation;
    assert.equal(encounterId, '');
    assert.deepEqual(typed.root, [{ ...rest, value: 81.5, synthetic: true }]);
    assert.deepEqual(typed.medmockCsv, { schema: 'scenario', collection: 'observations' });
    assert.equal(typed.records[0]?.line, 2);
    assert.equal(typed.records[0]?.collection, 'observations');
    assert.equal(Object.isFrozen(typed.medmockCsv), true);
    assert.equal(Object.isFrozen(typed.records[0]?.value), true);
  });
  for (const delimiter of [',', ';', '\t'] as const) {
    it(`preserves zero, false, Unicode and leading-zero identifiers using ${JSON.stringify(delimiter)}`, () => {
      const source = '\ufeff' + csv([patient], delimiter);
      const result = prepareHealthLintInput(source, {
        ...opts('patients'),
        csvDelimiter: delimiter,
      });
      const { address, contact, ...rest } = patient;
      assert.equal(address, '');
      assert.equal(contact, '');
      assert.deepEqual(result.root, [{ ...rest, age: 0, active: false, synthetic: true }]);
      assert.equal(
        lint.analyze(source, { ...opts('patients'), csvDelimiter: delimiter }).valid,
        true,
      );
    });
  }
  it('accepts reordered exact headers and header-only exports', () => {
    const reordered = Object.fromEntries(Object.entries(observation).reverse());
    assert.deepEqual(
      prepareHealthLintInput(csv([reordered]), opts('observations')).root,
      prepareHealthLintInput(csv([observation]), opts('observations')).root,
    );
    const empty = prepareHealthLintInput(
      Object.keys(observation).join(',') + '\r\n',
      opts('observations'),
    );
    assert.equal(empty.format, 'medmock');
    assert.deepEqual(empty.root, []);
    assert.equal(
      lint.analyze(Object.keys(observation).join(',') + '\r\n', opts('observations')).valid,
      true,
    );
  });
  it('reconstructs nested JSON and preserves nested string identifiers', () => {
    const address = {
      line: ['Živa, Test'],
      city: 'Town',
      postalCode: '00123',
      country: 'Slovenia',
      countryCode: 'SI',
      synthetic: true,
    };
    const contact = {
      email: { system: 'email', value: 'test@example.invalid', use: 'home', synthetic: true },
      phone: { system: 'phone', value: '+001', use: 'mobile', synthetic: true },
      synthetic: true,
    };
    const input = prepareHealthLintInput(
      csv([{ ...patient, address: JSON.stringify(address), contact: JSON.stringify(contact) }]),
      opts('patients'),
    );
    const row = input.records[0]?.value;
    assert.ok(row && !Array.isArray(row));
    assert.deepEqual(row, { ...patient, age: 0, active: false, synthetic: true, address, contact });
    assert.equal(Object.isFrozen((row as { address: unknown }).address), true);
    const encounter = {
      id: 'E1',
      patientId: 'P1',
      type: 'outpatient',
      status: 'finished',
      startDate: '2026-01-01',
      endDate: '2026-01-01',
      reason: 'routine-review',
      reasons: '["routine-review"]',
      reasonConditionIds: '[]',
      activeConditionIds: '[]',
      symptoms: '[]',
      outcome: 'reviewed',
      synthetic: 'true',
    };
    const clinicalRow = prepareHealthLintInput(csv([encounter]), opts('encounters', 'clinical'))
      .records[0]?.value as Record<string, unknown>;
    assert.deepEqual(clinicalRow.reasons, ['routine-review']);
    assert.deepEqual(clinicalRow.symptoms, []);
    for (const reasons of ['null', '{}', '[false]', '["test",1]', '[broken'])
      rejected(
        csv([{ ...encounter, reasons }]),
        opts('encounters', 'clinical'),
        'INVALID_CSV',
        '/0/reasons',
        2,
      );
  });
  it('reconstructs flattened dose and nullable fields', () => {
    const mapped = prepareHealthLintInput(csv([medication]), opts('medications', 'clinical'));
    const row = mapped.records[0]?.value as Record<string, unknown>;
    assert.deepEqual(row.dose, {
      amount: 1,
      unit: 'mg',
      route: 'oral',
      frequency: 'twice-daily',
      maxAdministrationsPerDay: 2,
      formulation: 'tablet',
      administration: 'with water',
    });
    assert.equal(row.intendedDurationDays, null);
    assert.equal(row.reviewDate, null);
    assert.equal(Object.hasOwn(row, 'endDate'), false);
    assert.equal(Object.hasOwn(row, 'doseAmount'), false);
  });
  it('reconstructs reference interval and physical baseline', () => {
    const result = prepareHealthLintInput(csv([lab]), opts('laboratoryResults', 'clinical'))
      .records[0]?.value as Record<string, unknown>;
    assert.deepEqual(result.reference, {
      low: 12,
      high: 16,
      unit: 'g/dL',
      population: 'synthetic-adult',
    });
    assert.equal(result.value, 14);
    const profile = prepareHealthLintInput(csv([physical]), opts('physicalProfiles', 'clinical'))
      .records[0]?.value as Record<string, unknown>;
    assert.deepEqual(profile.baseline, {
      date: '2026-01-01',
      heightCm: 180,
      weightKg: 81,
      bmi: 25,
    });
    assert.equal(Object.hasOwn(profile, 'snapshots'), false);
  });
  it('preserves spreadsheet escapes by default and reverses only on explicit request', () => {
    const source = csv([{ ...patient, givenName: "'+Test" }]);
    const plain = prepareHealthLintInput(source, opts('patients')).records[0]?.value as Record<
      string,
      unknown
    >;
    const decoded = prepareHealthLintInput(source, {
      medmockCsv: { schema: 'scenario', collection: 'patients', spreadsheetSafe: true },
    }).records[0]?.value as Record<string, unknown>;
    assert.equal(plain.givenName, "'+Test");
    assert.equal(decoded.givenName, '+Test');
  });
  for (const value of ['0', '-1.25', '1e-3', '1E+3']) {
    it(`parses finite decimal ${value} without guessing string fields`, () => {
      const mapped = prepareHealthLintInput(
        csv([{ ...observation, value, id: '001' }]),
        opts('observations'),
      ).records[0]?.value as Record<string, unknown>;
      assert.equal(mapped.value, Number(value));
      assert.equal(mapped.id, '001');
    });
  }
  for (const value of [
    'NaN',
    'Infinity',
    '1e999',
    '0x10',
    '01',
    '+1',
    ' 1',
    '1 ',
    '1,2',
    '1.',
    'true',
    '1e-999',
  ]) {
    it(`rejects invalid numeric cell ${JSON.stringify(value)}`, () =>
      rejected(
        csv([{ ...observation, value }]),
        opts('observations'),
        'INVALID_CSV',
        '/0/value',
        2,
      ));
  }
  for (const active of ['TRUE', 'False', '0', '1', 'yes', ' true']) {
    it(`rejects invalid boolean cell ${active}`, () =>
      rejected(csv([{ ...patient, active }]), opts('patients'), 'INVALID_CSV', '/0/active', 2));
  }
  for (const address of ['null', '[]', '"text"', '{bad', '{"a":1,"a":2}', '{"a":1e999}']) {
    it(`rejects invalid object cell ${address}`, () =>
      rejected(csv([{ ...patient, address }]), opts('patients'), 'INVALID_CSV', '/0/address', 2));
  }
  for (const names of ['id,age', 'id,id', 'id,', 'id,synthetic']) {
    it(`rejects wrong or ambiguous header ${names}`, () =>
      rejected(names + '\r\n', opts('patients'), 'INVALID_CSV', '', 1));
  }
  it('rejects unknown columns and wrong schema even for empty tables', () => {
    rejected(csv([{ ...observation, extra: 'x' }]), opts('observations'), 'INVALID_CSV', '', 1);
    rejected(
      Object.keys(observation).join(',') + '\r\n',
      opts('observations', 'clinical'),
      'INVALID_CSV',
      '',
      1,
    );
  });
  it('rejects non-CSV input and contradictory options', () => {
    rejected([], opts('observations'), 'INVALID_OPTIONS');
    rejected(csv([observation]), { ...opts('observations'), encoding: 'json' }, 'INVALID_OPTIONS');
    rejected(csv([observation]), { ...opts('observations'), format: 'generic' }, 'INVALID_OPTIONS');
    rejected(csv([observation]), { ...opts('observations'), format: 'fhir-r4' }, 'INVALID_OPTIONS');
    rejected(csv([observation]), { encoding: 'csv', format: 'medmock' }, 'FORMAT_MISMATCH');
    rejected(csv([observation]), opts('laboratoryResults'), 'INVALID_OPTIONS');
    rejected(
      csv([observation]),
      {
        medmockCsv: {
          schema: 'other',
          collection: 'observations',
        } as unknown as HealthLintMedMockCsvOptions,
      },
      'INVALID_OPTIONS',
    );
    rejected(
      csv([observation]),
      {
        medmockCsv: {
          schema: 'scenario',
          collection: '__proto__',
        } as unknown as HealthLintMedMockCsvOptions,
      },
      'INVALID_OPTIONS',
    );
  });
  it('reports the original physical line of malformed multiline-row cells', () => {
    const source = csv([
      { ...observation, display: 'Body\r\nweight' },
      { ...observation, value: 'bad' },
    ]);
    rejected(source, opts('observations'), 'INVALID_CSV', '/1/value', 4);
  });
  it('honors configured snapshot depth for nested JSON cells', () => {
    rejected(
      csv([{ ...patient, address: '{"line":["a"]}' }]),
      { ...opts('patients'), maxDepth: 2 },
      'DEPTH_LIMIT',
    );
  });
});

describe('MedMock CSV semantic validation', () => {
  it('reuses observation terminology with row and column location', () => {
    finding(
      [{ ...observation, unit: 'invalid-unit' }],
      opts('observations'),
      'terminology.medmock-measurements',
      '/0/unit',
      'unit',
    );
    const report = lint.analyze(
      csv([{ ...observation, unit: 'invalid-unit' }]),
      opts('observations'),
    );
    assert.equal(report.ruleResults.length, 46);
    assert.deepEqual(report.medmockCsv, { schema: 'scenario', collection: 'observations' });
    assert.equal(
      lint.analyze(csv([{ ...observation, unit: 'invalid-unit' }]), { encoding: 'csv' }).valid,
      true,
    );
  });
  it('uses the declared collection even when all identifying code markers are damaged', () => {
    finding(
      [{ ...observation, codeSystem: 'invalid', code: 'invalid' }],
      opts('observations'),
      'terminology.medmock-measurements',
      '/0/code',
      'code',
    );
    finding(
      [{ ...observation, codeSystem: 'invalid', unit: '' }],
      opts('observations'),
      'completeness.medmock-records',
      '/0/unit',
      'unit',
    );
  });
  it('checks missing required typed cells without interpreting blank as zero', () =>
    finding(
      [{ ...observation, value: '' }],
      opts('observations'),
      'completeness.medmock-records',
      '/0/value',
      'value',
    ));
  it('checks conditional optional dates', () =>
    finding(
      [
        {
          id: 'E1',
          patientId: 'P1',
          type: 'outpatient',
          status: 'finished',
          startDate: '2026-01-01',
          endDate: '',
          synthetic: 'true',
        },
      ],
      opts('encounters'),
      'completeness.medmock-records',
      '/0/endDate',
      'endDate',
    ));
  it('uses existing temporal and demographic rules', () => {
    finding(
      [{ ...observation, effectiveDate: '2026-02-30' }],
      opts('observations'),
      'temporal.medmock-values',
      '/0/effectiveDate',
      'effectiveDate',
    );
    finding(
      [{ ...patient, age: '1' }],
      opts('patients'),
      'clinical.medmock-demographics',
      '/0/age',
      'age',
    );
  });
  it('detects duplicate IDs using the original row', () =>
    finding(
      [observation, observation],
      opts('observations'),
      'identity.medmock-duplicate',
      '/1/id',
      'id',
      3,
    ));
  it('detects duplicate compound identities in split tables', () => {
    finding(
      [snapshots, snapshots],
      opts('physicalSnapshots', 'clinical'),
      'identity.medmock-duplicate',
      '/1/date',
      'date',
      3,
    );
    finding(
      [lab, lab],
      opts('laboratoryResults', 'clinical'),
      'identity.medmock-duplicate',
      '/1/code',
      'code',
      3,
    );
    finding(
      [timeline, timeline],
      opts('timelineEvents', 'clinical'),
      'identity.medmock-duplicate',
      '/1/sequence',
      'sequence',
      3,
    );
    const familyEntry = {
      familyHistoryId: 'F1',
      patientId: 'P1',
      entryNumber: '1',
      relationship: 'mother',
      conditionCode: 'HK-CON-001',
      conditionDisplay: 'Hypertension',
      onsetAge: '30',
    };
    finding(
      [familyEntry, familyEntry],
      opts('familyHistoryEntries', 'clinical'),
      'identity.medmock-duplicate',
      '/1/entryNumber',
      'entryNumber',
      3,
    );
    finding(
      [{ ...familyEntry, conditionCode: 'unknown' }],
      opts('familyHistoryEntries', 'clinical'),
      'terminology.medmock-codes',
      '/0/conditionCode',
      'conditionCode',
    );
  });
  it('uses nested dose field path but original flattened column', () => {
    finding(
      [{ ...medication, doseAmount: '0' }],
      opts('medications', 'clinical'),
      'clinical.medmock-dosage',
      '/0/dose/amount',
      'doseAmount',
    );
    finding(
      [{ ...medication, doseUnit: 'kg' }],
      opts('medications', 'clinical'),
      'terminology.medmock-codes',
      '/0/dose/unit',
      'doseUnit',
    );
    finding(
      [{ ...medication, maxAdministrationsPerDay: '1' }],
      opts('medications', 'clinical'),
      'clinical.medmock-dosage',
      '/0/dose/maxAdministrationsPerDay',
      'maxAdministrationsPerDay',
    );
  });
  it('uses existing physical and laboratory checks on typed projections', () => {
    finding(
      [{ ...physical, bmi: '30' }],
      opts('physicalProfiles', 'clinical'),
      'clinical.medmock-physical',
      '/0/baseline/bmi',
      'bmi',
    );
    finding(
      [{ ...snapshots, bmi: '30' }],
      opts('physicalSnapshots', 'clinical'),
      'clinical.medmock-physical',
      '/0/bmi',
      'bmi',
    );
    finding(
      [{ ...lab, interpretation: 'high' }],
      opts('laboratoryResults', 'clinical'),
      'clinical.medmock-laboratory',
      '/0/interpretation',
      'interpretation',
    );
    finding(
      [{ ...lab, referenceUnit: 'kg' }],
      opts('laboratoryResults', 'clinical'),
      'terminology.medmock-laboratory',
      '/0/reference/unit',
      'referenceUnit',
    );
    finding(
      [{ ...lab, referenceHigh: '10' }],
      opts('laboratoryResults', 'clinical'),
      'clinical.medmock-laboratory',
      '/0/reference/high',
      'referenceHigh',
    );
  });
  it('retains the original nested JSON cell for a nested finding', () => {
    finding(
      [
        {
          ...patient,
          address:
            '{"line":[false],"city":"A","postalCode":"1","country":"SI","countryCode":"SI","synthetic":true}',
        },
      ],
      opts('patients'),
      'structure.medmock-fields',
      '/0/address/line/0',
      'address',
    );
  });
  it('uses physical starting lines of multiline records for diagnostics', () =>
    finding(
      [
        { ...observation, display: 'Body\r\nweight' },
        { ...observation, id: 'O2', unit: 'invalid-unit' },
      ],
      opts('observations'),
      'terminology.medmock-measurements',
      '/1/unit',
      'unit',
      4,
    ));
  it('does not pretend a single table is a complete clinical graph', () => {
    const report = lint.analyze(csv([observation]), opts('observations'));
    assert.equal(report.valid, true);
    assert.equal(
      report.issues.some((issue) => issue.category === 'reference'),
      false,
    );
    assert.equal(report.medmockCsv?.collection, 'observations');
  });
  it('preserves disabled rules, severity overrides, evidence and deterministic reports', () => {
    const source = csv([{ ...observation, unit: 'invalid-unit' }]);
    const options = {
      ...opts('observations'),
      includeEvidence: true,
      rules: { 'terminology.medmock-measurements': { severity: 'warning' as const } },
    };
    const before = JSON.stringify(options);
    const report = lint.analyze(source, options);
    assert.equal(report.valid, true);
    assert.equal(report.summary.warnings, 1);
    assert.equal(report.issues[0]?.expected, 'compatible terminology');
    assert.deepEqual(report.issues[0]?.csvLocation, { line: 2, column: 'unit' });
    assert.deepEqual(lint.analyze(source, options), report);
    assert.equal(JSON.stringify(options), before);
    assert.equal(
      lint.analyze(source, {
        ...opts('observations'),
        rules: { 'terminology.medmock-measurements': { enabled: false } },
      }).issues.length,
      0,
    );
  });
  it('preserves and validates optional CSV diagnostic source locations', () => {
    const issue = {
      ruleId: 'custom.csv',
      category: 'structure' as const,
      severity: 'error' as const,
      message: 'Test',
      path: '/0/id',
      csvLocation: { line: 2, column: 'id' },
    };
    assert.deepEqual(createHealthLintIssue(issue), issue);
    assert.throws(() => createHealthLintIssue({ ...issue, csvLocation: { line: 0 } }), TypeError);
    assert.throws(
      () => createHealthLintIssue({ ...issue, csvLocation: { line: 2, column: '' } }),
      TypeError,
    );
  });
});
