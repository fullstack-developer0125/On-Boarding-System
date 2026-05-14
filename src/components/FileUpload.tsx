"use client";

import { useRef, useState } from "react";

type Props = {
  category: string;
  label: string;
  required?: boolean;
  accept?: string;
  onChange: (category: string, file: File | null) => void;
};

const MAX_BYTES = 15 * 1024 * 1024;

export default function FileUpload({ category, label, required, accept, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState<string>("");
  const [size, setSize] = useState(0);
  const [error, setError] = useState<string>("");
  const [drag, setDrag] = useState(false);

  const handle = (file: File | null) => {
    setError("");
    if (!file) {
      setFilename("");
      setSize(0);
      onChange(category, null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File exceeds 15MB limit");
      onChange(category, null);
      return;
    }
    setFilename(file.name);
    setSize(file.size);
    onChange(category, file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handle(f);
  };

  return (
    <div>
      <label className="flex items-center gap-2">
        <span>{label}</span>
        {required && <span className="text-[10px] tracking-widest text-red-600">REQUIRED</span>}
      </label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`group cursor-pointer rounded-xl border-2 border-dashed px-4 py-4 transition flex items-center gap-4 ${
          filename
            ? "border-emerald-200 bg-emerald-50/40"
            : drag
              ? "border-ink-400 bg-ink-50"
              : "border-ink-200 hover:border-ink-300 hover:bg-ink-50/40 bg-white"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handle(e.target.files?.[0] ?? null)}
        />
        <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${filename ? "bg-emerald-500 text-white" : "bg-ink-50 text-ink-500 group-hover:bg-ink-100"}`}>
          {filename ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5" /></svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/></svg>
          )}
        </div>
        <div className="flex-1 min-w-0">
          {filename ? (
            <>
              <p className="text-sm font-medium text-ink-900 truncate">{filename}</p>
              <p className="text-xs text-ink-500 mt-0.5">{(size / 1024).toFixed(1)} KB · uploaded</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-ink-700">Click or drop file</p>
              <p className="text-xs text-ink-400 mt-0.5">PDF or image · up to 15MB · stored encrypted</p>
            </>
          )}
        </div>
        {filename && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (inputRef.current) inputRef.current.value = "";
              handle(null);
            }}
            className="text-xs text-ink-400 hover:text-red-600 transition"
          >
            Remove
          </button>
        )}
      </div>
      {error && <p className="field-error">⚠ {error}</p>}
    </div>
  );
}
