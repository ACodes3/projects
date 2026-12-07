import type { RandomGenerator } from '@healthkitos/core';

import type { AddressDataset } from '../locales/types.js';
import type { Address } from '../models/address.js';

export function generateAddress(random: RandomGenerator, dataset: AddressDataset): Address {
  const street = random.pick(dataset.streetNames);
  const houseNumber = random.integer(1, 200);
  const city = random.pick(dataset.cities);

  const streetLine =
    dataset.houseNumberPosition === 'before'
      ? `${houseNumber} ${street}`
      : `${street} ${houseNumber}`;

  return {
    line: [streetLine],
    city,
    postalCode: dataset.postalCode,
    country: dataset.country,
    countryCode: dataset.countryCode,
    synthetic: true,
  };
}
