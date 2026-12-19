import { getAccessToken, hasSessionHint } from '../auth/tokenStore';
import { apiGet, apiPatch, apiPost } from './client';
import type { AuthTokensResponse, AuthUser, RoleCode } from './types';

const API_BASE = '/api/v1';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

export interface GoogleAuthConfig {
  enabled: boolean;
  clientId: string;
}

export interface GoogleLoginRequest {
  credential: string;
}

export async function login(payload: LoginRequest): Promise<AuthTokensResponse> {
  return apiPost<AuthTokensResponse>(`${API_BASE}/auth/login`, payload);
}

export async function register(payload: RegisterRequest): Promise<AuthTokensResponse> {
  return apiPost<AuthTokensResponse>(`${API_BASE}/auth/register`, payload);
}

export async function getGoogleAuthConfig(signal?: AbortSignal): Promise<GoogleAuthConfig> {
  return apiGet<GoogleAuthConfig>(`${API_BASE}/auth/google/config`, signal);
}

export async function loginWithGoogle(payload: GoogleLoginRequest): Promise<AuthTokensResponse> {
  return apiPost<AuthTokensResponse>(`${API_BASE}/auth/google`, payload);
}

export async function refreshSession(refreshToken: string): Promise<AuthTokensResponse> {
  return apiPost<AuthTokensResponse>(`${API_BASE}/auth/refresh`, { refreshToken });
}

export async function restoreSessionFromCookie(): Promise<AuthTokensResponse> {
  return apiPost<AuthTokensResponse>(`${API_BASE}/auth/refresh`);
}

export async function logout(refreshToken: string | null): Promise<void> {
  if (!refreshToken) {
    if (hasSessionHint()) {
      await apiPost<void>(`${API_BASE}/auth/logout`);
    }
    return;
  }
  await apiPost<void>(`${API_BASE}/auth/logout`, { refreshToken });
}

export async function getProfile(signal?: AbortSignal): Promise<AuthUser> {
  return apiGet<AuthUser>(`${API_BASE}/users/me`, signal);
}

export async function updateProfile(displayName: string): Promise<AuthUser> {
  return apiPatch<AuthUser>(`${API_BASE}/users/me`, { displayName });
}

async function probeAllowed(path: string): Promise<'ok' | 'denied' | 'missing'> {
  const token = getAccessToken();
  if (!token) return 'denied';
  try {
    const res = await fetch(path, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) return 'ok';
    if (res.status === 401 || res.status === 403) return 'denied';
    return 'missing';
  } catch {
    return 'missing';
  }
}

export async function detectRoles(): Promise<RoleCode[]> {
  const [customerProbe, staffProbe, adminProbe, ownerProbe] = await Promise.all([
    probeAllowed(`${API_BASE}/cart`),
    probeAllowed(`${API_BASE}/staff/orders?page=0&size=1`),
    probeAllowed(`${API_BASE}/admin/ingredients`),
    probeAllowed(`${API_BASE}/owner/audit-logs?page=0&size=1`),
  ]);

  const roles: RoleCode[] = [];
  if (customerProbe === 'ok') roles.push('CUSTOMER');
  if (adminProbe === 'ok') roles.push('ADMIN');
  if (staffProbe === 'ok' && adminProbe !== 'ok') roles.push('BARISTA');
  if (ownerProbe === 'ok') roles.push('OWNER');

  const anyBackendAnswered = [
    customerProbe,
    staffProbe,
    adminProbe,
    ownerProbe,
  ].some((status) => status === 'ok' || status === 'denied');

  if (roles.length === 0 && !anyBackendAnswered) {
    return ['CUSTOMER'];
  }
  return roles;
}
