import type { Locale } from '../locales/types.js';

export type { Locale } from '../locales/types.js';

export interface MedMockOptions {
  seed: number;
  locale?: Locale;
  referenceDate: string;
}
