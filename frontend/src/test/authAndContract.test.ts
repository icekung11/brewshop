import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logout } from '../lib/api/auth';
import { apiGet } from '../lib/api/client';
import {
  clearAccessToken,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../lib/auth/tokenStore';

describe('Auth refresh and logout contract', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  it('sends { refreshToken } in POST /api/v1/auth/refresh on 401 and retries with new accessToken', async () => {
    setTokens('a_expired_token', 'r_initial_refresh');

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ code: 'UNAUTHENTICATED', message: 'Expired' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'a_rotated_token',
            refreshToken: 'r_rotated_refresh',
            tokenType: 'Bearer',
            expiresIn: 900,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'cart-1', items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const data = await apiGet<{ id: string }>('/api/v1/cart');

    expect(data.id).toBe('cart-1');
    expect(getAccessToken()).toBe('a_rotated_token');
    expect(getRefreshToken()).toBe('r_rotated_refresh');

    const refreshCall = fetchMock.mock.calls[1];
    expect(refreshCall[0]).toBe('/api/v1/auth/refresh');
    expect(refreshCall[1]?.body).toBe(
      JSON.stringify({ refreshToken: 'r_initial_refresh' })
    );

    const retryCall = fetchMock.mock.calls[2];
    expect((retryCall[1]?.headers as Record<string, string>).Authorization).toBe(
      'Bearer a_rotated_token'
    );
  });

  it('sends { refreshToken } in POST /api/v1/auth/logout', async () => {
    setTokens('a_active', 'r_active_refresh');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await logout(getRefreshToken());

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/logout',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ refreshToken: 'r_active_refresh' }),
      })
    );
  });
});
