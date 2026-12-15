"use client";
import { useCallback, useState } from "react";
import { searchPlaces } from "@/lib/clientApi";
import { normalizePlaceQuery, parseCoordinateText, type Place } from "@/lib/places";
import { useT } from "./useLang";

/**
 * The state behind the place-search dialog: what was typed, the matches, and a one-line message for the live region.
 * Typed coordinates skip the geocoder and are handed straight to `onPick`.
 */
export function usePlaceSearch(onPick: (place: Place) => void) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Place[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const coords = parseCoordinateText(query);
      if (coords) return onPick({ name: `${coords.lat}, ${coords.lng}`, region: "", ...coords });
      const q = normalizePlaceQuery(query);
      if (!q) return setMessage(t.searchTooShort);
      setBusy(true);
      setHits([]);
      setMessage(t.searching);
      try {
        const found = await searchPlaces(q);
        setHits(found);
        setMessage(found.length ? t.searchFound(found.length) : t.searchNone);
      } catch {
        setMessage(t.searchUnavailable);
      } finally {
        setBusy(false);
      }
    },
    [query, onPick, t],
  );

  return { query, setQuery, hits, message, busy, submit };
}
