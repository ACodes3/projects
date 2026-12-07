# Synthetic Address Generation

## Specification

- Version: 1.0.0
- Encoding: UTF-8
- Random generator: Mulberry32

## Address Model

Each generated address contains:

- line: array of address lines.
- city: fictional city name.
- postalCode: placeholder postal code.
- country: localized country name.
- countryCode: two-letter country code.
- synthetic: true.

## Supported Locales

| Locale | Country        | Country Code |
| ------ | -------------- | ------------ |
| en     | United Kingdom | GB           |
| sl     | Slovenia       | SI           |

## Generation Algorithm

1. Select a street name from the locale dataset.
2. Generate an integer between 1 and 200.
3. Select a city name from the locale dataset.
4. Format the street line using locale-specific rules.
5. Assign the locale's country and country code.
6. Assign the placeholder postal code.
7. Mark the address as synthetic.

The order of random operations is significant.

## Address Formatting

English:

    houseNumber streetName

Slovenian:

    streetName houseNumber

## Patient Integration

Patient addresses are optional.

The includeAddress option defaults to false.

Address generation occurs after basic patient
demographic generation.

When disabled, no additional random values
are consumed.

## Privacy

Street names and cities are synthetic labels.

Postal codes use the non-deliverable placeholder:

    TEST-0000

Generated addresses are not verified real addresses
and must not be used for correspondence.

## Limitations

These addresses are intended for software testing,
not postal validation or geographic analysis.

Country-specific postal validation may reject
the generated placeholder postal codes.

## Compatibility

Future HealthKitOS implementations should reuse
the canonical locale JSON datasets and preserve
the generation order.
