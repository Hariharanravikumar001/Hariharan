export const API_BASE = '/server/portfolio_api/api';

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
    if (!res.ok) {
      throw new ApiClientError(res.status, 'HTTP_ERROR', `Request failed (${res.status})`);
    }
    return (await res.text()) as unknown as T;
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
