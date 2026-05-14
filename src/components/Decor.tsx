/* Ornamental decorative SVGs used across the public surfaces. */

type Props = { className?: string; size?: number };

/* A flourish for flanking a section title — left version. Right version is mirrored. */
export function Flourish({ className, size = 80, flip }: Props & { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 80 16"
      width={size}
      height={size * (16 / 80)}
      className={className}
      style={{ transform: flip ? "scaleX(-1)" : undefined }}
      aria-hidden
    >
      <path
        d="M2 8 L40 8"
        stroke="currentColor"
        strokeWidth="0.6"
        strokeLinecap="round"
      />
      <path
        d="M40 8 C 50 8, 56 4, 60 8 C 64 12, 70 8, 76 8"
        stroke="currentColor"
        strokeWidth="0.8"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="40" cy="8" r="1.5" fill="currentColor" />
      <circle cx="76" cy="8" r="0.8" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

/* Diamond / rhombus ornament between sections */
export function Diamond({ className, size = 8 }: Props) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={className} aria-hidden>
      <path d="M8 1 L15 8 L8 15 L1 8 Z" fill="currentColor" />
    </svg>
  );
}

/* Section divider with three diamonds and gold lines */
export function SectionDivider({ className }: Props) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className || ""}`} aria-hidden>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold/60" />
      <Diamond size={6} className="text-gold" />
      <Diamond size={8} className="text-gold-600" />
      <Diamond size={6} className="text-gold" />
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold/60" />
    </div>
  );
}

/* Floating gold sparkle dot */
export function Sparkle({ className }: Props) {
  return (
    <svg viewBox="0 0 12 12" className={className} aria-hidden>
      <path
        d="M6 0 L7 5 L12 6 L7 7 L6 12 L5 7 L0 6 L5 5 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/* Roman column / arch decorative motif (simplified, monoline) */
export function Column({ className, size = 100 }: Props) {
  return (
    <svg viewBox="0 0 60 100" width={size * 0.6} height={size} className={className} aria-hidden>
      <g stroke="currentColor" strokeWidth="0.6" fill="none">
        <rect x="6" y="4" width="48" height="6" rx="1" />
        <line x1="10" y1="10" x2="10" y2="90" />
        <line x1="20" y1="10" x2="20" y2="90" />
        <line x1="30" y1="10" x2="30" y2="90" />
        <line x1="40" y1="10" x2="40" y2="90" />
        <line x1="50" y1="10" x2="50" y2="90" />
        <rect x="2" y="90" width="56" height="6" rx="1" />
      </g>
    </svg>
  );
}

/* Compass-rose style emblem */
export function Emblem({ className, size = 48 }: Props) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.6" />
      <circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" strokeWidth="0.6" />
      <path d="M24 8 L26 24 L24 40 L22 24 Z" fill="currentColor" opacity="0.9" />
      <path d="M8 24 L24 22 L40 24 L24 26 Z" fill="currentColor" opacity="0.7" />
      <circle cx="24" cy="24" r="2" fill="currentColor" />
    </svg>
  );
}
