# HealthKitOS

> Build better healthcare software.

HealthKitOS is an open-source, modular developer toolkit
for healthcare software development, testing, synthetic
data generation, and data quality validation.

## Packages

| Package                 | Description               | Status  |
| ----------------------- | ------------------------- | ------- |
| @healthkitos/core       | Shared utilities          | Planned |
| @healthkitos/medmock    | Synthetic healthcare data | Planned |
| @healthkitos/fhir-faker | Synthetic FHIR resources  | Planned |
| @healthkitos/healthlint | Healthcare data linting   | Planned |

## Features

- TypeScript-first
- Privacy-first
- Offline-capable
- Deterministic data generation
- Modular architecture
- No mandatory external APIs
- Future multi-language support

## Development

### Requirements

- Node.js 22 or newer
- pnpm

### Installation

    pnpm install

### Commands

    pnpm build
    pnpm test
    pnpm typecheck
    pnpm format

## Roadmap

- [x] Project initialization
- [x] TypeScript workspace
- [ ] Core utilities
- [ ] MedMock
- [ ] FHIR Faker
- [ ] HealthLint
- [ ] Interactive playground
- [ ] Additional programming languages

## Disclaimer

HealthKitOS is intended for software development and
testing purposes only.

Generated data is synthetic and must not be used for
clinical decision-making. HealthKitOS does not certify
clinical accuracy or regulatory compliance.

## License

MIT
