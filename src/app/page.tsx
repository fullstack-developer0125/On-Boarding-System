import Link from "next/link";
import {
  ShieldIcon, LockIcon, FileSignedIcon, ScalesIcon,
  ArrowRightIcon, SparkleIcon, ClockIcon
} from "@/components/Icons";
import { Flourish, SectionDivider, Sparkle, Emblem } from "@/components/Decor";

export default function Home() {
  return (
    <main className="min-h-screen relative overflow-hidden">
      {/* ── Ambient background ── */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-40 w-[720px] h-[720px] rounded-full bg-gradient-to-br from-ink-100/60 via-ink-50/40 to-transparent blur-3xl float-slow" />
        <div className="absolute -bottom-40 -right-40 w-[720px] h-[720px] rounded-full bg-gradient-to-tl from-gold-100/60 via-gold-50/30 to-transparent blur-3xl float-slower" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full bg-gradient-to-r from-gold-50/30 via-ink-50/30 to-gold-50/30 blur-3xl opacity-60" />
      </div>

      {/* Floating sparkles */}
      <Sparkle className="absolute top-[18%] left-[12%] w-3 h-3 text-gold-500 twinkle hidden md:block" />
      <Sparkle className="absolute top-[28%] right-[14%] w-2 h-2 text-gold-400 twinkle-2 hidden md:block" />
      <Sparkle className="absolute top-[60%] left-[8%] w-2.5 h-2.5 text-gold-500 twinkle-3 hidden md:block" />
      <Sparkle className="absolute top-[44%] right-[10%] w-2 h-2 text-gold-400 twinkle hidden md:block" />

      {/* Gold hairlines top & bottom */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />

      {/* ─────────── HERO ─────────── */}
      <section className="relative max-w-5xl mx-auto px-6 pt-16 md:pt-24 pb-12 text-center">
        {/* Crest with rotating ring */}
        <div className="inline-flex items-center justify-center mb-10 relative animate-fade-in">
          <span className="absolute inset-0 rounded-full border border-gold/20 spin-slow" style={{ width: 88, height: 88, top: -12, left: -12 }} />
          <Emblem size={56} className="text-gold-600 hidden md:block absolute -left-[120px] top-1/2 -translate-y-1/2 opacity-50" />
          <Emblem size={56} className="text-gold-600 hidden md:block absolute -right-[120px] top-1/2 -translate-y-1/2 opacity-50" />
          <span className="relative w-16 h-16 rounded-full bg-white border border-gold/30 shadow-[0_8px_24px_rgba(184,152,90,0.15)] flex items-center justify-center text-gold-700">
            <ScalesIcon size={26} />
          </span>
        </div>

        {/* Eyebrow */}
        <div className="flex items-center justify-center gap-3 animate-fade-up">
          <Flourish className="text-gold-500" size={64} />
          <p className="text-[10px] uppercase tracking-[0.5em] text-gold-700 font-medium whitespace-nowrap">
            Established Legal Consultancy
          </p>
          <Flourish className="text-gold-500" size={64} flip />
        </div>

        {/* Wordmark */}
        <h1 className="font-serif text-7xl md:text-9xl mt-6 leading-[0.95] text-balance animate-fade-up">
          <span className="block gold-leaf font-medium" style={{ letterSpacing: "-0.02em" }}>
            Kadernani
          </span>
          <span className="block italic font-normal text-ink-700 mt-1 text-5xl md:text-7xl">
            <span className="text-gold-600">&amp;</span> Company
          </span>
        </h1>

        <div className="flex items-center justify-center gap-4 mt-10 animate-fade-up">
          <span className="h-px w-20 bg-gradient-to-r from-transparent to-gold" />
          <span className="text-[11px] uppercase tracking-[0.4em] text-ink-600 font-medium">
            Legal Consultants Ltd
          </span>
          <span className="h-px w-20 bg-gradient-to-l from-transparent to-gold" />
        </div>

        <p className="text-ink-600 mt-12 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto text-balance animate-fade-up font-light">
          A discreet, secure portal for the onboarding of new clients of the firm.
          Access is by invitation only, extended following a personal consultation
          with our team.
        </p>

        {/* Credentials strip */}
        <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto animate-fade-up">
          <Credential label="Jurisdiction" value="United Arab Emirates" />
          <Credential label="Practice" value="Corporate · Compliance" />
          <Credential label="Standards" value="AML · KYC · GDPR" />
          <Credential label="Service" value="Discreet · Bespoke" />
        </div>
      </section>

      <SectionDivider className="my-12" />

      {/* ─────────── INVITATION CARD ─────────── */}
      <section className="relative max-w-4xl mx-auto px-6">
        <div className="card overflow-hidden animate-fade-up shadow-card">
          <div className="grid md:grid-cols-5 gap-0">
            {/* Client side */}
            <div className="md:col-span-3 p-8 md:p-12 relative">
              <div className="flex items-center gap-2">
                <span className="relative flex w-2 h-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70 animate-ping" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-xs uppercase tracking-[0.3em] text-emerald-700 font-medium">
                  Portal active
                </span>
              </div>
              <h2 className="font-serif text-3xl md:text-4xl text-ink-900 mt-4 leading-tight">
                Have an
                <span className="italic text-ink-700"> invitation?</span>
              </h2>
              <p className="text-sm text-ink-600 mt-4 leading-relaxed max-w-md">
                Please use the secure link delivered to your email by our office to begin
                your onboarding. Each link is unique to you and may only be used once.
                Your details are transmitted over HTTPS and stored encrypted at rest.
              </p>
              <p className="text-xs text-ink-500 mt-3 leading-relaxed max-w-md italic">
                Not yet received an invitation? Access to this portal is by invitation only,
                following a personal consultation with our team. Please contact our office
                to schedule a consultation.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                <span className="flex items-center gap-1.5"><LockIcon size={12} /> AES-256 at rest</span>
                <span className="text-ink-200">·</span>
                <span className="flex items-center gap-1.5"><ShieldIcon size={12} /> HTTPS only</span>
                <span className="text-ink-200">·</span>
                <span className="flex items-center gap-1.5"><FileSignedIcon size={12} /> Audit-trail signed</span>
              </div>

              {/* Subtle decorative corner */}
              <Sparkle className="absolute top-4 right-4 w-3 h-3 text-gold-300 twinkle-2" />
            </div>

            {/* Staff side */}
            <div className="md:col-span-2 brand-panel relative p-8 md:p-12 flex flex-col justify-between text-white min-h-[260px]">
              <div className="relative z-10">
                <p className="text-[11px] uppercase tracking-[0.3em] text-gold/90 font-medium">
                  For Staff
                </p>
                <h3 className="font-serif text-2xl md:text-3xl mt-2">Authorised access</h3>
                <p className="text-sm text-white/70 mt-3 leading-relaxed">
                  Manage invitations, review signed engagements, and download client files
                  securely.
                </p>
              </div>
              <Link
                href="/admin/login"
                className="relative z-10 mt-6 inline-flex items-center gap-2 self-start text-sm font-medium text-white border border-white/20 px-4 py-2.5 rounded-lg hover:bg-white/10 hover:border-gold/60 hover:shadow-[0_0_24px_rgba(184,152,90,0.25)] transition-all group"
              >
                Staff sign-in
                <ArrowRightIcon size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <Sparkle className="absolute top-6 right-6 w-3 h-3 text-gold/40 twinkle" />
              <Sparkle className="absolute bottom-6 right-12 w-2 h-2 text-gold/30 twinkle-3" />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── PRACTICE AREAS ─────────── */}
      <section className="relative max-w-5xl mx-auto px-6 mt-20">
        <div className="text-center mb-10">
          <p className="text-[10px] uppercase tracking-[0.45em] text-gold-700 font-medium">
            The firm
          </p>
          <h2 className="font-serif text-4xl md:text-5xl text-ink-900 mt-3 leading-tight">
            Counsel of the highest standard,
            <span className="block italic text-ink-700">delivered with discretion.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <PracticeCard
            icon={<ScalesIcon size={20} />}
            title="Corporate &amp; Commercial"
            body="Formation, structuring, restructuring and cross-border transactions."
          />
          <PracticeCard
            icon={<ShieldIcon size={20} />}
            title="Compliance &amp; AML"
            body="KYC, sanctions screening, regulatory reporting and policy frameworks."
          />
          <PracticeCard
            icon={<FileSignedIcon size={20} />}
            title="Contracts &amp; Drafting"
            body="Engagement letters, retainers, NDAs, and bespoke commercial agreements."
          />
          <PracticeCard
            icon={<SparkleIcon size={20} />}
            title="Advisory &amp; Bespoke"
            body="Confidential strategic advice on private wealth, family office and trusts."
          />
        </div>
      </section>

      {/* ─────────── HOW IT WORKS ─────────── */}
      <section className="relative max-w-5xl mx-auto px-6 mt-20">
        <SectionDivider />
        <div className="text-center mt-10 mb-10">
          <p className="text-[10px] uppercase tracking-[0.45em] text-gold-700 font-medium">
            Onboarding · How it works
          </p>
          <h2 className="font-serif text-3xl md:text-4xl text-ink-900 mt-3">
            Three steps, in confidence.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
          {/* Connecting line */}
          <div className="hidden md:block absolute top-12 left-[16%] right-[16%] h-px bg-gradient-to-r from-transparent via-gold to-transparent" />

          <Step
            n="01"
            title="Consultation"
            body="We meet, discuss the matter, and agree fees, payment terms and scope."
            icon={<ClockIcon size={18} />}
          />
          <Step
            n="02"
            title="Secure invitation"
            body="You receive a single-use encrypted link with your engagement points pre-filled."
            icon={<LockIcon size={18} />}
          />
          <Step
            n="03"
            title="Sign &amp; receive"
            body="Complete KYC, sign electronically, and receive your signed pack by email."
            icon={<FileSignedIcon size={18} />}
          />
        </div>
      </section>

      {/* ─────────── FOOTER ─────────── */}
      <footer className="relative mt-24 border-t border-ink-100 bg-gradient-to-b from-transparent to-sand-200 parchment-noise">
        <div className="relative max-w-5xl mx-auto px-6 py-14">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <h3 className="font-serif text-2xl text-ink-900">Kadernani <span className="italic text-ink-700">&amp; Company</span></h3>
              <p className="text-xs uppercase tracking-[0.25em] text-gold-700 font-medium mt-2">
                Legal Consultants Ltd
              </p>
              <p className="text-sm text-ink-600 mt-4 leading-relaxed max-w-sm">
                A trusted partner to international clients, families and entities.
                Bespoke counsel on corporate, compliance and private matters.
              </p>
            </div>
            <FooterCol title="Office" lines={["Dubai", "United Arab Emirates", "By appointment only"]} />
            <FooterCol title="Standards" lines={["AML / KYC compliant", "Files encrypted at rest", "HTTPS only"]} />
          </div>

          <div className="mt-12 pt-6 border-t border-ink-100/60 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-400">
              © {new Date().getFullYear()} Kadernani &amp; Company Legal Consultants Ltd. All rights reserved.
            </p>
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-ink-400">
              <span>Confidential</span>
              <span className="h-px w-6 bg-ink-200" />
              <span>Privileged</span>
              <span className="h-px w-6 bg-ink-200" />
              <span>UAE Law</span>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

/* ── Sub-components ── */

function Credential({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center md:text-left">
      <p className="text-[9px] uppercase tracking-[0.3em] text-ink-400 font-medium">{label}</p>
      <p className="font-serif text-base text-ink-800 mt-1.5">{value}</p>
    </div>
  );
}

function PracticeCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white border border-ink-100/70 p-6 hover:shadow-glow hover:-translate-y-1 transition-all duration-300">
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-gold/5 to-transparent rounded-bl-full" />
      <div className="relative">
        <span className="inline-flex w-11 h-11 rounded-xl bg-gold-50 ring-1 ring-gold-100 text-gold-700 items-center justify-center group-hover:bg-gold group-hover:text-white group-hover:scale-110 transition-all duration-300">
          {icon}
        </span>
        <h3 className="font-serif text-lg text-ink-900 mt-4" dangerouslySetInnerHTML={{ __html: title }} />
        <p className="text-xs text-ink-500 mt-2 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

function Step({ n, title, body, icon }: { n: string; title: string; body: string; icon: React.ReactNode }) {
  return (
    <div className="relative bg-white rounded-2xl border border-ink-100/70 p-6 text-center shadow-soft hover:shadow-card transition">
      <div className="mx-auto w-24 h-24 relative">
        <div className="absolute inset-0 rounded-full border border-gold/30 spin-slow" />
        <div className="absolute inset-2 rounded-full bg-gradient-to-br from-gold-50 to-white ring-1 ring-gold/20 flex items-center justify-center text-gold-700">
          {icon}
        </div>
        <span className="absolute -top-1 -right-1 font-serif italic text-2xl text-gold-600">{n}</span>
      </div>
      <h3 className="font-serif text-xl text-ink-900 mt-4" dangerouslySetInnerHTML={{ __html: title }} />
      <p className="text-xs text-ink-500 mt-2 leading-relaxed max-w-xs mx-auto">{body}</p>
    </div>
  );
}

function FooterCol({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.3em] text-ink-400 font-medium mb-3">{title}</p>
      <ul className="space-y-1.5 text-sm text-ink-700">
        {lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
    </div>
  );
}
