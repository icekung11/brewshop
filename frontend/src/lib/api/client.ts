import {
  clearAccessToken,
  getAccessToken,
  getRefreshToken,
  readCsrfToken,
  setTokens,
} from '../auth/tokenStore';
import type { ApiErrorBody } from './types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly traceId?: string;
  readonly fieldErrors?: ApiErrorBody['fieldErrors'];

  constructor(options: {
    status: number;
    code: string;
    message: string;
    traceId?: string;
    fieldErrors?: ApiErrorBody['fieldErrors'];
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.code = options.code;
    this.traceId = options.traceId;
    this.fieldErrors = options.fieldErrors;
  }
}

async function tryParseJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json') && !contentType.includes('+json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function defaultErrorMessage(status: number): string {
  if (status === 401) {
    return 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง';
  }
  if (status === 403) {
    return 'คุณไม่มีสิทธิ์ดำเนินการนี้';
  }
  if (status === 404) {
    return 'ไม่พบข้อมูลที่ต้องการ กรุณาตรวจสอบรายการใหม่อีกครั้ง';
  }
  if (status === 409) {
    return 'สถานะหรือสต็อกสินค้ามีการเปลี่ยนแปลง กรุณารีเฟรชและตรวจสอบอีกครั้ง';
  }
  if (status === 429) {
    return 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }
  if (status === 400) {
    return 'ข้อมูลคำขอไม่ถูกต้อง กรุณาตรวจสอบค่าที่ส่งอีกครั้ง';
  }
  if (status >= 502 && status <= 504) {
    return 'ไม่สามารถเชื่อมต่อระบบหลังบ้าน (localhost:8080) ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์ทำงานอยู่';
  }
  if (status >= 500) {
    return 'ระบบหลังบ้านเกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง';
  }
  return 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง';
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const currentRefreshToken = getRefreshToken();
  if (!currentRefreshToken) {
    clearAccessToken();
    return null;
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const csrf = readCsrfToken();
        const headers: Record<string, string> = {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        };
        if (csrf) {
          headers['X-XSRF-TOKEN'] = csrf;
        }
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          headers,
          body: JSON.stringify({ refreshToken: currentRefreshToken }),
          credentials: 'same-origin',
        });
        if (!res.ok) {
          clearAccessToken();
          return null;
        }
        const data = (await tryParseJson(res)) as {
          accessToken?: string;
          refreshToken?: string;
        } | null;
        if (data && typeof data.accessToken === 'string' && data.accessToken) {
          setTokens(
            data.accessToken,
            typeof data.refreshToken === 'string' && data.refreshToken
              ? data.refreshToken
              : currentRefreshToken
          );
          return data.accessToken;
        }
        clearAccessToken();
        return null;
      } catch {
        clearAccessToken();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  const makeHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(options.headers ?? {}),
    };
    if (options.body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (method !== 'GET') {
      const csrf = readCsrfToken();
      if (csrf) {
        headers['X-XSRF-TOKEN'] = csrf;
      }
    }
    return headers;
  };

  const execute = async (token: string | null): Promise<Response> => {
    try {
      return await fetch(path, {
        method,
        headers: makeHeaders(token),
        body:
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        credentials: 'same-origin',
        signal: options.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message:
          'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่อและให้แน่ใจว่า Backend ทำงานที่พอร์ต 8080',
      });
    }
  };

  let response = await execute(getAccessToken());

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !path.includes('/auth/login') &&
    !path.includes('/auth/register') &&
    !path.includes('/auth/refresh') &&
    !path.includes('/auth/logout')
  ) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await execute(newToken);
    }
  }

  const payload = await tryParseJson(response);

  if (!response.ok) {
    const body = (payload && typeof payload === 'object' ? payload : {}) as ApiErrorBody;
    throw new ApiClientError({
      status: response.status,
      code:
        typeof body.code === 'string' && body.code
          ? body.code
          : `HTTP_${response.status}`,
      message:
        typeof body.message === 'string' && body.message.trim()
          ? body.message
          : defaultErrorMessage(response.status),
      traceId: typeof body.traceId === 'string' ? body.traceId : undefined,
      fieldErrors: body.fieldErrors ?? null,
    });
  }

  if (response.status === 204 || payload === null) {
    if (response.status === 204) {
      return undefined as T;
    }
    throw new ApiClientError({
      status: response.status,
      code: 'INVALID_RESPONSE',
      message: 'รูปแบบข้อมูลตอบกลับจากเซิร์ฟเวอร์ไม่ใช่ JSON ที่คาดไว้',
    });
  }

  return payload as T;
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { method: 'GET', signal });
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body, headers, signal });
}

export async function apiPatch<T>(
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  return apiRequest<T>(path, { method: 'PATCH', body, headers, signal });
}

export async function apiDelete<T = void>(
  path: string,
  signal?: AbortSignal
): Promise<T> {
  return apiRequest<T>(path, { method: 'DELETE', signal });
}
