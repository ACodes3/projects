# MedMock Locale Datasets

## Specification

- Version: 1.0.0
- Format: JSON
- Encoding: UTF-8

## Supported Locales

| Identifier | Language  |
| ---------- | --------- |
| en         | English   |
| sl         | Slovenian |

## Canonical Dataset Location

    packages/medmock/src/locales/

These JSON files are the canonical datasets for
HealthKitOS language implementations.

## Structure

Each locale dataset contains:

- givenNames: an array of non-empty strings.
- familyNames: an array of non-empty strings.

Both arrays must contain at least one entry.

## Selection

Names are selected using the HealthKitOS seeded
random generator.

Array ordering is significant for reproducibility.

Changes to existing entries or their ordering
may affect seeded generation results.

## Default Locale

The default locale is en.

Unsupported locale identifiers must be rejected.

## Adding Locales

1. Create a UTF-8 JSON dataset.
2. Follow the existing dataset structure.
3. Register the locale identifier.
4. Update supported locale types.
5. Add automated tests.
6. Update documentation.

## Privacy

Datasets must not contain actual patient records.

Names are independent sample values and are not
intended to represent identifiable individuals.

Generated names may coincidentally match real
people.

## Compatibility

Future programming language implementations
should reuse the canonical JSON datasets.

Dataset versions and ordering must be considered
when reproducing synthetic records.
