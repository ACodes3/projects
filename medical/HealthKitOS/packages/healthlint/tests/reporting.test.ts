import { assert, describe, it } from 'vitest';
import {
  exportHealthLintCSV,
  exportHealthLintJSON,
  exportHealthLintMarkdown,
  exportHealthLintText,
} from '../src/index.js';
import type { HealthLintReport } from '../src/index.js';

const report: HealthLintReport = {
  version: '0.0.1',
  format: 'generic',
  valid: false,
  complete: false,
  score: null,
  summary: {
    records: 1,
    errors: 1,
    warnings: 0,
    information: 0,
    rulesExecuted: 1,
    rulesSkipped: 0,
    rulesFailed: 1,
  },
  issues: [
    {
      ruleId: 'test.issue',
      category: 'structure',
      severity: 'error',
      message: '=SUM(1,2)\n<script>"é"</script>',
      path: '',
      recordIndex: 0,
      csvLocation: { line: 2, column: 'name' },
      actual: 'private-evidence',
    },
  ],
  ruleResults: [
    { ruleId: 'test.issue', status: 'executed', issueCount: 1 },
    { ruleId: 'test.failed', status: 'failed', issueCount: 0, reason: 'rule-evaluation-failed' },
  ],
  metrics: { structure: { applicableChecks: 1, passedChecks: 0, score: null } },
};

describe('HealthLint report exports', () => {
  it('round-trips the complete report', () => {
    assert.deepEqual(JSON.parse(exportHealthLintJSON(report)), report);
    assert.equal(exportHealthLintJSON(report, { pretty: false }), JSON.stringify(report));
  });
  it('quotes CSV and protects formula-like strings by default', () => {
    const csv = exportHealthLintCSV(report);
    assert.include(csv, `"'=SUM(1,2)\n<script>""é""</script>"`);
    assert.include(csv, ',,0,,,2,name,\r\n');
    assert.notInclude(csv, 'private-evidence');
  });
  it('supports alternate delimiters and raw mode', () => {
    assert.include(
      exportHealthLintCSV(report, { delimiter: ';', spreadsheetSafe: false }),
      '"=SUM',
    );
    assert.include(exportHealthLintCSV(report, { delimiter: '\t' }), 'ruleId\tseverity');
  });
  it('emits a header for empty diagnostics', () => {
    assert.equal(exportHealthLintCSV({ ...report, issues: [] }).split('\r\n').length, 2);
  });
  it('preserves incomplete execution and unavailable scores in text', () => {
    const text = exportHealthLintText(report);
    assert.include(text, 'Complete: false');
    assert.include(text, 'Score: N/A');
    assert.include(text, 'test.failed: failed');
    assert.include(text, 'CSV line 2, column name');
    assert.notInclude(text, 'private-evidence');
  });
  it('escapes Markdown markup and excludes evidence', () => {
    const markdown = exportHealthLintMarkdown(report);
    assert.include(markdown, '# HealthLint report');
    assert.notInclude(markdown, '<script>');
    assert.include(markdown, '&#60;script&#62;');
    assert.notInclude(markdown, 'private-evidence');
  });
  it('is deterministic and does not mutate the report', () => {
    const before = JSON.stringify(report);
    for (const exporter of [
      exportHealthLintJSON,
      exportHealthLintCSV,
      exportHealthLintText,
      exportHealthLintMarkdown,
    ]) {
      assert.equal(exporter(report), exporter(report));
    }
    assert.equal(JSON.stringify(report), before);
  });
});
