export type ErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_CONFIG'
  | 'NOTION_UNAUTHORIZED'
  | 'NOTION_RATE_LIMITED'
  | 'NOTION_API_ERROR'
  | 'SCHEMA_MISMATCH'
  | 'TASK_NOT_FOUND';

export class AppError extends Error {
  public constructor(
    public readonly code: ErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unknown error occurred.';
}
