// Keep tokens strictly in memory (NFR-015) — never persist tokens to localStorage/sessionStorage.
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;

const SESSION_HINT_KEY = 'brewspace_session_active';

export function hasSessionHint(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionHint(active: boolean): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (active) sessionStorage.setItem(SESSION_HINT_KEY, '1');
    else sessionStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Ignore storage restriction errors.
  }
}

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getRefreshToken(): string | null {
  return memoryRefreshToken;
}

export function setRefreshToken(token: string | null): void {
  memoryRefreshToken = token;
}

export function setTokens(accessToken: string | null, refreshToken: string | null): void {
  memoryAccessToken = accessToken;
  memoryRefreshToken = refreshToken;
  setSessionHint(Boolean(accessToken));
}

export function clearAccessToken(): void {
  memoryAccessToken = null;
  memoryRefreshToken = null;
  setSessionHint(false);
}

export function readCsrfToken(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}
