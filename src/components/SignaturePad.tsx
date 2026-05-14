"use client";

import { useEffect, useRef, useState } from "react";
import SignaturePadLib from "signature_pad";

type Props = {
  onChange: (dataUrl: string | null) => void;
};

export default function SignaturePad({ onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePadLib | null>(null);
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const resize = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      canvas.getContext("2d")!.scale(ratio, ratio);
      padRef.current?.clear();
      setHasSignature(false);
      onChange(null);
    };
    padRef.current = new SignaturePadLib(canvas, {
      backgroundColor: "rgb(255,255,255)",
      penColor: "rgb(10,31,68)",
      minWidth: 0.6,
      maxWidth: 2.2
    });
    padRef.current.addEventListener("endStroke", () => {
      const pad = padRef.current!;
      const empty = pad.isEmpty();
      setHasSignature(!empty);
      onChange(empty ? null : pad.toDataURL("image/png"));
    });
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [onChange]);

  const clear = () => {
    padRef.current?.clear();
    setHasSignature(false);
    onChange(null);
  };

  return (
    <div>
      <div className="relative rounded-xl border-2 border-dashed border-ink-200 bg-white overflow-hidden transition hover:border-ink-300">
        {!hasSignature && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="font-serif italic text-3xl text-ink-200">Sign here</div>
              <div className="text-[10px] uppercase tracking-[0.3em] text-ink-300 mt-1">Mouse · finger · stylus</div>
            </div>
          </div>
        )}
        <canvas ref={canvasRef} className="w-full h-52 touch-none cursor-crosshair" />
        <div className="absolute bottom-2 left-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-ink-300 pointer-events-none">
          <span className="h-px w-6 bg-ink-200" />
          <span>{hasSignature ? "Signed" : "Awaiting signature"}</span>
        </div>
      </div>
      <div className="flex justify-between items-center mt-3">
        <p className="text-xs text-ink-400">Your IP, timestamp, and a SHA-256 hash will be embedded in the audit block of the signed PDF.</p>
        <button type="button" onClick={clear} disabled={!hasSignature} className="btn-ghost text-xs py-1.5 px-3 disabled:opacity-40">
          Clear
        </button>
      </div>
    </div>
  );
}
