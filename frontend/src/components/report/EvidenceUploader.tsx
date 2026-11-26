"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatBytes, shrinkImage } from "@/lib/image";
import { cn } from "@/lib/utils";
import { Spinner } from "../ui";

export interface Evidence {
  id: string;
  blob: Blob;
  name: string;
  previewUrl: string;
}

interface Props {
  files: Evidence[];
  onChange: (files: Evidence[]) => void;
  max?: number;
}

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export function EvidenceUploader({ files, onChange, max = 5 }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef(files);
  latest.current = files;

  // Release preview URLs when the component goes away.
  useEffect(() => () => latest.current.forEach((f) => URL.revokeObjectURL(f.previewUrl)), []);

  async function add(list: FileList | File[]) {
    setMessage(null);
    const incoming = Array.from(list);
    const valid = incoming.filter((f) => ACCEPT.includes(f.type));
    if (valid.length < incoming.length) setMessage("Only JPEG, PNG or WebP photos can be attached.");
    const room = max - files.length;
    if (valid.length > room) setMessage(`You can attach up to ${max} photos.`);
    const chosen = valid.slice(0, Math.max(0, room));
    if (chosen.length === 0) return;

    setBusy(true);
    try {
      const added = await Promise.all(
        chosen.map(async (f) => {
          const blob = await shrinkImage(f);
          return { id: crypto.randomUUID(), blob, name: f.name.replace(/\.[^.]+$/, "") + (blob.type === "image/jpeg" ? ".jpg" : f.name.slice(f.name.lastIndexOf("."))), previewUrl: URL.createObjectURL(blob) };
        }),
      );
      onChange([...files, ...added]);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function remove(id: string) {
    const f = files.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.previewUrl);
    onChange(files.filter((x) => x.id !== id));
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-medium text-zinc-300">Photos (optional)</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void add(e.dataTransfer.files);
        }}
        className={cn("rounded-2xl border-2 border-dashed p-6 text-center transition", dragging ? "border-sky-500/60 bg-sky-500/5" : "border-zinc-700 hover:border-sky-500/40")}
      >
        <input ref={inputRef} id="evidence" type="file" accept={ACCEPT.join(",")} multiple className="sr-only" onChange={(e) => e.target.files && void add(e.target.files)} />
        <label htmlFor="evidence" className="flex cursor-pointer flex-col items-center gap-2 text-sm text-zinc-400">
          {busy ? <Spinner className="h-8 w-8 text-sky-400" /> : <ImagePlus className="h-8 w-8 text-zinc-500" aria-hidden />}
          <span>{busy ? "Preparing photos…" : "Tap to add photos, or drop them here"}</span>
          <span className="text-xs text-zinc-500">Up to {max}. Hidden details like GPS position are removed.</span>
        </label>
      </div>
      {message && <p className="mt-2 text-xs text-amber-400" role="alert">{message}</p>}
      {files.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {files.map((f) => (
            <li key={f.id} className="group relative overflow-hidden rounded-xl border border-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.previewUrl} alt={`Attached photo ${f.name}`} className="h-28 w-full object-cover" />
              <div className="flex items-center justify-between bg-black/70 px-2 py-1 text-xs text-zinc-400">
                <span>{formatBytes(f.blob.size)}</span>
                <button type="button" onClick={() => remove(f.id)} aria-label={`Remove photo ${f.name}`} className="rounded p-1 text-zinc-400 hover:bg-red-500/20 hover:text-red-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
