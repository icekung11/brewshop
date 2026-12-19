import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../features/auth/AuthContext';
import { getGoogleAuthConfig } from '../lib/api/auth';
import { ApiClientError } from '../lib/api/client';
import type { AuthUser } from '../lib/api/types';
import { Spinner } from './Spinner';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            ux_mode?: 'popup' | 'redirect';
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#34A853"
        d="M3.3 7.5l3.2 2.4C7.4 7.7 9.5 5.9 12 5.9c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-3.8 0-5.2-2.5-5.5-3.7l-3.2 2.5c1.6 3.1 4.9 4.9 8.7 4.9Z"
      />
      <path
        fill="#4285F4"
        d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1.1 2.4-2.1 3.1l2.9 2.4c1.8-1.6 3.1-4.2 3.1-7.8Z"
      />
    </svg>
  );
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.google?.accounts?.id) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-brew-google-gsi="1"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('โหลด Google Identity Services ไม่สำเร็จ')),
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.brewGoogleGsi = '1';
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('โหลด Google Identity Services ไม่สำเร็จ'));
    document.head.appendChild(script);
  });
}

interface GoogleSignInButtonProps {
  onSuccess: (user: AuthUser) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export function GoogleSignInButton({
  onSuccess,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const { loginWithGoogle } = useAuth();
  const envClientId = (
    (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? ''
  ).trim();

  const [clientId, setClientId] = useState<string>(envClientId);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const gsiContainerRef = useRef<HTMLDivElement | null>(null);

  const handleCredential = useCallback(
    async (response: { credential?: string }) => {
      if (!response.credential) {
        onError('ไม่ได้รับโทเคนยืนยันตัวตนจาก Google');
        return;
      }
      onError('');
      setVerifyingToken(true);
      try {
        const user = await loginWithGoogle({ credential: response.credential });
        onSuccess(user);
      } catch (err) {
        onError(
          err instanceof ApiClientError
            ? err.message
            : 'ยืนยันตัวตนกับ Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
        );
      } finally {
        setVerifyingToken(false);
      }
    },
    [loginWithGoogle, onError, onSuccess]
  );

  useEffect(() => {
    if (envClientId) return;
    const controller = new AbortController();
    getGoogleAuthConfig(controller.signal)
      .then((cfg) => {
        if (cfg.enabled && cfg.clientId) {
          setClientId(cfg.clientId.trim());
        }
      })
      .catch(() => {
        // Leave unconfigured until clicked if backend config is not reachable yet.
      });
    return () => controller.abort();
  }, [envClientId]);

  useEffect(() => {
    if (!clientId) return;
    let active = true;

    loadGoogleIdentityScript()
      .then(() => {
        if (!active || !window.google?.accounts?.id || !gsiContainerRef.current) {
          return;
        }
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredential,
          ux_mode: 'popup',
        });
        const btnWidth = Math.min(
          360,
          Math.max(220, Math.floor(gsiContainerRef.current.clientWidth || 320))
        );
        gsiContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(gsiContainerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: btnWidth,
          locale: 'th',
        });
        setSdkReady(true);
      })
      .catch(() => {
        if (active) {
          setSdkReady(false);
          onError('ไม่สามารถเชื่อมต่อบริการ Google Identity Services ได้ กรุณาตรวจสอบอินเทอร์เน็ต');
        }
      });

    return () => {
      active = false;
    };
  }, [clientId, handleCredential, onError]);

  const handleFallbackClick = async () => {
    if (disabled || loadingConfig || verifyingToken) return;
    onError('');
    setLoadingConfig(true);
    try {
      const cfg = await getGoogleAuthConfig();
      if (cfg.enabled && cfg.clientId) {
        setClientId(cfg.clientId.trim());
        return;
      }
      onError(
        'ยังไม่ได้ตั้งค่า Google OAuth Client ID (ตั้งค่า BREWSPACE_GOOGLE_CLIENT_ID หรือ VITE_GOOGLE_CLIENT_ID เพื่อเปิดใช้ Google Sign-In จริง)'
      );
    } catch (err) {
      onError(
        err instanceof ApiClientError
          ? err.message
          : 'ไม่สามารถตรวจสอบการตั้งค่า Google OAuth จากเซิร์ฟเวอร์ได้'
      );
    } finally {
      setLoadingConfig(false);
    }
  };

  if (verifyingToken) {
    return (
      <button
        type="button"
        disabled
        aria-busy="true"
        className="brew-btn brew-btn--secondary brew-btn--full"
      >
        <Spinner />
        <span>กำลังยืนยันบัญชี Google...</span>
      </button>
    );
  }

  if (clientId) {
    return (
      <div className="space-y-2">
        <div
          ref={gsiContainerRef}
          aria-label="ปุ่มเข้าสู่ระบบด้วย Google"
          className={`flex min-h-[44px] items-center justify-center ${
            disabled ? 'pointer-events-none opacity-55' : ''
          }`}
        />
        {!sdkReady ? (
          <div className="flex items-center justify-center gap-2 text-xs text-[#6B625B]">
            <Spinner />
            <span>กำลังโหลดปุ่ม Google Sign-In...</span>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || loadingConfig}
      aria-busy={loadingConfig}
      onClick={handleFallbackClick}
      className="brew-btn brew-btn--secondary brew-btn--full"
    >
      {loadingConfig ? <Spinner /> : <GoogleLogo />}
      <span>
        {loadingConfig ? 'กำลังเชื่อมต่อ Google...' : 'ดำเนินการต่อด้วย Google'}
      </span>
    </button>
  );
}
