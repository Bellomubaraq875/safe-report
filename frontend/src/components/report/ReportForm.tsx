"use client";

import { AlertTriangle, Info, Sparkles } from "lucide-react";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL, type Category, type ReportType } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Alert, Field, inputClass, primaryButton, secondaryButton, Spinner } from "../ui";
import { EvidenceUploader, type Evidence } from "./EvidenceUploader";
import { LocationInput, type Coords } from "./LocationInput";

interface Props {
  onSubmitted: (trackingId: string) => void;
}

type Errors = Partial<Record<"type" | "category" | "title" | "description" | "latitude", string>>;

const DESCRIPTION_MAX = 4000;

export function ReportForm({ onSubmitted }: Props) {
  const [type, setType] = useState<ReportType | "">("");
  const [category, setCategory] = useState<Category | "">("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [files, setFiles] = useState<Evidence[]>([]);
  const [website, setWebsite] = useState(""); // honeypot
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [aiNote, setAiNote] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  function validate(): Errors {
    const e: Errors = {};
    if (!type) e.type = "Choose whether this is an emergency.";
    if (!category) e.category = "Choose what kind of incident this is.";
    if (title.trim().length < 5) e.title = "Give the report a short title (at least 5 characters).";
    if (description.trim().length < 10) e.description = "Describe what happened (at least 10 characters).";
    return e;
  }

  async function suggestFromPhoto() {
    const first = files[0];
    if (!first) return;
    setAnalysing(true);
    setAiNote(null);
    try {
      const form = new FormData();
      form.append("image", first.blob, first.name);
      const r = await api.upload<{ title: string; category: Category; description: string; looksLikeEmergency: boolean }>("/api/ai/analyze-image", form);
      // Only fill what the person hasn't written themselves; never overwrite their words.
      if (!title.trim()) setTitle(r.title);
      if (!description.trim()) setDescription(r.description);
      if (!category) setCategory(r.category);
      if (!type && r.looksLikeEmergency) setType("EMERGENCY");
      setAiNote({ tone: "info", text: "Suggestions added to any empty fields. Please check them and fix anything that's wrong." });
    } catch (err) {
      setAiNote({ tone: "error", text: err instanceof ApiError ? err.message : "Photo analysis failed. Please fill in the form manually." });
    } finally {
      setAnalysing(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(Object.keys(found)[0] === "type" ? "type-group" : Object.keys(found)[0]!)?.focus();
      return;
    }

    const form = new FormData();
    form.append("type", type);
    form.append("category", category);
    form.append("title", title.trim());
    form.append("description", description.trim());
    if (location.trim()) form.append("locationText", location.trim());
    if (coords) {
      form.append("latitude", String(coords.lat));
      form.append("longitude", String(coords.lng));
    }
    if (website) form.append("website", website);
    files.forEach((f) => form.append("evidence", f.blob, f.name));

    setSubmitting(true);
    try {
      const r = await api.upload<{ trackingId: string }>("/api/reports", form);
      files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      onSubmitted(r.trackingId);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors((prev) => ({ ...prev, ...(err.fields as Errors | undefined) }));
        setFormError(err.message);
      } else setFormError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const typeCard = (value: ReportType, label: string, sub: string, tone: "red" | "orange") => {
    const active = type === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => setType(value)}
        className={cn(
          "rounded-2xl border-2 p-5 text-left transition",
          active
            ? tone === "red"
              ? "border-red-500 bg-red-500/15"
              : "border-orange-500 bg-orange-500/15"
            : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-600",
        )}
      >
        <span className={cn("flex items-center gap-2 font-medium", tone === "red" ? "text-red-400" : "text-orange-400")}>
          {tone === "red" ? <AlertTriangle className="h-5 w-5" aria-hidden /> : <Info className="h-5 w-5" aria-hidden />}
          {label}
        </span>
        <span className="mt-1 block text-xs text-zinc-400">{sub}</span>
      </button>
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-7">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-zinc-300">Is this an emergency?</legend>
        <div id="type-group" tabIndex={-1} role="radiogroup" aria-label="Report type" className="grid gap-3 sm:grid-cols-2">
          {typeCard("EMERGENCY", "Emergency", "Happening now or someone is at risk", "red")}
          {typeCard("NON_EMERGENCY", "Not an emergency", "Already happened, or general report", "orange")}
        </div>
        {errors.type && <p className="mt-1.5 text-xs text-red-400" role="alert">{errors.type}</p>}
        {type === "EMERGENCY" && (
          <p className="mt-3 text-xs leading-relaxed text-red-300">If someone is in immediate danger, call your emergency number now. Staff may not see this report straight away.</p>
        )}
      </fieldset>

      <Field label="What kind of incident?" htmlFor="category" error={errors.category}>
        <select id="category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className={inputClass}>
          <option value="">Select a category</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
          ))}
        </select>
      </Field>

      <EvidenceUploader files={files} onChange={setFiles} />
      {files.length > 0 && (
        <div>
          <button type="button" onClick={suggestFromPhoto} disabled={analysing} className={secondaryButton}>
            {analysing ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-sky-400" aria-hidden />}
            Suggest details from the first photo
          </button>
          <p className="mt-1.5 text-xs text-zinc-500">Optional. The photo is analysed by an AI service, if the site has one set up. Hidden details are removed first.</p>
          {aiNote && <div className="mt-3"><Alert tone={aiNote.tone}>{aiNote.text}</Alert></div>}
        </div>
      )}

      <Field label="Short title" htmlFor="title" error={errors.title}>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Fire at the market on Adeola Street" className={inputClass} />
      </Field>

      <Field label="What happened?" htmlFor="description" error={errors.description} hint="Include what you saw, how many people, and whether it's still going on.">
        <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={5} maxLength={DESCRIPTION_MAX} className={inputClass} />
        <p className="mt-1 text-right text-xs text-zinc-600">{description.length}/{DESCRIPTION_MAX}</p>
      </Field>

      <LocationInput value={location} onChange={setLocation} coords={coords} onCoords={setCoords} />

      {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {formError && <Alert>{formError}</Alert>}

      <button type="submit" disabled={submitting} className={cn(primaryButton, "w-full")}>
        {submitting ? <><Spinner className="h-4 w-4" /> Sending…</> : "Send report"}
      </button>
      <p className="text-center text-xs text-zinc-500">No account or personal details needed. You&apos;ll get a private tracking code after sending.</p>
    </form>
  );
}
