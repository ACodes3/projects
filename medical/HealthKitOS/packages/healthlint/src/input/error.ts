import type { HealthLintInputErrorCode } from '../types/input.js';

export class HealthLintInputError extends Error {
  constructor(
    readonly code: HealthLintInputErrorCode,
    message: string,
    readonly path = '',
    readonly line?: number,
  ) {
    super(message);
    this.name = 'HealthLintInputError';
  }
}
