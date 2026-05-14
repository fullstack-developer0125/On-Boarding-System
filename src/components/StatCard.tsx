import Sparkline from "./Sparkline";

type Tone = "ink" | "amber" | "emerald" | "gold";

type Props = {
  label: string;
  value: number | string;
  trend?: { values: number[]; delta?: number };
  icon?: React.ReactNode;
  tone?: Tone;
};

const toneMap: Record<Tone, { stripe: string; iconBg: string; iconColor: string; sparkColor: string }> = {
  ink: {
    stripe: "from-ink-700 to-ink-900",
    iconBg: "bg-ink-50 ring-1 ring-ink-100",
    iconColor: "text-ink-700",
    sparkColor: "#0a1f44"
  },
  amber: {
    stripe: "from-amber-400 to-amber-600",
    iconBg: "bg-amber-50 ring-1 ring-amber-100",
    iconColor: "text-amber-700",
    sparkColor: "#d97706"
  },
  emerald: {
    stripe: "from-emerald-400 to-emerald-600",
    iconBg: "bg-emerald-50 ring-1 ring-emerald-100",
    iconColor: "text-emerald-700",
    sparkColor: "#059669"
  },
  gold: {
    stripe: "from-gold-400 to-gold-600",
    iconBg: "bg-gold-50 ring-1 ring-gold-100",
    iconColor: "text-gold-700",
    sparkColor: "#b8985a"
  }
};

export default function StatCard({ label, value, trend, icon, tone = "ink" }: Props) {
  const t = toneMap[tone];
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white border border-ink-100/70 shadow-card hover:shadow-glow transition-all hover:-translate-y-0.5">
      {/* Top stripe */}
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.stripe}`} />

      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-9 h-9 rounded-lg ${t.iconBg} ${t.iconColor} flex items-center justify-center`}>
                {icon}
              </span>
              <span className="text-[10px] uppercase tracking-[0.25em] text-ink-400 font-medium">
                {label}
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-serif text-4xl text-ink-900 leading-none tabular-nums">
                {value}
              </span>
              {trend?.delta !== undefined && (
                <span className={`text-xs font-medium ${trend.delta >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {trend.delta >= 0 ? "↑" : "↓"} {Math.abs(trend.delta)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {trend?.values && trend.values.length > 0 && (
          <div className="mt-4 -mx-1">
            <Sparkline values={trend.values} color={t.sparkColor} className="w-full h-7" />
          </div>
        )}
      </div>

      {/* Hover accent */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-transparent via-transparent to-gold/0 group-hover:to-gold/5 transition-opacity" />
    </div>
  );
}
