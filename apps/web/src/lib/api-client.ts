export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: BodyInit | Record<string, unknown> | null;
  skipAuthRefresh?: boolean;
}

const AUTH_NO_REFRESH_PATHS = new Set([
  '/api/auth/refresh',
  '/api/auth/request-otp',
  '/api/auth/verify-otp',
  '/api/auth/logout',
]);

let inFlightRefresh: Promise<boolean> | null = null;

async function refreshAccessTokenOnce(): Promise<boolean> {
  if (!inFlightRefresh) {
    inFlightRefresh = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        inFlightRefresh = null;
      });
  }
  return inFlightRefresh;
}

function normalizeBody(
  body: ApiFetchOptions['body'],
  headers: Headers,
): BodyInit | null | undefined {
  if (body === undefined || body === null) {
    return body;
  }
  if (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  ) {
    return body as BodyInit;
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return JSON.stringify(body);
}

async function parseErrorResponse(res: Response): Promise<ApiClientError> {
  try {
    const payload = (await res.json()) as ApiErrorPayload;
    const code = payload.error?.code ?? 'REQUEST_FAILED';
    const message = payload.error?.message ?? res.statusText ?? 'Request failed';
    return new ApiClientError(res.status, code, message, payload.error?.details);
  } catch {
    return new ApiClientError(res.status, 'REQUEST_FAILED', res.statusText || 'Request failed');
  }
}

async function executeFetch(path: string, options: ApiFetchOptions): Promise<Response> {
  const headers = new Headers(options.headers);
  const body = normalizeBody(options.body, headers);

  return fetch(path, {
    ...options,
    headers,
    body,
    credentials: 'include',
  });
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const canRefresh = !options.skipAuthRefresh && !AUTH_NO_REFRESH_PATHS.has(path);

  let response = await executeFetch(path, options);

  if (response.status === 401 && canRefresh) {
    const refreshed = await refreshAccessTokenOnce();
    if (refreshed) {
      response = await executeFetch(path, options);
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
