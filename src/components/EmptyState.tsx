import Link from "next/link";

export default function EmptyState() {
  return (
    <div className="py-16 px-8 text-center">
      <div className="mx-auto w-32 h-32 mb-6 relative">
        {/* Decorative SVG: stylised quill on parchment */}
        <svg viewBox="0 0 128 128" className="w-full h-full">
          <defs>
            <linearGradient id="parch" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fdfdfb"/>
              <stop offset="100%" stopColor="#f3ebd2"/>
            </linearGradient>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d4b874"/>
              <stop offset="100%" stopColor="#9a7c44"/>
            </linearGradient>
            <linearGradient id="inkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c3760"/>
              <stop offset="100%" stopColor="#06163a"/>
            </linearGradient>
          </defs>

          {/* Parchment */}
          <rect x="20" y="22" width="78" height="92" rx="3" fill="url(#parch)" stroke="#e6d3a3" strokeWidth="0.8"/>

          {/* Lines on parchment */}
          {[40, 50, 60, 70, 80].map((y) => (
            <line key={y} x1="32" y1={y} x2="86" y2={y} stroke="#d4b874" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.5"/>
          ))}

          {/* Wax seal */}
          <circle cx="38" cy="98" r="9" fill="url(#goldGrad)" />
          <circle cx="38" cy="98" r="9" fill="none" stroke="#76603a" strokeWidth="0.5"/>
          <text x="38" y="101" textAnchor="middle" fontSize="9" fill="#3c3122" fontFamily="serif" fontWeight="600">K</text>

          {/* Quill */}
          <g transform="rotate(35 95 30)">
            <path d="M95 30 L100 90 L94 92 Z" fill="url(#inkGrad)"/>
            <path d="M95 30 Q97 40 96 60 Q95 80 100 90" stroke="#0a1f44" strokeWidth="1.2" fill="none" opacity="0.7"/>
            <line x1="98" y1="40" x2="93" y2="42" stroke="#0a1f44" strokeWidth="0.5" opacity="0.5"/>
            <line x1="99" y1="55" x2="93" y2="57" stroke="#0a1f44" strokeWidth="0.5" opacity="0.5"/>
            <line x1="100" y1="70" x2="94" y2="72" stroke="#0a1f44" strokeWidth="0.5" opacity="0.5"/>
            <circle cx="98.5" cy="30.5" r="2" fill="#b8985a"/>
          </g>

          {/* Sparkles */}
          <g fill="#b8985a">
            <circle cx="14" cy="40" r="1.5"/>
            <circle cx="110" cy="60" r="1"/>
            <circle cx="116" cy="100" r="1.2"/>
            <circle cx="10" cy="84" r="0.8"/>
          </g>
        </svg>
      </div>

      <h3 className="font-serif italic text-2xl text-ink-700">
        A clean ledger.
      </h3>
      <p className="text-sm text-ink-500 mt-2 max-w-md mx-auto leading-relaxed">
        No invitations have been issued yet. When you create one, it will appear here with
        live status as the client opens, completes, and signs.
      </p>

      <Link href="/admin/new" className="btn-primary mt-7 inline-flex">
        <span aria-hidden>＋</span> Create the first invitation
      </Link>

      <div className="flex items-center gap-3 mt-8 max-w-xs mx-auto">
        <span className="h-px flex-1 bg-ink-100" />
        <span className="text-[10px] uppercase tracking-[0.3em] text-ink-300 font-medium">Tip</span>
        <span className="h-px flex-1 bg-ink-100" />
      </div>
      <p className="text-xs text-ink-400 mt-3 max-w-md mx-auto">
        Each invitation carries the fees, payment terms and scope of work you set, merged into
        the engagement agreement the client signs.
      </p>
    </div>
  );
}
