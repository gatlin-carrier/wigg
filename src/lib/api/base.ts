export interface ApiSuccess<T> {
  success: true;
  data: T;
  error: null;
}

export interface ApiFailure {
  success: false;
  data: null;
  error: {
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export function createApiResponse<T>(data: T): ApiSuccess<T> {
  return {
    success: true,
    data: data,
    error: null
  };
}

export function createApiError(message: string): ApiFailure {
  return {
    success: false,
    data: null,
    error: {
      message: message
    }
  };
}
