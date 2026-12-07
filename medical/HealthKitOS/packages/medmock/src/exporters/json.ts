import type { ScenarioDataset } from '../models/scenario.js';

export interface JSONExportOptions {
  pretty?: boolean;
}

export function exportJSON(dataset: ScenarioDataset, options: JSONExportOptions = {}): string {
  const pretty = options.pretty ?? true;

  if (typeof pretty !== 'boolean') {
    throw new TypeError('pretty must be a boolean.');
  }

  return JSON.stringify(dataset, null, pretty ? 2 : 0);
}
