# Mulberry32 Random Generator

## Specification

- Specification version: 1.0.0
- Algorithm: Mulberry32
- State size: 32 bits
- Seed size: 32 bits
- Status: Implemented in TypeScript

## Purpose

Provide deterministic pseudorandom number generation
across HealthKitOS language implementations.

## Seed

The seed must be an unsigned 32-bit integer between
0 and 4294967295, inclusive.

The initial internal state equals the seed.

## Arithmetic

All integer operations use unsigned 32-bit arithmetic.

Addition and multiplication wrap modulo 2^32.

Right shifts are logical unsigned shifts.

## Algorithm

    state = uint32(state + 0x6D2B79F5)
    value = state

    value = uint32(
        (value XOR (value >>> 15)) * (value OR 1)
    )

    value = value XOR uint32(
        value + uint32(
            (value XOR (value >>> 7)) * (value OR 61)
        )
    )

    return uint32(value XOR (value >>> 14))

## Floating-Point Output

Divide the generated unsigned integer by 4294967296.

The result belongs to the interval [0, 1).

## Reset Behavior

Resetting the generator restores the initial seed
as its internal state.

## Reproducibility

Every supported language must produce identical
unsigned integer sequences for identical seeds.

Implementations must pass the shared reference
test vectors in:

    specs/test-vectors/mulberry32.json

## Security

Mulberry32 is not cryptographically secure.

It must not be used for authentication, encryption,
security tokens, or real patient identifiers.

## Compatibility

Changes affecting generated sequences must be treated
as breaking reproducibility changes.

Implementations must document the algorithm version
they support.
