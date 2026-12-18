import { HEALTHLINT_CATEGORIES } from '../types/diagnostic.js';
import type { HealthLintReport } from '../types/report.js';

export interface HealthLintJsonExportOptions {
  pretty?: boolean;
}

export interface HealthLintCsvExportOptions {
  delimiter?: ',' | ';' | '\t';
  spreadsheetSafe?: boolean;
}

/** Serialize the complete report, including any evidence already present. */
export function exportHealthLintJSON(
  report: Readonly<HealthLintReport>,
  options: Readonly<HealthLintJsonExportOptions> = {},
): string {
  if (options.pretty !== undefined && typeof options.pretty !== 'boolean') {
    throw new TypeError('Invalid HealthLint JSON export option.');
  }
  return JSON.stringify(report, null, options.pretty === false ? 0 : 2);
}

/** Export diagnostics as a flat table; summary and execution metadata remain in JSON. */
export function exportHealthLintCSV(
  report: Readonly<HealthLintReport>,
  options: Readonly<HealthLintCsvExportOptions> = {},
): string {
  const delimiter = options.delimiter ?? ',';
  if (![',', ';', '\t'].includes(delimiter)) {
    throw new TypeError('Invalid HealthLint CSV delimiter.');
  }
  if (options.spreadsheetSafe !== undefined && typeof options.spreadsheetSafe !== 'boolean') {
    throw new TypeError('Invalid HealthLint CSV spreadsheet safety option.');
  }
  function cell(value: string | number | undefined): string {
    let text = value === undefined ? '' : String(value);
    if (
      options.spreadsheetSafe !== false &&
      typeof value === 'string' &&
      (/^\s*[=+\-@]/.test(text) || /^\s*[\t\r\n]/.test(text))
    ) {
      text = `'${text}`;
    }
    return text.includes(delimiter) || /["\r\n]/.test(text)
      ? `"${text.replaceAll('"', '""')}"`
      : text;
  }
  const rows = [
    [
      'ruleId',
      'severity',
      'category',
      'message',
      'path',
      'recordIndex',
      'recordId',
      'resourceType',
      'csvLine',
      'csvColumn',
      'suggestion',
    ].join(delimiter),
  ];
  for (const issue of report.issues) {
    rows.push(
      [
        issue.ruleId,
        issue.severity,
        issue.category,
        issue.message,
        issue.path,
        issue.recordIndex,
        issue.recordId,
        issue.resourceType,
        issue.csvLocation?.line,
        issue.csvLocation?.column,
        issue.suggestion,
      ]
        .map(cell)
        .join(delimiter),
    );
  }
  return `${rows.join('\r\n')}\r\n`;
}

function singleLine(value: string): string {
  return value.replaceAll('\r', '\\r').replaceAll('\n', '\\n').replaceAll('\t', '\\t');
}

function reportLines(report: Readonly<HealthLintReport>): string[] {
  const { summary } = report;
  const lines = [
    `Version: ${report.version}`,
    `Format: ${report.format}`,
    `Valid: ${report.valid}`,
    `Complete: ${report.complete}`,
    `Score: ${report.score ?? 'N/A'}`,
    `Records: ${summary.records}`,
    `Errors: ${summary.errors}; warnings: ${summary.warnings}; information: ${summary.information}`,
    `Rules executed: ${summary.rulesExecuted}; skipped: ${summary.rulesSkipped}; failed: ${summary.rulesFailed}`,
  ];
  if (report.medmockCsv) {
    lines.push(`MedMock CSV: ${report.medmockCsv.schema}/${report.medmockCsv.collection}`);
  }
  for (const category of HEALTHLINT_CATEGORIES) {
    const metric = report.metrics[category];
    if (metric) {
      lines.push(
        `${category}: ${metric.passedChecks}/${metric.applicableChecks} checks passed; score: ${metric.score ?? 'N/A'}`,
      );
    }
  }
  return lines;
}

function issueLines(report: Readonly<HealthLintReport>): string[] {
  return report.issues.map((issue) => {
    const location = issue.csvLocation
      ? `; CSV line ${issue.csvLocation.line}${issue.csvLocation.column === undefined ? '' : `, column ${issue.csvLocation.column}`}`
      : '';
    return singleLine(
      `[${issue.severity}] ${issue.ruleId} (${issue.path === '' ? 'root' : issue.path}${location}): ${issue.message}${issue.suggestion === undefined ? '' : `; suggestion: ${issue.suggestion}`}`,
    );
  });
}

function executionLines(report: Readonly<HealthLintReport>): string[] {
  return report.ruleResults.map((result) =>
    singleLine(
      `${result.ruleId}: ${result.status}; findings: ${result.issueCount}${result.reason === undefined ? '' : `; reason: ${result.reason}`}`,
    ),
  );
}

/** Human-readable summary, diagnostics and rule execution status. */
export function exportHealthLintText(report: Readonly<HealthLintReport>): string {
  return [
    'HealthLint report',
    ...reportLines(report),
    '',
    'Diagnostics',
    ...issueLines(report),
    '',
    'Rule execution',
    ...executionLines(report),
  ].join('\n');
}

function markdownText(value: string): string {
  return singleLine(value).replace(
    /[&<>\\`*_{}[\]()#+.!|~-]/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );
}

/** Markdown with diagnostic text escaped rather than interpreted as markup. */
export function exportHealthLintMarkdown(report: Readonly<HealthLintReport>): string {
  const bullets = (lines: string[]) => lines.map((line) => `- ${markdownText(line)}`);
  return [
    '# HealthLint report',
    '',
    ...bullets(reportLines(report)),
    '',
    '## Diagnostics',
    '',
    ...bullets(issueLines(report)),
    '',
    '## Rule execution',
    '',
    ...bullets(executionLines(report)),
  ].join('\n');
}
