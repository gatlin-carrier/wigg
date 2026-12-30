import { describe, it, expect } from 'vitest';
import { handleError } from '../errorHandler';

describe('handleError', () => {
  it('keeps the code, message and details of a database error', () => {
    const response = handleError({ code: '23505', message: 'duplicate key', details: 'Key already exists' });

    expect(response.error).toEqual({ code: '23505', message: 'duplicate key', details: 'Key already exists' });
  });

  it('keeps the message of a thrown Error', () => {
    expect(handleError(new TypeError('Failed to fetch')).error.message).toBe('Failed to fetch');
  });

  it.each([null, undefined, 'offline', 42])('survives something thrown that is not an error: %s', (thrown) => {
    expect(handleError(thrown).error).toMatchObject({
      code: 'UNKNOWN_ERROR',
      message: 'An unknown error occurred',
    });
  });
});
