import type { DataLayerError, DataLayerSuccess } from '../types/errors';

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

export const handleError = (error: unknown): DataLayerError => {
  const fields: Record<string, unknown> =
    typeof error === 'object' && error !== null ? { ...error } : {};
  // An Error's message isn't enumerable, so the spread above misses it.
  const message = error instanceof Error ? error.message : fields.message;

  return {
    success: false,
    error: {
      code: readString(fields.code) ?? 'UNKNOWN_ERROR',
      message: readString(message) ?? 'An unknown error occurred',
      details: fields.details || error
    }
  };
};

export const handleSuccess = <T>(data: T): DataLayerSuccess<T> => {
  return {
    success: true,
    data
  };
};
