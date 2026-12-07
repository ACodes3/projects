# Synthetic Identifier Generation

## Specification

- Version: 1.0.0
- Random generator: Mulberry32
- Intended use: Synthetic healthcare test data

## UUID Generation

1. Generate four consecutive unsigned 32-bit integers.
2. Convert each integer into eight lowercase hexadecimal
   characters, padding with leading zeros.
3. Concatenate the four hexadecimal strings.
4. Set the UUID version nibble at index 12 to 4.
5. Set the variant nibble at index 16 using:

       variant = (nibble AND 3) OR 8

6. Format the result using the 8-4-4-4-12 layout.

Character indices are zero-based.

### Reference Output

With a fresh generator initialized using seed 42:

    99e1ef7c-72c3-4b8a-9a3b-32c0ab73b0ad

## Prefixed Identifiers

### Parameters

- Prefix: 1 to 16 ASCII letters.
- Suffix length: integer between 1 and 64.
- Default suffix length: 12.

Validate all parameters before consuming random values.

Normalize the prefix to uppercase.

For each suffix character, generate an integer between
0 and 15, inclusive, using one unsigned 32-bit output
modulo 16.

Convert each integer to an uppercase hexadecimal
character.

Join the prefix and generated suffix with a hyphen.

### Reference Output

With a fresh generator initialized using seed 42
and prefix PAT:

    PAT-CA0DA341E193

## Reproducibility

Identical seeds and sequences of method calls must
produce identical identifiers across implementations.

## Security and Uniqueness

These identifiers are deterministic and are intended
exclusively for synthetic data generation.

They are not cryptographically secure and must not
be used as authentication tokens or real patient
identifiers.

Global uniqueness is not guaranteed.

Applications requiring unique fixture identifiers
must enforce uniqueness separately.
