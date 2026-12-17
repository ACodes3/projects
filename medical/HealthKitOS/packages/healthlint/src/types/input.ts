import type { HealthLintEncoding, HealthLintFormat } from './options.js';

export type HealthLintResolvedFormat = Exclude<HealthLintFormat, 'auto'>;
export type HealthLintInputShape = 'record' | 'array' | 'bundle' | 'clinical-dataset' | 'scenario';
export type HealthLintJsonValue =
  null | boolean | number | string | HealthLintJsonObject | readonly HealthLintJsonValue[];
export interface HealthLintJsonObject {
  readonly [key: string]: HealthLintJsonValue;
}
export type HealthLintMedMockCsvCollection =
  | 'patients'
  | 'encounters'
  | 'conditions'
  | 'allergies'
  | 'medications'
  | 'observations'
  | 'physicalProfiles'
  | 'physicalSnapshots'
  | 'laboratoryPanels'
  | 'laboratoryResults'
  | 'procedures'
  | 'immunizations'
  | 'familyHistory'
  | 'familyHistoryEntries'
  | 'socialHistory'
  | 'clinicalNotes'
  | 'timelines'
  | 'timelineEvents';
export interface HealthLintMedMockCsvOptions {
  readonly schema: 'scenario' | 'clinical';
  readonly collection: HealthLintMedMockCsvCollection;
  /** Reverse the MedMock spreadsheet-safe text escape only when explicitly requested. */
  readonly spreadsheetSafe?: boolean;
}
export interface HealthLintInputOptions {
  format?: HealthLintFormat;
  encoding?: HealthLintEncoding;
  csvDelimiter?: ',' | ';' | '\t';
  maxDepth?: number;
  medmockCsv?: HealthLintMedMockCsvOptions;
}
export interface HealthLintInputRecord {
  readonly value: HealthLintJsonValue;
  readonly path: string;
  readonly line?: number;
  readonly collection?: string;
}
export interface HealthLintPreparedInput {
  readonly format: HealthLintResolvedFormat;
  readonly encoding: HealthLintEncoding | 'object';
  readonly shape: HealthLintInputShape;
  readonly medmockCsv?: Readonly<HealthLintMedMockCsvOptions>;
  readonly root: HealthLintJsonObject | readonly HealthLintJsonValue[];
  readonly records: readonly HealthLintInputRecord[];
}
export type HealthLintInputErrorCode =
  | 'INVALID_OPTIONS'
  | 'INVALID_JSON'
  | 'INVALID_NDJSON'
  | 'INVALID_CSV'
  | 'INVALID_VALUE'
  | 'INVALID_ROOT'
  | 'UNKNOWN_ENCODING'
  | 'AMBIGUOUS_FORMAT'
  | 'FORMAT_MISMATCH'
  | 'DEPTH_LIMIT';
