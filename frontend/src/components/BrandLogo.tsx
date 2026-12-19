interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BrewSpace brand mark from the Figma "Brewshop" design: a steaming cup on a saucer,
 * drawn with currentColor so it follows the surrounding text colour. Decorative only.
 */
export function BrandMark({ size = 40, className = '' }: BrandMarkProps) {
  return (
    <svg
      className={`brew-logo-mark ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 20q0 16 15 16t15-16z" fill="currentColor" />
      <path d="M35 22q10-3 8 3-1 6-11 6M3 38q16 6 36 0M14 16C8 10 20 10 16 4M23 16c-6-6 7-7 3-14M30 16q-2-3 2-7" />
    </svg>
  );
}

interface BrandLogoProps {
  variant?: 'default' | 'onDark';
  /** Kept for API compatibility; the Figma wordmark has no tagline. */
  showTagline?: boolean;
  size?: number;
}

/** Full lockup: cup mark + "BrewSpace" set as a single word in Playfair Display. */
export function BrandLogo({ variant = 'default', size = 40 }: BrandLogoProps) {
  return (
    <span className={`brew-brand-logo ${variant === 'onDark' ? 'brew-brand-logo--on-dark' : ''}`.trim()}>
      <BrandMark size={size} />
      <span className="brew-brand-name">BrewSpace</span>
    </span>
  );
}
