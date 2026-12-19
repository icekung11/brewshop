import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../features/auth/AuthContext';
import { ApiClientError } from '../lib/api/client';
import type { AuthUser } from '../lib/api/types';

const ROLE_ACCOUNTS = [
  {
    roleLabel: 'ผู้ดูแลร้าน',
    badge: 'ADMIN',
    email: 'admin@brewspace.local',
    password: 'Admin1234!',
    desc: 'จัดการเมนู ส่วนผสม สต็อกวัตถุดิบ และดูคิวร้าน',
  },
  {
    roleLabel: 'บาริสต้า',
    badge: 'BARISTA',
    email: 'barista@brewspace.local',
    password: 'Barista1234!',
    desc: 'รับออเดอร์และอัปเดตสถานะการชงเครื่องดื่มหน้าบาร์',
  },
  {
    roleLabel: 'เจ้าของร้าน',
    badge: 'OWNER',
    email: 'owner@brewspace.local',
    password: 'Owner1234!',
    desc: 'ดูรายงานยอดขาย เมนูขายดี และประวัติการทำงานระบบ',
  },
];

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const { showToast } = useMvpNotice();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorPulse, setErrorPulse] = useState(0);

  const raiseError = useCallback((msg: string | null) => {
    setErrorMsg(msg);
    if (msg) {
      setErrorPulse((prev) => prev + 1);
    }
  }, []);

  const redirectAfterAuth = useCallback(
    (authedUser: AuthUser) => {
      showToast(`ยินดีต้อนรับ ${authedUser.displayName || authedUser.email}`, 'success');
      const isCustomerRole = authedUser.roles.includes('CUSTOMER');
      if (fromPath && (fromPath !== '/account' || isCustomerRole)) {
        navigate(fromPath, { replace: true });
      } else if (authedUser.roles.includes('OWNER') && !authedUser.roles.includes('ADMIN')) {
        navigate('/owner', { replace: true });
      } else if (authedUser.roles.includes('ADMIN')) {
        navigate('/admin', { replace: true });
      } else if (authedUser.roles.includes('BARISTA')) {
        navigate('/staff', { replace: true });
      } else {
        navigate('/menu', { replace: true });
      }
    },
    [fromPath, navigate, showToast]
  );

  const handleErrorMessage = useCallback(
    (msg: string) => {
      raiseError(msg || null);
    },
    [raiseError]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      raiseError('กรุณากรอกอีเมลให้ถูกต้อง');
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      raiseError('กรุณากรอกรหัสผ่าน');
      passwordRef.current?.focus();
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const authedUser = await login({ email: normalizedEmail, password });
      redirectAfterAuth(authedUser);
    } catch (error) {
      if (error instanceof ApiClientError) {
        raiseError(error.message);
      } else {
        raiseError('ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleSwitch = async (targetEmail: string, targetPassword: string) => {
    if (submitting || switchingEmail) return;
    setErrorMsg(null);
    setEmail(targetEmail);
    setPassword(targetPassword);
    setSwitchingEmail(targetEmail);
    try {
      const authedUser = await login({ email: targetEmail, password: targetPassword });
      redirectAfterAuth(authedUser);
    } catch (error) {
      if (error instanceof ApiClientError) {
        raiseError(error.message);
      } else {
        raiseError('ไม่สามารถสลับบัญชีได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSwitchingEmail(null);
    }
  };

  const isBusy = submitting || Boolean(switchingEmail);

  return (
    <div className="brew-auth-shell">
      <div className="brew-auth-split">
        <aside className="brew-auth-showcase" aria-label="แนะนำบริการ BrewSpace">
          <div className="space-y-3">
            <BrandLogo variant="onDark" size={38} />
            <div className="pt-2">
              <span className="brew-auth-eyebrow">FRESHLY BREWED DAILY</span>
              <h2 className="brew-auth-headline">
                Crafted fresh,
                <br />
                ready for <em>your pickup.</em>
              </h2>
              <p className="m-0 text-sm leading-relaxed text-[#EEE7DF]">
                สั่งกาแฟ ชาไทย มัทฉะ หรือโกโก้แก้วโปรดล่วงหน้า เลือกขนาดและความหวานที่ชอบ แล้วแวะรับที่บาร์ได้ทันที
              </p>
            </div>
          </div>

          <ul className="brew-auth-perks">
            <li className="brew-auth-perk">
              <span className="brew-auth-perk-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                  <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                </svg>
              </span>
              <span>ปรับระดับความหวาน 0–100% เปลี่ยนนมโอ๊ต และเพิ่มท็อปปิงได้ทุกแก้ว</span>
            </li>
            <li className="brew-auth-perk">
              <span className="brew-auth-perk-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </span>
              <span>เช็กสถานะคิวชงแบบเรียลไทม์ ไม่ต้องยืนรอหน้าร้าน</span>
            </li>
            <li className="brew-auth-perk">
              <span className="brew-auth-perk-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>รองรับทั้งบัญชีสมาชิก BrewSpace และเข้าสู่ระบบด้วย Google</span>
            </li>
          </ul>
        </aside>

        <section className="brew-auth-form-panel">
          <div className="mb-5">
            <span className="brew-badge brew-badge--neutral mb-2">ยินดีต้อนรับกลับมา</span>
            <h1 className="brew-section-title">เข้าสู่ระบบ BrewSpace</h1>
            <p className="brew-meta m-0 mt-1">
              เข้าสู่ระบบเพื่อสั่งเครื่องดื่มล่วงหน้าและติดตามสถานะออเดอร์ของคุณ
            </p>
          </div>

          {isAuthenticated && user ? (
            <div role="status" className="brew-alert brew-alert--warning mb-4 text-xs">
              <span>
                ขณะนี้คุณเข้าใช้งานในชื่อ <strong>{user.displayName || user.email}</strong> — สามารถเลือกบัญชีด้านล่างเพื่อสลับการใช้งานได้ทันที
              </span>
            </div>
          ) : null}

          {errorMsg ? (
            <div
              key={errorPulse}
              role="alert"
              className="brew-alert brew-alert--error brew-shake mb-4 text-sm"
            >
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-[#30231D]">
                อีเมล
              </label>
              <div className="brew-input-icon-wrap">
                <svg
                  className="brew-input-leading-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="3" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input
                  ref={emailRef}
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="brew-input brew-input--with-icon"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-[#30231D]">
                รหัสผ่าน
              </label>
              <div className="flex gap-2">
                <div className="brew-input-icon-wrap flex-1">
                  <svg
                    className="brew-input-leading-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    ref={passwordRef}
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านของคุณ"
                    className="brew-input brew-input--with-icon"
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="brew-btn brew-btn--secondary shrink-0 px-4 text-xs"
                >
                  {showPassword ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              aria-busy={submitting}
              className="brew-btn brew-btn--primary brew-btn--full"
            >
              {submitting ? <Spinner /> : null}
              <span>{submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
            </button>
          </form>

          <div className="my-4 brew-divider-or">หรือเข้าใช้งานด้วยบัญชี Google</div>

          <div className="brew-google-box">
            <GoogleSignInButton
              disabled={isBusy}
              onSuccess={redirectAfterAuth}
              onError={handleErrorMessage}
            />
          </div>

          <p className="brew-meta m-0 mt-5 text-center">
            ยังไม่มีบัญชีลูกค้า?{' '}
            <Link to="/register" className="font-semibold text-[#39251F] underline underline-offset-3">
              สมัครสมาชิกใหม่
            </Link>
          </p>

          <details className="mt-5 rounded-2xl border border-[#CFC4B6] bg-[#F6F1E7] p-3.5 text-sm">
            <summary className="brew-details-summary font-semibold text-[#39251F]">
              <span>เข้าใช้งานสำหรับทีมงานร้าน (บาริสต้า / ผู้ดูแล / เจ้าของร้าน)</span>
              <svg
                className="brew-details-chevron"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <div className="mt-3 space-y-2.5">
              {ROLE_ACCOUNTS.map((acct) => {
                const loadingThis = switchingEmail === acct.email;
                return (
                  <div key={acct.email} className="brew-role-card">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#30231D]">
                          {acct.roleLabel}
                        </span>
                        <span className="brew-trace-code text-[10px] font-semibold">
                          {acct.badge}
                        </span>
                      </div>
                      <p className="brew-meta m-0 mt-0.5 text-xs">{acct.desc}</p>
                      <p className="m-0 mt-0.5 font-mono text-[11px] text-[#5C4F46]">
                        {acct.email} / {acct.password}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-busy={loadingThis}
                      onClick={() => handleRoleSwitch(acct.email, acct.password)}
                      className="brew-btn brew-btn--secondary px-3.5 text-xs"
                    >
                      {loadingThis ? <Spinner /> : null}
                      <span>
                        {loadingThis
                          ? 'กำลังเข้าสู่ระบบ...'
                          : `เข้าใช้งาน (${acct.roleLabel})`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
