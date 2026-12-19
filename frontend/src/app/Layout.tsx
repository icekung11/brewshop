import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { CART_COUNT_EVENT } from '../lib/api/cart';

export type ToastKind = 'success' | 'info' | 'error';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface MvpNoticeContextValue {
  announce: (message: string) => void;
  showUpcomingNotice: (message: string) => void;
  showToast: (message: string, kind?: ToastKind) => void;
}

const MvpNoticeContext = createContext<MvpNoticeContextValue>({
  announce: () => {},
  showUpcomingNotice: () => {},
  showToast: () => {},
});

export function useMvpNotice() {
  return useContext(MvpNoticeContext);
}

interface LayoutProps {
  children: ReactNode;
}

const iconProps = {
  width: 21,
  height: 21,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

function UserIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg {...iconProps}>
      <path d="M16 10a4 4 0 0 1-8 0" />
      <path d="M3.1 6.04h17.8" />
      <path d="M3.4 5.53A2 2 0 0 0 3 6.73V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.73a2 2 0 0 0-.4-1.2l-2-2.66A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

function CupIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10 2v2M14 2v2M6 2v2" />
      <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
    </svg>
  );
}

const INTERACTIVE_SELECTOR =
  '.brew-btn, .brew-chip, .brew-nav-link, .brew-nav-cart, .brew-hero-cta, .brew-back-link, .brew-text-link, .brew-bottom-nav-item, .brew-details-summary, .brew-product-card';

function triggerPressAndRipple(target: HTMLElement, clientX?: number, clientY?: number) {
  if (
    target.hasAttribute('disabled') ||
    target.getAttribute('aria-disabled') === 'true'
  ) {
    return;
  }

  target.classList.add('is-pressing');
  window.setTimeout(() => {
    target.classList.remove('is-pressing');
  }, 175);

  if (target.classList.contains('brew-product-card')) {
    return;
  }

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const rect = target.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const ripple = document.createElement('span');
  ripple.className = 'brew-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  const size = Math.max(rect.width, rect.height);
  const x = clientX !== undefined && clientX > 0 ? clientX - rect.left : rect.width / 2;
  const y = clientY !== undefined && clientY > 0 ? clientY - rect.top : rect.height / 2;
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  target.appendChild(ripple);
  window.setTimeout(() => {
    ripple.remove();
  }, 500);
}

export function Layout({ children }: LayoutProps) {
  const { isAuthenticated, user, hasAnyRole } = useAuth();
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const [srAnnouncement, setSrAnnouncement] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [cartCount, setCartCount] = useState<number>(0);
  const toastSeqRef = useRef(0);

  const announce = useCallback((message: string) => {
    setSrAnnouncement(message);
  }, []);

  const showUpcomingNotice = useCallback((message: string) => {
    setNoticeText(message);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = ++toastSeqRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
      setSrAnnouncement(message);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2500);
    },
    []
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setCartCount(0);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const onCartCount = (event: Event) => {
      const count = (event as CustomEvent<number>).detail;
      if (typeof count === 'number' && Number.isFinite(count)) {
        setCartCount(count);
      }
    };
    window.addEventListener(CART_COUNT_EVENT, onCartCount);
    return () => window.removeEventListener(CART_COUNT_EVENT, onCartCount);
  }, []);

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const el = (event.target as HTMLElement | null)?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (el) {
      triggerPressAndRipple(el, event.clientX, event.clientY);
    }
  }, []);

  const handleKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const el = (event.target as HTMLElement | null)?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (el) {
      triggerPressAndRipple(el);
    }
  }, []);

  const isCustomer = hasAnyRole(['CUSTOMER']);
  const isStaff = hasAnyRole(['BARISTA', 'ADMIN']);
  const isAdmin = hasAnyRole(['ADMIN']);
  const isOwner = hasAnyRole(['OWNER']);
  const showCustomerStorefront = !isAuthenticated || isCustomer;

  const brandHomePath = showCustomerStorefront
    ? '/'
    : isOwner && !isAdmin
      ? '/owner'
      : isAdmin
        ? '/admin'
        : isStaff
          ? '/staff'
          : '/';

  return (
    <MvpNoticeContext.Provider value={{ announce, showUpcomingNotice, showToast }}>
      <div
        className="brew-page"
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
      >
        <a href="#main-content" className="brew-skip-link">
          ข้ามไปยังเนื้อหาหลัก
        </a>

        <header className="brew-header">
          <div className="brew-container brew-header-inner">
            <Link
              to={brandHomePath}
              className="brew-brand"
              aria-label="BrewSpace กลับสู่หน้าหลัก"
            >
              <BrandLogo />
            </Link>

            <nav aria-label="เมนูหลัก" className="brew-nav">
              {showCustomerStorefront ? (
                <>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) =>
                      `brew-nav-link ${isActive ? 'brew-nav-link--active' : ''}`
                    }
                  >
                    หน้าแรก
                  </NavLink>
                  <NavLink
                    to="/menu"
                    className={({ isActive }) =>
                      `brew-nav-link ${isActive ? 'brew-nav-link--active' : ''}`
                    }
                  >
                    เมนูเครื่องดื่ม
                  </NavLink>
                </>
              ) : null}

              {isStaff ? (
                <NavLink
                  to="/staff"
                  className={({ isActive }) =>
                    `brew-nav-link ${isActive ? 'brew-nav-link--active' : ''}`
                  }
                >
                  คิวบาริสต้า
                </NavLink>
              ) : null}

              {isAdmin ? (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `brew-nav-link ${isActive ? 'brew-nav-link--active' : ''}`
                  }
                >
                  จัดการร้าน
                </NavLink>
              ) : null}

              {isOwner ? (
                <NavLink
                  to="/owner"
                  className={({ isActive }) =>
                    `brew-nav-link ${isActive ? 'brew-nav-link--active' : ''}`
                  }
                >
                  รายงานเจ้าของร้าน
                </NavLink>
              ) : null}

              <span className="brew-nav-spacer" aria-hidden="true" />

              {isAuthenticated ? (
                <NavLink
                  to="/account"
                  className={({ isActive }) =>
                    `brew-nav-link brew-nav-account ${isActive ? 'brew-nav-link--active' : ''}`
                  }
                >
                  <UserIcon />
                  {user?.displayName || user?.email || 'บัญชี'}
                </NavLink>
              ) : (
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `brew-nav-link brew-nav-account ${isActive ? 'brew-nav-link--active' : ''}`
                  }
                >
                  <UserIcon />
                  เข้าสู่ระบบ
                </NavLink>
              )}

              {isCustomer ? (
                <NavLink to="/cart" aria-label="ตะกร้า" className="brew-nav-cart">
                  <BagIcon />
                  <span>ตะกร้า</span>
                  {cartCount > 0 ? (
                    <span
                      key={cartCount}
                      aria-hidden="true"
                      className="brew-nav-cart-badge"
                    >
                      {cartCount}
                    </span>
                  ) : null}
                </NavLink>
              ) : null}
            </nav>
          </div>
        </header>

        <main id="main-content" className="brew-main" tabIndex={-1}>
          <div className="brew-container">
            <div
              className="brew-sr-only"
              aria-live="polite"
              aria-atomic="true"
            >
              {srAnnouncement}
            </div>

            {noticeText ? (
              <div role="status" className="brew-alert brew-alert--warning mt-4">
                <div>
                  <strong>แจ้งเตือนระบบ:</strong> <span>{noticeText}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNoticeText(null)}
                  className="brew-btn brew-btn--secondary shrink-0 text-sm"
                >
                  รับทราบ
                </button>
              </div>
            ) : null}

            {children}
          </div>
        </main>

        {showCustomerStorefront ? (
          <footer id="about-store" className="brew-footer brew-store">
            <div className="brew-container brew-store-inner">
              <div>
                <h2 className="brew-store-title">BrewSpace</h2>
                <p className="m-0 mt-2">
                  กาแฟและเครื่องดื่มชงสดทุกแก้ว สั่งล่วงหน้าแล้วแวะรับที่ร้านได้เลย ไม่ต้องรอคิว
                </p>
              </div>
              <ul className="brew-store-info">
                <li>
                  <PinIcon />
                  <span>
                    <strong className="font-medium">จุดรับเครื่องดื่ม</strong> · เคาน์เตอร์หน้าร้าน BrewSpace
                  </span>
                </li>
                <li>
                  <ClockIcon />
                  เปิดทุกวัน 07:00–19:00 น.
                </li>
                <li>
                  <CupIcon />
                  เลือกขนาด ความหวาน และท็อปปิงได้ทุกเมนู
                </li>
              </ul>
            </div>
            <div className="brew-container brew-store-bottom">
              <span>© BrewSpace Coffee</span>
              <a href="/images/credits.html">แหล่งที่มาและสิทธิ์ใช้งานภาพถ่าย</a>
            </div>
          </footer>
        ) : (
          <footer className="border-t border-[#D0C3B2] bg-[#EAE1D3] py-4 text-center text-xs font-medium text-[#4A382F]">
            <div className="brew-container">
              BrewSpace · ระบบจัดการสำหรับทีมงานร้าน
            </div>
          </footer>
        )}

        <nav aria-label="แถบนำทางมือถือ" className="brew-bottom-nav">
          {showCustomerStorefront ? (
            <>
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
                }
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10.5Z" />
                </svg>
                <span>หน้าแรก</span>
              </NavLink>
              <NavLink
                to="/menu"
                className={({ isActive }) =>
                  `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
                }
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V8Z" />
                  <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
                </svg>
                <span>เมนู</span>
              </NavLink>
            </>
          ) : null}

          {isCustomer ? (
            <NavLink
              to="/cart"
              aria-label="ตะกร้า"
              className={({ isActive }) =>
                `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
              }
            >
              <span className="relative inline-flex">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="17" cy="20" r="1.5" />
                  <path d="M3 4h2l2.4 10.5a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6" />
                </svg>
                {cartCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-2.5 inline-grid h-4 min-w-[16px] place-items-center rounded-full bg-[#39251F] px-1 text-[10px] font-bold text-white"
                  >
                    {cartCount}
                  </span>
                ) : null}
              </span>
              <span>ตะกร้า</span>
            </NavLink>
          ) : null}

          {isStaff ? (
            <NavLink
              to="/staff"
              className={({ isActive }) =>
                `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="4" y="4" width="16" height="16" rx="2" />
                <path d="M8 9h8M8 13h8M8 17h5" />
              </svg>
              <span>คิวออเดอร์</span>
            </NavLink>
          ) : null}

          {isAdmin ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span>จัดการ</span>
            </NavLink>
          ) : null}

          {isOwner ? (
            <NavLink
              to="/owner"
              className={({ isActive }) =>
                `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 19V5M4 19h16M8 15v-3M12 15V8M16 15v-5" />
              </svg>
              <span>รายงาน</span>
            </NavLink>
          ) : null}

          <NavLink
            to={isAuthenticated ? '/account' : '/login'}
            className={({ isActive }) =>
              `brew-bottom-nav-item ${isActive ? 'brew-bottom-nav-item--active' : ''}`
            }
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
            <span>{isAuthenticated ? 'บัญชี' : 'เข้าสู่ระบบ'}</span>
          </NavLink>
        </nav>

        {toasts.length > 0 ? (
          <aside aria-hidden="true" className="brew-toast-stack">
            {toasts.map((item) => (
              <div
                key={item.id}
                onClick={() => dismissToast(item.id)}
                className={`brew-toast brew-toast--${item.kind}`}
              >
                <span className="brew-toast-dot" />
                <span>{item.message}</span>
              </div>
            ))}
          </aside>
        ) : null}
      </div>
    </MvpNoticeContext.Provider>
  );
}
