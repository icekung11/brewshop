interface SpinnerProps {
  className?: string;
}

export function Spinner({ className = '' }: SpinnerProps) {
  return (
    <span
      className={`brew-spinner ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
