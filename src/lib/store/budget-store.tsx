"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import {
  budgetMonthOf,
  type BudgetData,
  type MonthKey,
  type MonthOverride,
  type OneOffIncome,
  type OverrideScope,
  type RecurringItem,
  type SavingsBalance,
  type SimulationPick,
  type StartingPoint,
  type UnexpectedExpense,
  type Voucher,
  type WishlistItem,
} from "@/lib/budget";

type Table =
  | "recurring_items"
  | "month_overrides"
  | "vouchers"
  | "wishlist_items"
  | "unexpected_expenses"
  | "one_off_incomes"
  | "savings_balances";

type ListKey = "items" | "overrides" | "vouchers" | "wishes" | "unexpected" | "oneOff" | "savings";

const TABLE_OF: Record<ListKey, Table> = {
  items: "recurring_items",
  overrides: "month_overrides",
  vouchers: "vouchers",
  wishes: "wishlist_items",
  unexpected: "unexpected_expenses",
  oneOff: "one_off_incomes",
  savings: "savings_balances",
};

type Row<K extends ListKey> = BudgetData[K][number];

const EMPTY: BudgetData = {
  items: [],
  overrides: [],
  vouchers: [],
  wishes: [],
  unexpected: [],
  oneOff: [],
  savings: [],
  payday: null,
  carryFrom: null,
  start: null,
  contingencyMonthly: 0,
};

export function todayIso(now = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

interface BudgetStore {
  status: "loading" | "ready" | "error";
  error: string | null;
  data: BudgetData;
  month: MonthKey;
  setMonth: (m: MonthKey) => void;
  today: string;
  /** Mois de budget en cours aujourd'hui (le mois suivant dès le jour de paie). */
  thisMonth: MonthKey;
  /** Envies cochées dans la simulation (le plan enregistré tant qu'on n'a rien touché). */
  picks: Map<string, SimulationPick>;
  /** Vrai si la simulation s'écarte du plan enregistré. */
  picksDirty: boolean;
  setPicks: (p: Map<string, SimulationPick>) => void;
  resetPicks: () => void;
  dismissError: () => void;
  insert: <K extends ListKey>(key: K, row: Omit<Row<K>, "id">) => Promise<Row<K> | null>;
  /** Ajoute plusieurs lignes d'un coup ; renvoie le nombre ajouté (0 en cas d'échec). */
  insertMany: <K extends ListKey>(key: K, rows: Omit<Row<K>, "id">[]) => Promise<number>;
  update: <K extends ListKey>(key: K, id: string, patch: Partial<Row<K>>) => Promise<void>;
  remove: <K extends ListKey>(key: K, id: string) => Promise<void>;
  setOverride: (
    itemId: string,
    month: MonthKey,
    scope: OverrideScope,
    value: { amount_cents: number | null; skipped: boolean } | null,
  ) => Promise<void>;
  setContingency: (cents: number) => Promise<void>;
  setPayday: (day: number | null) => Promise<void>;
  /** Active le report à partir de `month` (ce mois ne reçoit rien, les suivants oui), ou le coupe avec null. */
  setCarryFrom: (month: MonthKey | null) => Promise<void>;
  /** Déclare la situation de départ (le report démarre alors de ce mois) et affiche ce mois. */
  setStart: (start: StartingPoint) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<BudgetStore | null>(null);

export function useBudget(): BudgetStore {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBudget doit être utilisé dans <BudgetProvider>");
  return ctx;
}

/** Envies planifiées → sélection initiale de la simulation. */
export function picksFromPlan(wishes: WishlistItem[]): Map<string, SimulationPick> {
  return new Map(
    wishes
      .filter((w) => w.status === "planned" && w.target_month)
      .map((w) => [w.id, { startMonth: w.target_month!, spread: w.spread_months }]),
  );
}

async function loadAll(): Promise<BudgetData> {
  const sb = getSupabase();
  const [items, overrides, vouchers, wishes, unexpected, oneOff, savings, settings] = await Promise.all([
    sb.from("recurring_items").select("*").order("created_at"),
    sb.from("month_overrides").select("*"),
    sb.from("vouchers").select("*").order("expires_on"),
    sb.from("wishlist_items").select("*").order("created_at"),
    sb.from("unexpected_expenses").select("*").order("spent_on", { ascending: false }),
    sb.from("one_off_incomes").select("*").order("received_on", { ascending: false }),
    sb.from("savings_balances").select("*").order("noted_on"),
    sb.from("user_settings").select("contingency_monthly_cents, pay_day, carry_from, start_month, start_date, start_amount_cents").maybeSingle(),
  ]);
  const firstError = [items, overrides, vouchers, wishes, unexpected, oneOff, savings, settings].find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);
  return {
    items: (items.data ?? []) as RecurringItem[],
    overrides: (overrides.data ?? []) as MonthOverride[],
    vouchers: (vouchers.data ?? []) as Voucher[],
    wishes: (wishes.data ?? []) as WishlistItem[],
    unexpected: (unexpected.data ?? []) as UnexpectedExpense[],
    oneOff: (oneOff.data ?? []) as OneOffIncome[],
    savings: (savings.data ?? []) as SavingsBalance[],
    payday: settings.data?.pay_day ?? null,
    carryFrom: settings.data?.carry_from ?? null,
    start:
      settings.data?.start_month && settings.data.start_date && settings.data.start_amount_cents !== null
        ? { month: settings.data.start_month, date: settings.data.start_date, amountCents: settings.data.start_amount_cents }
        : null,
    contingencyMonthly: settings.data?.contingency_monthly_cents ?? 0,
  };
}

export function BudgetProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<BudgetStore["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<BudgetData>(EMPTY);
  // Mois et date du jour sont lus dans le navigateur, jamais au pré-rendu (sinon ils resteraient figés).
  const [month, setMonth] = useState<MonthKey>("");
  const [today, setToday] = useState("");
  const [draftPicks, setDraftPicks] = useState<Map<string, SimulationPick> | null>(null);
  const planPicks = useMemo(() => picksFromPlan(data.wishes), [data.wishes]);
  const picks = draftPicks ?? planPicks;

  useEffect(() => {
    let alive = true;
    loadAll()
      .then((d) => {
        if (!alive) return;
        setData(d);
        const now = todayIso();
        setToday(now);
        setMonth(budgetMonthOf(now, d.payday));
        setStatus("ready");
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(e.message);
        setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  /** Applique un changement local tout de suite, puis l'annule si Supabase refuse. */
  const optimistic = useCallback(
    async (apply: (d: BudgetData) => BudgetData, persist: () => PromiseLike<{ error: { message: string } | null }>) => {
      let snapshot: BudgetData = EMPTY;
      setData((d) => {
        snapshot = d;
        return apply(d);
      });
      const { error: err } = await persist();
      if (err) {
        setData(snapshot);
        setError(`Modification non enregistrée : ${err.message}`);
      }
    },
    [],
  );

  const insert = useCallback<BudgetStore["insert"]>(async (key, row) => {
    const { data: created, error: err } = await getSupabase()
      .from(TABLE_OF[key])
      .insert(row)
      .select("*")
      .single();
    if (err || !created) {
      setError(`Ajout impossible : ${err?.message ?? "réponse vide"}`);
      return null;
    }
    setData((d) => ({ ...d, [key]: [...d[key], created] }));
    return created as Row<typeof key>;
  }, []);

  const insertMany = useCallback<BudgetStore["insertMany"]>(async (key, rows) => {
    if (rows.length === 0) return 0;
    const { data: created, error: err } = await getSupabase().from(TABLE_OF[key]).insert(rows).select("*");
    if (err || !created) {
      setError(`Import impossible : ${err?.message ?? "réponse vide"}`);
      return 0;
    }
    setData((d) => ({ ...d, [key]: [...d[key], ...created] }));
    return created.length;
  }, []);

  const update = useCallback<BudgetStore["update"]>(
    (key, id, patch) =>
      optimistic(
        (d) => ({ ...d, [key]: (d[key] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }),
        () => getSupabase().from(TABLE_OF[key]).update(patch).eq("id", id),
      ),
    [optimistic],
  );

  const remove = useCallback<BudgetStore["remove"]>(
    (key, id) =>
      optimistic(
        (d) => ({
          ...d,
          [key]: (d[key] as { id: string }[]).filter((r) => r.id !== id),
          // Supprimer une ligne supprime aussi ses surcharges (cascade côté base).
          overrides: key === "items" ? d.overrides.filter((o) => o.item_id !== id) : d.overrides,
        }),
        () => getSupabase().from(TABLE_OF[key]).delete().eq("id", id),
      ),
    [optimistic],
  );

  const setOverride = useCallback<BudgetStore["setOverride"]>(
    async (itemId, m, scope, value) => {
      const sb = getSupabase();
      const matches = (o: MonthOverride) => o.item_id === itemId && o.month === m && o.scope === scope;
      if (value === null) {
        await optimistic(
          (d) => ({ ...d, overrides: d.overrides.filter((o) => !matches(o)) }),
          () => sb.from("month_overrides").delete().match({ item_id: itemId, month: m, scope }),
        );
        return;
      }
      const { data: saved, error: err } = await sb
        .from("month_overrides")
        .upsert({ item_id: itemId, month: m, scope, ...value }, { onConflict: "item_id,month,scope" })
        .select("*")
        .single();
      if (err || !saved) {
        setError(`Modification non enregistrée : ${err?.message ?? "réponse vide"}`);
        return;
      }
      setData((d) => ({ ...d, overrides: [...d.overrides.filter((o) => !matches(o)), saved as MonthOverride] }));
    },
    [optimistic],
  );

  const setContingency = useCallback<BudgetStore["setContingency"]>(
    (cents) =>
      optimistic(
        (d) => ({ ...d, contingencyMonthly: cents }),
        async () => {
          const { data: auth } = await getSupabase().auth.getUser();
          return getSupabase()
            .from("user_settings")
            .upsert({ user_id: auth.user?.id, contingency_monthly_cents: cents, updated_at: new Date().toISOString() });
        },
      ),
    [optimistic],
  );

  const setCarryFrom = useCallback<BudgetStore["setCarryFrom"]>(
    (from) =>
      optimistic(
        (d) => ({ ...d, carryFrom: from }),
        async () => {
          const { data: auth } = await getSupabase().auth.getUser();
          return getSupabase()
            .from("user_settings")
            .upsert({ user_id: auth.user?.id, carry_from: from, updated_at: new Date().toISOString() });
        },
      ),
    [optimistic],
  );

  const setStart = useCallback<BudgetStore["setStart"]>(
    async (start) => {
      await optimistic(
        (d) => ({ ...d, start, carryFrom: start.month }),
        async () => {
          const { data: auth } = await getSupabase().auth.getUser();
          return getSupabase().from("user_settings").upsert({
            user_id: auth.user?.id,
            start_month: start.month,
            start_date: start.date,
            start_amount_cents: start.amountCents,
            carry_from: start.month,
            updated_at: new Date().toISOString(),
          });
        },
      );
      setMonth(start.month);
    },
    [optimistic],
  );

  const setPayday = useCallback<BudgetStore["setPayday"]>(
    async (day) => {
      await optimistic(
        (d) => ({ ...d, payday: day }),
        async () => {
          const { data: auth } = await getSupabase().auth.getUser();
          return getSupabase()
            .from("user_settings")
            .upsert({ user_id: auth.user?.id, pay_day: day, updated_at: new Date().toISOString() });
        },
      );
      // On se replace sur le mois de budget en cours avec ce nouveau jour de paie.
      setMonth(budgetMonthOf(todayIso(), day));
    },
    [optimistic],
  );

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    router.replace("/connexion");
  }, [router]);

  const value = useMemo<BudgetStore>(
    () => ({
      status,
      error,
      data,
      month,
      setMonth,
      today,
      thisMonth: today ? budgetMonthOf(today, data.payday) : month,
      picks,
      picksDirty: draftPicks !== null,
      setPicks: setDraftPicks,
      resetPicks: () => setDraftPicks(null),
      dismissError: () => setError(null),
      insert,
      insertMany,
      update,
      remove,
      setOverride,
      setContingency,
      setPayday,
      setCarryFrom,
      setStart,
      signOut,
    }),
    [status, error, data, month, today, picks, draftPicks, insert, insertMany, update, remove, setOverride, setContingency, setPayday, setCarryFrom, setStart, signOut],
  );

  return <Ctx value={value}>{children}</Ctx>;
}
