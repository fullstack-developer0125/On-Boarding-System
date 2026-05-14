import Link from "next/link";
import { PlusIcon } from "./Icons";

export default function HeroGreeting() {
  const now = new Date();
  const hour = now.getUTCHours() + 4; // UAE is UTC+4
  const localHour = hour % 24;
  const greet = localHour < 12 ? "Good morning" : localHour < 17 ? "Good afternoon" : "Good evening";

  const dateLabel = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  return (
    <div className="relative overflow-hidden rounded-3xl bg-ink-grad text-white">
      {/* Decorative ambient gradient */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-gold/15 via-gold/5 to-transparent blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[400px] h-[400px] rounded-full bg-gradient-to-tr from-white/8 to-transparent blur-3xl" />
        <div className="absolute inset-0" style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px"
        }} />
      </div>

      <div className="relative z-10 p-8 md:p-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.35em] text-gold-300 font-medium">
            <span className="h-px w-8 bg-gold/60" />
            <span>Dashboard · {dateLabel}</span>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl mt-4 leading-tight">
            {greet}, <span className="italic text-white/90">Counsel.</span>
          </h1>
          <p className="text-white/70 mt-3 text-base max-w-2xl leading-relaxed">
            An overview of your client onboarding pipeline. Issue new invitations, monitor
            progress and review signed engagement packs — all from this single screen.
          </p>
        </div>
        <Link href="/admin/new" className="inline-flex items-center gap-2 bg-gold text-white px-5 py-3 rounded-xl shadow-[0_4px_24px_rgba(184,152,90,0.45)] hover:bg-gold-600 hover:shadow-[0_8px_32px_rgba(184,152,90,0.55)] hover:-translate-y-0.5 transition-all font-medium text-sm">
          <PlusIcon size={16} /> New invitation
        </Link>
      </div>
    </div>
  );
}
