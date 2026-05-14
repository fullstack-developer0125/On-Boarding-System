type Props = { tone?: "dark" | "light"; size?: "sm" | "md" | "lg" };

export default function Wordmark({ tone = "dark", size = "md" }: Props) {
  const colorMain = tone === "light" ? "text-white" : "text-ink-900";
  const colorMuted = tone === "light" ? "text-white/60" : "text-ink-400";
  const colorRule = tone === "light" ? "bg-gold/70" : "bg-gold";
  const sz = size === "lg" ? "text-3xl" : size === "sm" ? "text-base" : "text-xl";
  const subSz = size === "lg" ? "text-[11px]" : "text-[10px]";

  return (
    <div className="inline-flex flex-col">
      <div className={`flex items-baseline gap-2 ${colorMain} font-serif ${sz} leading-none`}>
        <span className="font-medium">Kadernani</span>
        <span className={`${colorMuted} text-[0.6em] uppercase tracking-[0.3em] font-sans not-italic`}>&amp;&nbsp;Co.</span>
      </div>
      <div className="flex items-center gap-2 mt-1.5">
        <span className={`h-px w-6 ${colorRule}`} />
        <span className={`${colorMuted} ${subSz} uppercase tracking-[0.25em] font-medium`}>
          Legal Consultants · Dubai
        </span>
      </div>
    </div>
  );
}
