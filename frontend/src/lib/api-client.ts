import { env } from '@/config/env';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const AUTH_STORAGE_KEY = 'vereda_admin_token';

export function getStoredAdminToken(): string | null {
  return localStorage.getItem(AUTH_STORAGE_KEY);
}

export function setStoredAdminToken(token: string | null): void {
  if (token) {
    localStorage.setItem(AUTH_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, body, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (body && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = getStoredAdminToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${env.API_BASE_URL}${path}`, {
    ...rest,
    headers,
    body,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (auth && response.status === 401) {
      setStoredAdminToken(null);
    }
    const errPayload = data?.error;
    throw new ApiClientError(
      errPayload?.message ?? 'No se pudo completar la solicitud.',
      response.status,
      errPayload?.code ?? 'HTTP_ERROR',
      errPayload?.details
    );
  }

  return data as T;
}
