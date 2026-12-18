import { assert, describe, it } from 'vitest';
import { createHealthLint, HealthLint, HEALTHLINT_CLINICAL_RULES } from '../src/index.js';
import type { HealthLintOptions } from '../src/index.js';

const lint = new HealthLint(HEALTHLINT_CLINICAL_RULES);
const medmock: HealthLintOptions = { format: 'medmock' };
const clinical = (source: object) => ({
  synthetic: true,
  ruleVersion: '1',
  patient: { id: 'P', birthDate: '2000-02-29', referenceDate: '2024-02-29', age: 24 },
  ...source,
});
const patient = (age: number, birthDate = '2000-02-29', referenceDate = '2024-02-29') => ({
  synthetic: true,
  givenName: 'A',
  birthDate,
  referenceDate,
  age,
});
const measurements = (heightCm: number, weightKg: number, bmi: number) =>
  clinical({ physicalProfile: { baseline: { heightCm, weightKg, bmi } } });
const lab = (
  value: number,
  low: number,
  high: number,
  interpretation: string,
  unit = 'mg/L',
  referenceUnit = unit,
) =>
  clinical({
    laboratoryPanels: [
      { results: [{ value, unit, reference: { low, high, unit: referenceUnit }, interpretation }] },
    ],
  });
const medication = (
  amount: number,
  frequency: string,
  maxAdministrationsPerDay: number,
  intendedDurationDays: number | null = null,
) =>
  clinical({
    medications: [{ dose: { amount, frequency, maxAdministrationsPerDay }, intendedDurationDays }],
  });
const observation = (source: object) => ({ resourceType: 'Observation', ...source });
const condition = (status: string, source: object = {}) => ({
  resourceType: 'Condition',
  clinicalStatus: {
    coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: status }],
  },
  ...source,
});
const social = (source: object) => clinical({ socialHistory: source });
function findings(source: unknown, options?: HealthLintOptions): string[] {
  const before = JSON.stringify(source);
  const report = lint.analyze(source, options);
  assert.equal(report.summary.rulesFailed, 0);
  assert.equal(JSON.stringify(source), before);
  assert.deepEqual(lint.analyze(source, options), report);
  return report.issues.map((issue) => `${issue.ruleId}:${issue.path}`);
}
describe('Clinical consistency', () => {
  it('registers seven frozen rules after the temporal catalog', () => {
    assert.equal(HEALTHLINT_CLINICAL_RULES.length, 7);
    assert.ok(Object.isFrozen(HEALTHLINT_CLINICAL_RULES));
    const ids = createHealthLint()
      .analyze({})
      .ruleResults.map((item) => item.ruleId);
    assert.equal(ids.length, 46);
    assert.deepEqual(
      ids.slice(-15, -8),
      HEALTHLINT_CLINICAL_RULES.map((item) => item.id),
    );
  });
  it('does not infer semantics for generic data', () =>
    assert.deepEqual(findings({ age: -1, referenceDate: '2024-01-01' }), []));
  for (const [age, birthDate, referenceDate] of [
    [24, '2000-02-29', '2024-02-29'],
    [23, '2000-02-29', '2024-02-28'],
    [22, '2000-02-29', '2023-02-28'],
    [23, '2000-02-29', '2023-03-01'],
    [0, '2024-01-01', '2024-01-01'],
    [120, '1900-01-01', '2020-01-01'],
  ] as const) {
    it(`accepts age ${age} from ${birthDate} to ${referenceDate}`, () =>
      assert.deepEqual(findings(patient(age, birthDate, referenceDate)), []));
  }
  for (const age of [-1, 24.5, 121, 25, 0])
    it(`rejects inconsistent age ${age}`, () =>
      assert.deepEqual(findings(patient(age)), ['clinical.medmock-demographics:/age']));
  it('does not impose the clinical model age cap on independent MedMock patients', () =>
    assert.deepEqual(findings(patient(121, '1900-01-01', '2021-01-01')), []));
  it('applies the 120-year limit to the modeled clinical patient', () =>
    assert.deepEqual(findings(clinical({ patient: patient(121, '1900-01-01', '2021-01-01') })), [
      'clinical.medmock-demographics:/patient/age',
    ]));
  it('leaves invalid dates to temporal rules', () =>
    assert.deepEqual(findings(patient(24, '2000-02-30')), []));
  it('leaves reversed dates to temporal rules', () =>
    assert.deepEqual(findings(patient(24, '2025-01-01')), []));
  it('uses the source reference date rather than an analysis override', () =>
    assert.deepEqual(findings(patient(24), { referenceDate: '2025-01-01' }), []));
  it('preserves array indices and diagnostic evidence privacy', () => {
    const report = lint.analyze([patient(24), patient(25)], { includeEvidence: true });
    assert.equal(report.issues[0]?.recordIndex, 1);
    assert.equal(report.issues[0]?.path, '/1/age');
    assert.equal(JSON.stringify(report.issues).includes('2000-02-29'), false);
  });
  it('checks clinical dataset patient paths', () =>
    assert.deepEqual(findings({ synthetic: true, records: [clinical({ patient: patient(25) })] }), [
      'clinical.medmock-demographics:/records/0/patient/age',
    ]));
  it('checks scenario patient paths', () =>
    assert.deepEqual(findings({ synthetic: true, patients: [patient(25)] }), [
      'clinical.medmock-demographics:/patients/0/age',
    ]));
  it('accepts a correct BMI', () => assert.deepEqual(findings(measurements(180, 81, 25)), []));
  it('uses MedMock one-decimal BMI rounding', () =>
    assert.deepEqual(findings(measurements(170, 70, 24.2)), []));
  it('detects an incorrect BMI', () =>
    assert.deepEqual(findings(measurements(180, 81, 32)), [
      'clinical.medmock-physical:/physicalProfile/baseline/bmi',
    ]));
  it('rejects zero height without dividing by zero', () =>
    assert.deepEqual(findings(measurements(0, 81, 25)), [
      'clinical.medmock-physical:/physicalProfile/baseline/heightCm',
    ]));
  it('rejects negative weight', () =>
    assert.deepEqual(findings(measurements(180, -81, 25)), [
      'clinical.medmock-physical:/physicalProfile/baseline/weightKg',
    ]));
  it('rejects nonpositive BMI', () =>
    assert.deepEqual(findings(measurements(180, 81, 0)), [
      'clinical.medmock-physical:/physicalProfile/baseline/bmi',
    ]));
  const vital = (code: string, value: number, extra: object = {}) => ({
    code,
    value,
    patientId: 'P',
    encounterId: 'E',
    measurementSetId: 'M',
    measuredAt: '2024-01-01T10:00:00.000Z',
    unit: 'mmHg',
    ...extra,
  });
  for (const [systolic, diastolic, expected] of [
    [120, 80, []],
    [80, 120, ['clinical.medmock-physical:/observations/0/value']],
    [80, 80, ['clinical.medmock-physical:/observations/0/value']],
  ] as const) {
    it(`checks paired pressure ${systolic}/${diastolic}`, () =>
      assert.deepEqual(
        findings(
          clinical({
            observations: [vital('HK-OBS-002', systolic), vital('HK-OBS-003', diastolic)],
          }),
        ),
        expected,
      ));
  }
  for (const extra of [
    { patientId: 'Q' },
    { encounterId: 'F' },
    { measurementSetId: 'N' },
    { measuredAt: '2024-01-01T11:00:00.000Z' },
    { unit: 'kPa' },
  ]) {
    it(`does not compare unrelated or noncomparable pressures ${JSON.stringify(extra)}`, () =>
      assert.deepEqual(
        findings(
          clinical({ observations: [vital('HK-OBS-002', 60), vital('HK-OBS-003', 80, extra)] }),
        ),
        [],
      ));
  }
  it('skips ambiguous duplicate pressure components', () =>
    assert.deepEqual(
      findings(
        clinical({
          observations: [vital('HK-OBS-002', 60), vital('HK-OBS-002', 90), vital('HK-OBS-003', 80)],
        }),
      ),
      [],
    ));
  for (const [value, interpretation] of [
    [-1, 'low'],
    [0, 'low'],
    [2, 'within-range'],
    [4, 'within-range'],
    [6, 'within-range'],
    [7, 'high'],
  ] as const) {
    it(`accepts interval interpretation ${value} ${interpretation}`, () =>
      assert.deepEqual(findings(lab(value, 2, 6, interpretation)), []));
  }
  it('checks baseline against its same-date snapshot', () =>
    assert.deepEqual(
      findings(
        clinical({
          physicalProfile: {
            baseline: { date: '2024-01-01', heightCm: 180, weightKg: 81, bmi: 25 },
            snapshots: [{ date: '2024-01-01', heightCm: 180, weightKg: 90, bmi: 27.8 }],
          },
        }),
      ),
      [
        'clinical.medmock-physical:/physicalProfile/baseline/weightKg',
        'clinical.medmock-physical:/physicalProfile/baseline/bmi',
      ],
    ));
  it('does not compare baseline with another date', () =>
    assert.deepEqual(
      findings(
        clinical({
          physicalProfile: {
            baseline: { date: '2024-02-01', heightCm: 180, weightKg: 81, bmi: 25 },
            snapshots: [{ date: '2024-01-01', heightCm: 180, weightKg: 90, bmi: 27.8 }],
          },
        }),
      ),
      [],
    ));
  it('checks paired vital BMI without a snapshot', () =>
    assert.deepEqual(
      findings(
        clinical({
          observations: [
            vital('HK-OBS-007', 81, { unit: 'kg' }),
            vital('HK-OBS-008', 180, { unit: 'cm' }),
            vital('HK-CVIT-001', 30, { unit: 'kg/m²' }),
          ],
        }),
      ),
      ['clinical.medmock-physical:/observations/2/value'],
    ));
  it('checks vital weight against an unambiguous same-patient snapshot', () =>
    assert.deepEqual(
      findings(
        clinical({
          physicalProfile: {
            patientId: 'P',
            snapshots: [{ date: '2024-01-01', heightCm: 180, weightKg: 81, bmi: 25 }],
          },
          observations: [vital('HK-OBS-007', 90, { unit: 'kg', effectiveDate: '2024-01-01' })],
        }),
      ),
      ['clinical.medmock-physical:/observations/0/value'],
    ));
  it('does not compare vital weight to another patient snapshot', () =>
    assert.deepEqual(
      findings(
        clinical({
          physicalProfile: {
            patientId: 'Q',
            snapshots: [{ date: '2024-01-01', heightCm: 180, weightKg: 81, bmi: 25 }],
          },
          observations: [vital('HK-OBS-007', 90, { unit: 'kg', effectiveDate: '2024-01-01' })],
        }),
      ),
      [],
    ));
  const panel = (code: string, results: readonly (readonly [string, string, number])[]) =>
    clinical({
      laboratoryPanels: [
        {
          code,
          results: results.map(([analyte, unit, value]) => ({ code: analyte, unit, value })),
        },
      ],
    });
  const cbc = [
    ['rbc', '10^12/L', 5],
    ['mcv', 'fL', 90],
    ['mchc', 'g/dL', 34],
    ['hematocrit', '%', 45],
    ['hemoglobin', 'g/dL', 15.3],
    ['mch', 'pg', 30.6],
  ] as const;
  it('accepts modeled CBC correlation', () => assert.deepEqual(findings(panel('cbc', cbc)), []));
  it('detects an inconsistent derived CBC result', () =>
    assert.deepEqual(
      findings(panel('cbc', [...cbc.slice(0, 3), ['hematocrit', '%', 44], ...cbc.slice(4)])),
      ['clinical.medmock-laboratory:/laboratoryPanels/0/results/3/value'],
    ));
  it('skips missing CBC primary operands', () =>
    assert.deepEqual(findings(panel('cbc', [['hematocrit', '%', 44]])), []));
  it('skips ambiguous CBC primary operands', () =>
    assert.deepEqual(findings(panel('cbc', [...cbc, ['rbc', '10^12/L', 6]])), []));
  it('checks modeled lipid correlation at two decimals', () =>
    assert.deepEqual(
      findings(
        panel('lipids', [
          ['hdl', 'mmol/L', 1.2],
          ['ldl', 'mmol/L', 2.4],
          ['triglycerides', 'mmol/L', 1.1],
          ['total-cholesterol', 'mmol/L', 4.1],
        ]),
      ),
      [],
    ));
  it('detects incorrect modeled lipid correlation', () =>
    assert.deepEqual(
      findings(
        panel('lipids', [
          ['hdl', 'mmol/L', 1.2],
          ['ldl', 'mmol/L', 2.4],
          ['triglycerides', 'mmol/L', 1.1],
          ['total-cholesterol', 'mmol/L', 4.2],
        ]),
      ),
      ['clinical.medmock-laboratory:/laboratoryPanels/0/results/3/value'],
    ));
  it('checks modeled iron correlation at integer precision', () =>
    assert.deepEqual(
      findings(
        panel('iron', [
          ['serum-iron', 'µmol/L', 18],
          ['tibc', 'µmol/L', 60],
          ['transferrin-saturation', '%', 30],
        ]),
      ),
      [],
    ));
  it('detects incorrect modeled iron correlation', () =>
    assert.deepEqual(
      findings(
        panel('iron', [
          ['serum-iron', 'µmol/L', 18],
          ['tibc', 'µmol/L', 60],
          ['transferrin-saturation', '%', 31],
        ]),
      ),
      ['clinical.medmock-laboratory:/laboratoryPanels/0/results/2/value'],
    ));
  it('skips noncomparable units in derived panel equations', () =>
    assert.deepEqual(
      findings(
        panel('iron', [
          ['serum-iron', 'mg/L', 18],
          ['tibc', 'µmol/L', 60],
          ['transferrin-saturation', '%', 31],
        ]),
      ),
      [],
    ));
  it('does not impose a universal laboratory range', () =>
    assert.deepEqual(findings(lab(10000, 9999, 10001, 'within-range')), []));
  it('detects a low value marked high', () =>
    assert.deepEqual(findings(lab(1, 2, 6, 'high')), [
      'clinical.medmock-laboratory:/laboratoryPanels/0/results/0/interpretation',
    ]));
  it('detects an upper-bound interpretation error', () =>
    assert.deepEqual(findings(lab(6, 2, 6, 'high')), [
      'clinical.medmock-laboratory:/laboratoryPanels/0/results/0/interpretation',
    ]));
  for (const high of [2, 1])
    it(`rejects interval endpoint ${high}`, () =>
      assert.deepEqual(findings(lab(2, 2, high, 'within-range')), [
        'clinical.medmock-laboratory:/laboratoryPanels/0/results/0/reference/high',
      ]));
  it('does not compare quantities with mismatched units', () =>
    assert.deepEqual(findings(lab(7, 2, 6, 'within-range', 'mg/L', 'g/L')), []));
  for (const [amount, frequency, max, duration] of [
    [1, 'once-daily', 1, 1],
    [0.1, 'twice-daily', 2, 14],
    [1, 'as-needed', 4, null],
    [100000, 'once-daily', 1, null],
  ] as const) {
    it(`accepts internally consistent dose ${amount} ${frequency}`, () =>
      assert.deepEqual(findings(medication(amount, frequency, max, duration)), []));
  }
  it('checks dose positivity', () =>
    assert.deepEqual(findings(medication(0, 'once-daily', 1)), [
      'clinical.medmock-dosage:/medications/0/dose/amount',
    ]));
  for (const max of [0, 1, 1.5, -1])
    it(`rejects incompatible twice-daily limit ${max}`, () =>
      assert.deepEqual(findings(medication(1, 'twice-daily', max)), [
        'clinical.medmock-dosage:/medications/0/dose/maxAdministrationsPerDay',
      ]));
  for (const duration of [0, -1, 1.5])
    it(`rejects incompatible duration ${duration}`, () =>
      assert.deepEqual(findings(medication(1, 'once-daily', 1, duration)), [
        'clinical.medmock-dosage:/medications/0/intendedDurationDays',
      ]));
  it('accepts never-smoker zero exposure', () =>
    assert.deepEqual(
      findings(
        social({
          smokingStatus: 'never',
          cigarettesPerDay: 0,
          smokingYears: 0,
          packYears: 0,
          historicalCigarettesPerDay: 0,
          smokingStartedDate: null,
          smokingStoppedDate: null,
        }),
      ),
      [],
    ));
  it('detects inconsistent never-smoker intensity', () =>
    assert.deepEqual(findings(social({ smokingStatus: 'never', cigarettesPerDay: 1 })), [
      'clinical.medmock-social-history:/socialHistory/cigarettesPerDay',
    ]));
  it('checks current smoker intensity', () =>
    assert.deepEqual(findings(social({ smokingStatus: 'current', cigarettesPerDay: 0 })), [
      'clinical.medmock-social-history:/socialHistory/cigarettesPerDay',
    ]));
  it('checks historical intensity in current smokers', () =>
    assert.deepEqual(
      findings(
        social({ smokingStatus: 'current', cigarettesPerDay: 10, historicalCigarettesPerDay: 5 }),
      ),
      ['clinical.medmock-social-history:/socialHistory/historicalCigarettesPerDay'],
    ));
  it('requires a former smoker stop date when explicitly null', () =>
    assert.deepEqual(findings(social({ smokingStatus: 'former', smokingStoppedDate: null })), [
      'clinical.medmock-social-history:/socialHistory/smokingStoppedDate',
    ]));
  it('checks exposure duration and pack-years', () =>
    assert.deepEqual(
      findings(
        social({
          smokingStatus: 'former',
          cigarettesPerDay: 0,
          historicalCigarettesPerDay: 20,
          smokingStartedDate: '2010-01-01',
          smokingStoppedDate: '2020-01-01',
          smokingYears: 9,
          packYears: 9,
        }),
      ),
      [
        'clinical.medmock-social-history:/socialHistory/smokingYears',
        'clinical.medmock-social-history:/socialHistory/packYears',
      ],
    ));
  it('accepts correct former smoker exposure', () =>
    assert.deepEqual(
      findings(
        social({
          smokingStatus: 'former',
          cigarettesPerDay: 0,
          historicalCigarettesPerDay: 20,
          smokingStartedDate: '2010-01-01',
          smokingStoppedDate: '2020-01-01',
          smokingYears: 10,
          packYears: 10,
        }),
      ),
      [],
    ));
  it('does not invent missing historical exposure', () =>
    assert.deepEqual(
      findings(
        social({
          smokingStatus: 'former',
          cigarettesPerDay: 0,
          smokingStartedDate: '2010-01-01',
          smokingStoppedDate: '2020-01-01',
          smokingYears: 10,
          packYears: 3,
        }),
      ),
      [],
    ));
  it('leaves arbitrary nested nonclinical data alone', () =>
    assert.deepEqual(
      findings(
        clinical({
          metadata: { age: -1, birthDate: '2024-01-01', heightCm: 0, dose: { amount: 0 } },
        }),
      ),
      [],
    ));
  it('handles malformed recognized containers without failure', () =>
    assert.deepEqual(
      findings(
        clinical({
          physicalProfile: null,
          laboratoryPanels: [null],
          medications: [false],
          socialHistory: [],
        }),
        medmock,
      ),
      [],
    ));
  for (const value of [0, false, ''])
    it(`preserves primitive value ${JSON.stringify(value)}`, () =>
      assert.deepEqual(findings(observation({ valueBoolean: value })), []));
  it('accepts an absent reason without value', () =>
    assert.deepEqual(findings(observation({ dataAbsentReason: { text: 'unknown' } })), []));
  it('rejects value and absent reason', () =>
    assert.deepEqual(
      findings(observation({ valueBoolean: false, dataAbsentReason: { text: 'unknown' } })),
      ['clinical.fhir-observation:/dataAbsentReason'],
    ));
  it('rejects multiple value choices', () =>
    assert.deepEqual(findings(observation({ valueInteger: 0, valueString: 'test' })), [
      'clinical.fhir-observation:/valueInteger',
    ]));
  it('counts primitive extension-only choices', () =>
    assert.deepEqual(
      findings(
        observation({
          _valueString: { extension: [{ url: 'urn:test', valueString: 'x' }] },
          valueBoolean: false,
        }),
      ),
      ['clinical.fhir-observation:/valueBoolean'],
    ));
  it('does not count the same choice twice', () =>
    assert.deepEqual(
      findings(
        observation({ valueString: 'x', _valueString: { extension: [{ url: 'urn:test' }] } }),
      ),
      [],
    ));
  it('checks component value/absence independently', () =>
    assert.deepEqual(
      findings(
        observation({
          valueInteger: 1,
          component: [{ valueInteger: 0, dataAbsentReason: { text: 'unknown' } }],
        }),
      ),
      ['clinical.fhir-observation:/component/0/dataAbsentReason'],
    ));
  it('permits separate component absence', () =>
    assert.deepEqual(
      findings(
        observation({ valueInteger: 1, component: [{ dataAbsentReason: { text: 'unknown' } }] }),
      ),
      [],
    ));
  it('checks nested Bundle resource paths', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Bundle',
        entry: [
          { resource: observation({ valueInteger: 1, dataAbsentReason: { text: 'unknown' } }) },
        ],
      }),
      ['clinical.fhir-observation:/entry/0/resource/dataAbsentReason'],
    ));
  it('checks contained resources', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Patient',
        contained: [observation({ valueInteger: 1, dataAbsentReason: { text: 'unknown' } })],
      }),
      ['clinical.fhir-observation:/contained/0/dataAbsentReason'],
    ));
  it('ignores arbitrary objects mimicking resources outside resource locations', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Patient',
        extension: [
          { resource: observation({ valueInteger: 1, dataAbsentReason: { text: 'unknown' } }) },
        ],
      }),
      [],
    ));
  for (const status of ['inactive', 'resolved', 'remission'])
    it(`accepts abatement with ${status}`, () =>
      assert.deepEqual(findings(condition(status, { abatementDateTime: '2024' })), []));
  for (const status of ['active', 'recurrence', 'relapse'])
    it(`rejects abatement with ${status}`, () =>
      assert.deepEqual(findings(condition(status, { abatementDateTime: '2024' })), [
        'clinical.fhir-condition:/clinicalStatus',
      ]));
  it('requires clinical status when abatement is present', () =>
    assert.deepEqual(findings({ resourceType: 'Condition', abatementString: 'recovered' }), [
      'clinical.fhir-condition:/clinicalStatus',
    ]));
  it('accepts a condition without abatement', () =>
    assert.deepEqual(findings(condition('active')), []));
  it('rejects clinical status on an entered-in-error condition', () =>
    assert.deepEqual(
      findings(
        condition('active', {
          verificationStatus: {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
                code: 'entered-in-error',
              },
            ],
          },
        }),
      ),
      ['clinical.fhir-condition:/clinicalStatus'],
    ));
  it('allows entered-in-error condition with no clinical status', () =>
    assert.deepEqual(
      findings({
        resourceType: 'Condition',
        verificationStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
              code: 'entered-in-error',
            },
          ],
        },
      }),
      [],
    ));
  it('supports disabling rules', () =>
    assert.deepEqual(
      findings(patient(25), { rules: { 'clinical.medmock-demographics': { enabled: false } } }),
      [],
    ));
  it('supports severity and evidence overrides', () => {
    const report = lint.analyze(patient(25), {
      includeEvidence: true,
      rules: { 'clinical.medmock-demographics': { severity: 'warning' } },
    });
    assert.equal(report.valid, true);
    assert.equal(report.issues[0]?.severity, 'warning');
    assert.ok(report.issues[0]?.expected);
    assert.equal(JSON.stringify(report.issues).includes('2000-02-29'), false);
  });
  it('isolates invalid rule configuration', () => {
    const report = lint.analyze(patient(24), {
      rules: { 'clinical.medmock-demographics': { options: { unknown: true } } },
    });
    assert.equal(report.summary.rulesFailed, 1);
    assert.equal(report.complete, false);
  });
});
