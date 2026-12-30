export class ServiceUnavailableError extends Error {
  readonly status = 503;
  readonly code = 'service_unavailable';

  constructor(message = 'Shelf data is temporarily unavailable. Try again in a moment.') {
    super(message);
    this.name = 'ServiceUnavailableError';
  }
}

export function isHttpError(
  err: unknown,
): err is Error & { status: number; code?: string } {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number',
  );
}