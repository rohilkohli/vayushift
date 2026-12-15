"use client";
import { useEffect, useRef } from "react";
import { useLang } from "@/hooks/useLang";
import { usePlaceSearch } from "@/hooks/usePlaceSearch";
import type { Place } from "@/lib/places";

interface Props {
  open: boolean;
  onClose: () => void;
  /** A place was chosen, or typed as coordinates. */
  onPick: (place: Place) => void;
}

/** The matching places as a list of buttons; nothing is rendered when there are none. */
function PlaceResults({ hits, onPick }: { hits: Place[]; onPick: (place: Place) => void }) {
  const { t } = useLang();
  if (hits.length === 0) return null;
  return (
    <ul aria-label={t.searchResults} className="m-0 mt-2 list-none space-y-2 p-0">
      {hits.map((h) => (
        <li key={`${h.lat},${h.lng},${h.name}`}>
          <button type="button" className="chip w-full rounded-2xl px-4 py-3 text-left" onClick={() => onPick(h)}>
            <span className="block font-bold">{h.name}</span>
            <span className="block text-sm">{h.region || `${h.lat}, ${h.lng}`}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Search any place on Earth by name, or type "lat, lng". The preset cities are shortcuts, not a limit. */
export function PlaceSearch({ open, onClose, onPick }: Props) {
  const { t } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const { query, setQuery, hits, message, busy, submit } = usePlaceSearch(onPick);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="place-title"
      className="glass m-auto w-[min(34rem,calc(100%-2rem))] rounded-[2.5rem] border-0 p-0"
    >
      <div className="max-h-[85vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="place-title" className="serif m-0 text-3xl font-medium">
            {t.searchTitle}
          </h2>
          <button type="button" onClick={onClose} className="pill">
            {t.searchClose}
          </button>
        </div>
        <p className="mt-2 text-sm">{t.searchHint}</p>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row" role="search">
          <label className="flex-1 text-sm font-bold">
            {t.searchLabel}
            <input
              className="field"
              type="text"
              autoComplete="off"
              maxLength={80}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
            />
          </label>
          <button type="submit" className="btn-primary sm:self-end" disabled={busy}>
            {busy ? t.searching : t.searchButton}
          </button>
        </form>
        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm">
          {message}
        </p>
        <PlaceResults hits={hits} onPick={onPick} />
      </div>
    </dialog>
  );
}
