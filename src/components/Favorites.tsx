"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import Icon from "./Icon";

const key = "vilafincas:favoritos";
const changed = "vf-favorites";
let fallback = "[]";
let memoryOnly = false;

function read() {
  try {
    return memoryOnly ? fallback : localStorage.getItem(key) ?? "[]";
  } catch {
    return fallback;
  }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(changed, update);
  };
}

function parse(raw: string | null): string[] {
  try {
    const ids = JSON.parse(raw ?? "[]");
    return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function toggle(id: string) {
  const previous = parse(read());
  const updated = previous.includes(id) ? previous.filter(x => x !== id) : [id, ...previous];
  fallback = JSON.stringify(updated);
  try {
    localStorage.setItem(key, fallback);
  } catch {
    memoryOnly = true;
  }
  window.dispatchEvent(new Event(changed));
}

export function useFavorites() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const ids = useMemo(() => parse(raw), [raw]);
  return { ids, ready: raw !== null };
}

export function FavoritesLink() {
  const { ids } = useFavorites();
  return (
    <Link href="/favoritos" className="vf-favorites" aria-label={`Mis favoritos (${ids.length})`} title="Favoritos y comparador">
      <Icon name="heart" size={22} />
      {ids.length > 0 && <span>{ids.length}</span>}
    </Link>
  );
}

export function SaveHome({ id, title, compact = false }: { id: string; title: string; compact?: boolean }) {
  const { ids } = useFavorites();
  const saved = ids.includes(id);
  const action = saved ? "Quitar de favoritos" : "Guardar en favoritos";
  return (
    <button className={`vf-save${compact ? " compact" : ""}`} type="button" aria-pressed={saved}
      title={action} aria-label={`${action} · ${title}`} onClick={() => toggle(id)}>
      <Icon name="heart" size={19} />
      {!compact && (saved ? "Guardado" : "Guardar")}
    </button>
  );
}
