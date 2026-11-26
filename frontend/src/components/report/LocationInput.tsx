"use client";

import { LocateFixed, MapPin, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Field, inputClass, Spinner } from "../ui";

export interface Coords {
  lat: number;
  lng: number;
}

interface Place {
  label: string;
  lat: number;
  lng: number;
}

interface Props {
  value: string;
  onChange: (text: string) => void;
  coords: Coords | null;
  onCoords: (c: Coords | null) => void;
}

export function LocationInput({ value, onChange, coords, onCoords }: Props) {
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const typed = useRef(false); // only search for text the person typed, not text we filled in ourselves

  useEffect(() => {
    if (!typed.current || value.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await api.get<{ items: Place[] }>(`/api/geo/search?q=${encodeURIComponent(value.trim())}`, ctrl.signal);
        setSuggestions(r.items);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setSuggestions([]);
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value]);

  const useMyLocation = () => {
    setError(null);
    if (!navigator.geolocation) return setError("Your browser can't share its location. Type the address instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords: c }) => {
        const here = { lat: c.latitude, lng: c.longitude };
        onCoords(here);
        typed.current = false;
        try {
          const r = await api.get<{ label: string | null }>(`/api/geo/reverse?lat=${here.lat}&lng=${here.lng}`);
          onChange(r.label ?? `${here.lat.toFixed(5)}, ${here.lng.toFixed(5)}`);
        } catch (e) {
          onChange(`${here.lat.toFixed(5)}, ${here.lng.toFixed(5)}`);
          if (e instanceof ApiError && e.status !== 502) setError(e.message);
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. You can still type the address."
            : "We couldn't get your location. Type the address instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  };

  const pick = (p: Place) => {
    typed.current = false;
    onChange(p.label);
    onCoords({ lat: p.lat, lng: p.lng });
    setSuggestions([]);
  };

  return (
    <Field label="Where did it happen?" htmlFor="location" hint="Optional, but it helps a lot. Coordinates are only visible to staff.">
      <div className="relative">
        <input
          id="location"
          type="text"
          value={value}
          onChange={(e) => {
            typed.current = true;
            onChange(e.target.value);
          }}
          placeholder="Street, area or landmark"
          autoComplete="off"
          role="combobox"
          aria-expanded={suggestions.length > 0}
          aria-controls="location-suggestions"
          className={`${inputClass} pr-28`}
        />
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5 rounded-lg bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-400 transition hover:bg-sky-500/20 disabled:opacity-50"
        >
          {locating ? <Spinner className="h-4 w-4" /> : <LocateFixed className="h-4 w-4" aria-hidden />}
          Use mine
        </button>
        {(suggestions.length > 0 || searching) && (
          <ul id="location-suggestions" role="listbox" className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
            {searching && suggestions.length === 0 && <li className="p-3 text-sm text-zinc-500">Searching…</li>}
            {suggestions.map((s) => (
              <li key={`${s.lat},${s.lng},${s.label}`} role="option" aria-selected={false}>
                <button type="button" onClick={() => pick(s)} className="w-full p-3 text-left text-sm text-zinc-200 hover:bg-zinc-800">
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {coords && (
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
          <MapPin className="h-3.5 w-3.5" aria-hidden /> Map position attached
          <button type="button" onClick={() => onCoords(null)} aria-label="Remove map position" className="rounded-full p-0.5 hover:bg-emerald-500/20">
            <X className="h-3.5 w-3.5" />
          </button>
        </p>
      )}
      {error && <p className="mt-2 text-xs text-amber-400" role="alert">{error}</p>}
    </Field>
  );
}
