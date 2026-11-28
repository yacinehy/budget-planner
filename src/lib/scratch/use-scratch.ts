"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { Cents } from "@/lib/budget";
import type { EntryKind, TapeEntry } from "./tape";

const SAVE_DELAY_MS = 500;

export interface Scratch {
  status: "loading" | "ready" | "error";
  error: string | null;
  /** Montant de départ saisi ; null tant que le champ est vide. */
  start: Cents | null;
  entries: TapeEntry[];
  setStart: (cents: Cents | null) => void;
  add: (entry: Omit<TapeEntry, "id">) => Promise<TapeEntry | null>;
  update: (id: string, patch: Partial<Omit<TapeEntry, "id">>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  dismissError: () => void;
}

/** Charge et enregistre la calculette libre de l'utilisateur connecté. */
export function useScratch(): Scratch {
  const [status, setStatus] = useState<Scratch["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [start, setStartState] = useState<Cents | null>(null);
  const [entries, setEntries] = useState<TapeEntry[]>([]);

  // Le montant de départ est enregistré une demi-seconde après la dernière frappe.
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; cents: Cents } | null>(null);

  const saveStart = useCallback(async (cents: Cents) => {
    const { error: err } = await getSupabase()
      .from("scratch_sheets")
      .upsert({ starting_cents: cents, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (err) setError(`Montant de départ non enregistré : ${err.message}`);
  }, []);

  useEffect(() => {
    let alive = true;
    const sb = getSupabase();
    Promise.all([
      sb.from("scratch_sheets").select("starting_cents").maybeSingle(),
      sb.from("scratch_entries").select("id,kind,label,amount_cents").order("created_at").order("id"),
    ]).then(([sheet, rows]) => {
      if (!alive) return;
      const failure = sheet.error ?? rows.error;
      if (failure) {
        setError(failure.message);
        setStatus("error");
        return;
      }
      setStartState(sheet.data?.starting_cents || null);
      setEntries((rows.data ?? []) as TapeEntry[]);
      setStatus("ready");
    });
    return () => {
      alive = false;
      // Si on quitte la page pendant le délai, on enregistre quand même.
      const waiting = pending.current;
      if (waiting) {
        clearTimeout(waiting.timer);
        void saveStart(waiting.cents);
      }
    };
  }, [saveStart]);

  const setStart = useCallback(
    (cents: Cents | null) => {
      setStartState(cents);
      if (pending.current) clearTimeout(pending.current.timer);
      const value = cents ?? 0;
      pending.current = {
        cents: value,
        timer: setTimeout(() => {
          pending.current = null;
          void saveStart(value);
        }, SAVE_DELAY_MS),
      };
    },
    [saveStart],
  );

  const add = useCallback<Scratch["add"]>(async (entry) => {
    const { data, error: err } = await getSupabase()
      .from("scratch_entries")
      .insert(entry)
      .select("id,kind,label,amount_cents")
      .single();
    if (err || !data) {
      setError(`Ligne non ajoutée : ${err?.message ?? "réponse vide"}`);
      return null;
    }
    setEntries((list) => [...list, data as TapeEntry]);
    return data as TapeEntry;
  }, []);

  const update = useCallback<Scratch["update"]>(async (id, patch) => {
    let snapshot: TapeEntry[] = [];
    setEntries((list) => {
      snapshot = list;
      return list.map((e) => (e.id === id ? { ...e, ...patch } : e));
    });
    const { error: err } = await getSupabase().from("scratch_entries").update(patch).eq("id", id);
    if (err) {
      setEntries(snapshot);
      setError(`Modification non enregistrée : ${err.message}`);
    }
  }, []);

  const remove = useCallback<Scratch["remove"]>(async (id) => {
    let snapshot: TapeEntry[] = [];
    setEntries((list) => {
      snapshot = list;
      return list.filter((e) => e.id !== id);
    });
    const { error: err } = await getSupabase().from("scratch_entries").delete().eq("id", id);
    if (err) {
      setEntries(snapshot);
      setError(`Suppression impossible : ${err.message}`);
    }
  }, []);

  const clear = useCallback<Scratch["clear"]>(async () => {
    let snapshot: TapeEntry[] = [];
    setEntries((list) => {
      snapshot = list;
      return [];
    });
    // La RLS limite la suppression aux lignes de l'utilisateur connecté.
    const { error: err } = await getSupabase().from("scratch_entries").delete().not("user_id", "is", null);
    if (err) {
      setEntries(snapshot);
      setError(`Lignes non effacées : ${err.message}`);
    }
  }, []);

  return { status, error, start, entries, setStart, add, update, remove, clear, dismissError: () => setError(null) };
}

export type { EntryKind };
