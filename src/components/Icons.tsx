type Props = { className?: string; size?: number };

const base = (size: number) => ({
  width: size, height: size, viewBox: "0 0 24 24",
  fill: "none", stroke: "currentColor", strokeWidth: 1.6,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const
});

export const InboxIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2"/>
    <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>
  </svg>
);

export const HourglassIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M5 22h14"/><path d="M5 2h14"/>
    <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/>
    <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>
  </svg>
);

export const CheckCircleIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
    <polyline points="22 4 12 14.01 9 11.01"/>
  </svg>
);

export const TrendingIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
    <polyline points="17 6 23 6 23 12"/>
  </svg>
);

export const SparkleIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);

export const ScalesIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3v18"/>
    <path d="M5 7h14"/>
    <path d="M3 11l3-7 3 7"/>
    <path d="M15 11l3-7 3 7"/>
    <path d="M3 11a3 3 0 0 0 6 0"/>
    <path d="M15 11a3 3 0 0 0 6 0"/>
    <path d="M9 21h6"/>
  </svg>
);

export const PlusIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <line x1="12" y1="5" x2="12" y2="19"/>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);

export const SearchIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <circle cx="11" cy="11" r="7"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);

export const ShieldIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

export const LockIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="11" width="18" height="11" rx="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);

export const FileSignedIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
    <path d="M9 17l2 2 4-4"/>
  </svg>
);

export const ClockIcon = ({ className, size = 18 }: Props) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>
);

export const ArrowRightIcon = ({ className, size = 14 }: Props) => (
  <svg {...base(size)} className={className}>
    <line x1="5" y1="12" x2="19" y2="12"/>
    <polyline points="12 5 19 12 12 19"/>
  </svg>
);
