const DEFAULT_CATALYST_API_BASE =
  'https://hariharan-60091650180.development.catalystserverless.in/server/portfolio_api/api';

function resolveApiBase(): string {
  const envBase = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE?.trim();
  if (envBase) return envBase.replace(/\/+$/, '');

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      host.endsWith('.onslate.in') ||
      host.endsWith('.onslate.com') ||
      (host !== 'localhost' &&
        host !== '127.0.0.1' &&
        !host.endsWith('.catalystserverless.in') &&
        !host.endsWith('.catalystserverless.com'))
    ) {
      return DEFAULT_CATALYST_API_BASE;
    }
  }

  return '/server/portfolio_api/api';
}

export const API_BASE = resolveApiBase();

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const headers = new Headers(init.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiClientError(
      res.status || 502,
      'INVALID_API_RESPONSE',
      res.ok
        ? 'API endpoint returned non-JSON content (check Catalyst function routing).'
        : `Request failed (${res.status})`
    );
  }

  const json = (await res.json()) as {
    success: boolean;
    data?: T;
    error?: { code: string; message: string; details?: unknown };
  };

  if (!res.ok || !json.success) {
    throw new ApiClientError(
      res.status,
      json.error?.code || 'API_ERROR',
      json.error?.message || `Request failed (${res.status})`,
      json.error?.details
    );
  }

  return json.data as T;
}

export function getAssetUrl(objectKey: string): string {
  if (!objectKey) return '';
  return `${API_BASE}/portfolio/assets?key=${encodeURIComponent(objectKey)}`;
}

export function getResumeFileUrl(slug: string, mode: 'preview' | 'download', isAdmin = false): string {
  const base = isAdmin ? `${API_BASE}/admin/resumes` : `${API_BASE}/portfolio/resumes`;
  return `${base}/${encodeURIComponent(slug)}/file?mode=${mode}`;
}
