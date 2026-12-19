import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../features/auth/AuthContext';
import { ApiClientError } from '../lib/api/client';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useMvpNotice();
  const navigate = useNavigate();

  const nameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorPulse, setErrorPulse] = useState(0);

  const raiseError = useCallback((msg: string | null) => {
    setErrorMsg(msg);
    if (msg) {
      setErrorPulse((prev) => prev + 1);
    }
  }, []);

  const handleGoogleError = useCallback(
    (msg: string) => {
      raiseError(msg || null);
    },
    [raiseError]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!displayName.trim()) {
      raiseError('กรุณากรอกชื่อที่แสดง');
      nameRef.current?.focus();
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      raiseError('กรุณากรอกอีเมลให้ถูกต้อง');
      emailRef.current?.focus();
      return;
    }
    if (password.length < 8) {
      raiseError('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
      passwordRef.current?.focus();
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      await register({
        displayName: displayName.trim(),
        email: normalizedEmail,
        password,
      });
      showToast(`ยินดีต้อนรับ ${displayName.trim()}`, 'success');
      navigate('/menu', { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        raiseError(error.message);
      } else {
        raiseError('ไม่สามารถสมัครสมาชิกได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="brew-auth-shell">
      <div className="brew-auth-split">
        <aside className="brew-auth-showcase" aria-label="สิทธิประโยชน์สมาชิก BrewSpace">
          <div className="space-y-3">
            <BrandLogo variant="onDark" size={38} />
            <div className="pt-2">
              <span className="brew-auth-eyebrow">JOIN BREWSPACE</span>
              <h2 className="brew-auth-headline">
                Start your day
                <br />
                with <em>better coffee.</em>
              </h2>
              <p className="m-0 text-sm leading-relaxed text-[#EEE7DF]">
                สมัครสมาชิกฟรีเพื่อสั่งเครื่องดื่มล่วงหน้า บันทึกประวัติเมนูโปรด และติดตามสถานะการชงทุกออเดอร์ได้สะดวก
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
              <span>เลือกขนาด ความหวาน นมทางเลือก และท็อปปิงได้ครบทุกเมนู</span>
            </li>
            <li className="brew-auth-perk">
              <span className="brew-auth-perk-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>ดูประวัติออเดอร์ย้อนหลังและเช็กสถานะรับเครื่องดื่มได้ทุกเวลา</span>
            </li>
          </ul>
        </aside>

        <section className="brew-auth-form-panel">
          <div className="mb-5">
            <span className="brew-badge brew-badge--neutral mb-2">สมาชิกใหม่</span>
            <h1 className="brew-section-title">สมัครสมาชิก BrewSpace</h1>
            <p className="brew-meta m-0 mt-1">
              สร้างบัญชีลูกค้าเพื่อสั่งเครื่องดื่มและติดตามออเดอร์ของคุณ
            </p>
          </div>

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
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-[#30231D]">
                ชื่อที่แสดง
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
                  <circle cx="12" cy="8" r="4.5" />
                  <path d="M20 21a8 8 0 0 0-16 0" />
                </svg>
                <input
                  ref={nameRef}
                  id="reg-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="เช่น นนท์ กาแฟ"
                  className="brew-input brew-input--with-icon"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-[#30231D]">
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
                  id="reg-email"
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
              <label htmlFor="reg-password" className="mb-1.5 block text-sm font-semibold text-[#30231D]">
                รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)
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
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร"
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
              disabled={submitting}
              aria-busy={submitting}
              className="brew-btn brew-btn--primary brew-btn--full"
            >
              {submitting ? <Spinner /> : null}
              <span>{submitting ? 'กำลังสร้างบัญชี...' : 'สมัครสมาชิก'}</span>
            </button>
          </form>

          <div className="my-4 brew-divider-or">หรือสมัครด้วยบัญชี Google</div>

          <div className="brew-google-box">
            <GoogleSignInButton
              disabled={submitting}
              onSuccess={(user) => {
                showToast(`ยินดีต้อนรับ ${user.displayName || user.email}`, 'success');
                navigate('/menu', { replace: true });
              }}
              onError={handleGoogleError}
            />
          </div>

          <p className="brew-meta m-0 mt-5 text-center">
            มีบัญชีอยู่แล้ว?{' '}
            <Link to="/login" className="font-semibold text-[#39251F] underline underline-offset-3">
              เข้าสู่ระบบ
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
