import en from './en.json' with { type: 'json' };
import sl from './sl.json' with { type: 'json' };

import type { Locale, LocaleDataset } from './types.js';

export const SUPPORTED_LOCALES = ['en', 'sl'] as const;

function validateLocale(dataset: typeof en): LocaleDataset {
  const { address } = dataset;

  const { countryCode, houseNumberPosition } = address;

  if (countryCode !== 'GB' && countryCode !== 'SI') {
    throw new RangeError('Invalid country code.');
  }

  if (houseNumberPosition !== 'before' && houseNumberPosition !== 'after') {
    throw new RangeError('Invalid house number position.');
  }

  return {
    ...dataset,
    address: {
      ...address,
      countryCode,
      houseNumberPosition,
    },
  };
}

const locales: Record<Locale, LocaleDataset> = {
  en: validateLocale(en),
  sl: validateLocale(sl),
};

export function getLocale(locale: Locale): LocaleDataset {
  switch (locale) {
    case 'en':
    case 'sl':
      return locales[locale];

    default:
      throw new RangeError(`Unsupported locale: ${locale}`);
  }
}

export type { Locale, LocaleDataset, AddressDataset } from './types.js';
