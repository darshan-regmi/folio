import Constants from 'expo-constants';
import { Platform } from 'react-native';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code = 'http_error', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type TokenProvider = (forceRefresh: boolean) => Promise<string | null>;

let tokenProvider: TokenProvider = async () => null;

/** Registered once by AuthProvider so the API layer never imports Firebase. */
export function setTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * In development the API host is derived from the Expo host so a phone on the
 * same network can reach the local server. Production builds must set
 * `EXPO_PUBLIC_API_URL`; there is no sensible default deploy target.
 */
function resolveBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return stripTrailingSlash(configured);

  if (Platform.OS === 'web') return 'http://localhost:8787';

  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0];
  if (host) return `http://${host}:8787`;

  return Platform.OS === 'android' ? 'http://10.0.2.2:8787' : 'http://localhost:8787';
}

export const API_BASE_URL = resolveBaseUrl();

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Public endpoints do not need a token. */
  auth?: boolean;
}

interface ErrorPayload {
  error?: { code?: string; message?: string; details?: unknown };
}

async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function send(path: string, options: RequestOptions, forceRefresh: boolean) {
  const headers = new Headers({ accept: 'application/json' });

  if (options.body !== undefined) {
    headers.set('content-type', 'application/json');
  }

  if (options.auth !== false) {
    const token = await tokenProvider(forceRefresh);
    if (token) headers.set('authorization', `Bearer ${token}`);
  }

  return fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
}

/**
 * Typed JSON request against the Folio API.
 *
 * A 401 triggers exactly one retry with a force-refreshed Firebase token, which
 * covers tokens that expired while the app was backgrounded. Every other error
 * is surfaced as an `ApiError` carrying the server's code and message.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;

  try {
    response = await send(path, options, false);
    if (response.status === 401 && options.auth !== false) {
      response = await send(path, options, true);
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach the library service. Check your connection.', 0, 'network');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await readPayload(response);

  if (!response.ok) {
    const error = (payload as ErrorPayload | null)?.error;
    throw new ApiError(
      error?.message ?? 'Something went wrong.',
      response.status,
      error?.code ?? 'http_error',
      error?.details,
    );
  }

  return (payload as { data: T } | null)?.data as T;
}
