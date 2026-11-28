"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  allocateVouchers,
  daysBetween,
  formatEuros,
  formatMonth,
  projectMonths,
  scheduledCandidates,
  totalUses,
  voucherState,
  type MonthBudget,
  type SimulationPick,
  type Voucher,
  type VoucherState,
  type VoucherUse,
  type WishlistItem,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget, useSimulatedData } from "@/lib/store/use-month-budget";
import { GiftCard } from "../gift-card";
import { ProjectionChart } from "../projection-chart";
import { Card, ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

const SPREADS = [1, 2, 3, 4, 6, 10, 12];
const HORIZON = 6;

/**
 * Les envies et la simulation au même endroit : cocher une envie la prévoit (à l'essai),
 * le reste à vivre bouge tout de suite, et « Enregistrer » fixe le plan. Les bons d'achat sont déduits tout seuls.
 */
export function EnviesScreen() {
  const { data, month, picks, setPicks, picksDirty, resetPicks, update } = useBudget();
  const simData = useSimulatedData();
  const { simulated } = useMonthBudget();
  const [saving, setSaving] = useState(false);
  const [flashId, flash] = useFlash();

  const open = data.wishes.filter((w) => w.status !== "bought");
  const bought = data.wishes.filter((w) => w.status === "bought");
  const projection = useMemo(() => projectMonths(simData, month, HORIZON), [simData, month]);
  const discounts = useDiscounts();

  function toggle(w: WishlistItem, on: boolean) {
    const next = new Map(picks);
    if (on) next.set(w.id, { startMonth: month, spread: w.spread_months || 1 });
    else next.delete(w.id);
    setPicks(next);
  }

  function change(id: string, patch: Partial<SimulationPick>) {
    const current = picks.get(id);
    if (current) setPicks(new Map(picks).set(id, { ...current, ...patch }));
  }

  async function savePlan() {
    setSaving(true);
    for (const w of open) {
      const pick = picks.get(w.id);
      if (pick) {
        if (w.status !== "planned" || w.target_month !== pick.startMonth || w.spread_months !== pick.spread) {
          await update("wishes", w.id, { status: "planned", target_month: pick.startMonth, spread_months: pick.spread });
        }
      } else if (w.status === "planned") {
        await update("wishes", w.id, { status: "wish", target_month: null, spread_months: 1 });
      }
    }
    resetPicks();
    setSaving(false);
  }

  return (
    <>
      <ScreenHeader title="Envies">
        Coche ce que tu prévois d&apos;acheter : ton reste à vivre se met à jour tout de suite. Les bons d&apos;achat de la même enseigne sont déduits du prix.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="grid gap-4 lg:col-span-8 lg:gap-5">
          <Verdict budget={simulated} projection={projection} dirty={picksDirty} saving={saving} onSave={savePlan} onReset={resetPicks} />

          <Card title="Ma liste" aside={<span className="text-sm text-ink-soft">{open.length} envie{open.length > 1 ? "s" : ""}</span>}>
            {open.length === 0 && <EmptyNote>Ta liste est vide. Note la prochaine chose qui te fait envie, avec son prix.</EmptyNote>}
            {open.length > 0 && (
              <ul className="divide-y divide-line">
                {open.map((w) => (
                  <WishRow
                    key={w.id}
                    wish={w}
                    pick={picks.get(w.id)}
                    uses={discounts.get(w.id)}
                    flash={flashId === w.id}
                    onToggle={(on) => toggle(w, on)}
                    onChange={(patch) => change(w.id, patch)}
                  />
                ))}
              </ul>
            )}
            <AddWish onAdded={flash} />
          </Card>

          {bought.length > 0 && (
            <Card title="Déjà achetées">
              <ul className="divide-y divide-line">
                {bought.map((w) => (
                  <BoughtRow key={w.id} wish={w} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="grid gap-4 lg:col-span-4 lg:gap-5">
          <Card title={`Les ${HORIZON} prochains mois`}>
            <p className="-mt-2 mb-6 text-sm text-ink-soft">Reste à vivre avec les envies cochées.</p>
            <ProjectionChart months={projection} height={150} />
          </Card>
          <Vouchers />
        </div>
      </div>
    </>
  );
}

/** Bons appliqués : d'abord aux envies prévues (dans l'ordre d'achat), puis aux autres envies, au mois affiché. */
function useDiscounts(): Map<string, VoucherUse[]> {
  const simData = useSimulatedData();
  const { month } = useBudget();
  return useMemo(() => {
    const alloc = allocateVouchers(scheduledCandidates(simData.wishes), simData.vouchers);
    const taken = new Set([...alloc.values()].flat().map((u) => u.voucher.id));
    const loose = simData.wishes.filter((w) => w.status === "wish").map((wish) => ({ wish, purchaseMonth: month }));
    const rest = allocateVouchers(loose, simData.vouchers.filter((v) => !taken.has(v.id)));
    return new Map([...alloc, ...rest]);
  }, [simData, month]);
}

function Verdict({
  budget,
  projection,
  dirty,
  saving,
  onSave,
  onReset,
}: {
  budget: MonthBudget;
  projection: MonthBudget[];
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
}) {
  const over = budget.remaining < 0;
  const firstShort = projection.find((m) => m.remaining < 0);
  const message = over
    ? `Il manque ${formatEuros(-budget.remaining)}. Décoche une envie ou étale-la sur plus de mois.`
    : firstShort
      ? `Ce mois-ci passe, mais ${formatMonth(firstShort.month)} finit à ${formatEuros(firstShort.remaining)}.`
      : `Ça passe, et les ${HORIZON - 1} mois suivants restent positifs.`;

  return (
    <section className="hero-card p-5 sm:p-6 lg:sticky lg:top-24 lg:z-10" data-over={over || Boolean(firstShort)} aria-live="polite" aria-label="Résultat">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-sm font-medium opacity-85">Avec ces envies, il te reste en {formatMonth(budget.month).split(" ")[0]}</p>
          <p className="num mt-1 text-4xl font-bold sm:text-5xl">{formatEuros(budget.remaining)}</p>
          <p className="mt-2 font-medium">{message}</p>
        </div>
        {dirty && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm min-h-10 border-white bg-white text-accent-ink hover:bg-white/90 hover:text-accent-ink" disabled={saving} onClick={onSave}>
              {saving ? "Enregistrement…" : "Enregistrer ce plan"}
            </button>
            <button type="button" className="btn btn-sm min-h-10 border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10" disabled={saving} onClick={onReset}>
              Annuler
            </button>
          </div>
        )}
      </div>
      {dirty && <p className="mt-3 text-sm opacity-85">Tu testes un plan différent. Rien n&apos;est enregistré tant que tu ne valides pas.</p>}
    </section>
  );
}

function WishRow({
  wish,
  pick,
  uses,
  flash,
  onToggle,
  onChange,
}: {
  wish: WishlistItem;
  pick?: SimulationPick;
  uses?: VoucherUse[];
  flash: boolean;
  onToggle: (on: boolean) => void;
  onChange: (patch: Partial<SimulationPick>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const discount = totalUses(uses);
  const net = wish.price_cents - discount;
  const id = `wish-${wish.id}`;

  return (
    <li className={`py-3 ${flash ? "just-added" : ""}`}>
      <div className="flex items-center gap-3">
        <input id={id} type="checkbox" className="pick" checked={Boolean(pick)} onChange={(e) => onToggle(e.target.checked)} />
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
          <span className="block truncate font-medium">{wish.name}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
            {wish.store && <span>{wish.store}</span>}
            {discount > 0 && (
              <span className="chip" data-tone="gain">
                Bon {uses![0].voucher.store} −{formatEuros(discount)}
              </span>
            )}
            {!pick && !wish.store && discount === 0 && <span>Pas encore prévue</span>}
          </span>
        </label>
        <span className="text-right">
          {discount > 0 && <span className="num block text-sm text-ink-soft line-through">{formatEuros(wish.price_cents)}</span>}
          <span className="num text-lg font-semibold">{formatEuros(net)}</span>
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-end gap-3 pl-9">
        {pick && (
          <>
            <div>
              <label htmlFor={`${id}-start`} className="label">
                À partir de
              </label>
              <input
                id={`${id}-start`}
                type="month"
                className="field py-1.5"
                value={pick.startMonth}
                onChange={(e) => e.target.value && onChange({ startMonth: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`${id}-spread`} className="label">
                Payer
              </label>
              <select id={`${id}-spread`} className="field py-1.5" value={pick.spread} onChange={(e) => onChange({ spread: Number(e.target.value) })}>
                {SPREADS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "en une fois" : `en ${n} mois · ${formatEuros(Math.round(net / n))}/mois`}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <button type="button" className="link pb-2 text-sm" aria-expanded={editing} aria-controls={`${id}-edit`} onClick={() => setEditing((e) => !e)}>
          {editing ? "Fermer" : "Modifier"}
        </button>
      </div>

      {editing && <WishEditor id={`${id}-edit`} wish={wish} pick={pick} onDone={() => setEditing(false)} />}
    </li>
  );
}

function WishEditor({ id, wish, pick, onDone }: { id: string; wish: WishlistItem; pick?: SimulationPick; onDone: () => void }) {
  const { update, remove, month } = useBudget();
  const [name, setName] = useState(wish.name);
  const [price, setPrice] = useState<number | null>(wish.price_cents);
  const [store, setStore] = useState(wish.store ?? "");

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || price === null) return;
    await update("wishes", wish.id, { name: name.trim(), price_cents: price, store: store.trim() || null });
    onDone();
  }

  async function markBought() {
    await update("wishes", wish.id, { status: "bought", target_month: pick?.startMonth ?? month, spread_months: 1 });
    onDone();
  }

  return (
    <form id={id} onSubmit={save} className="editor mt-3 space-y-4">
      <div className="grid gap-4 @xl:grid-cols-[1fr_8rem_10rem]">
        <TextField label="Envie" value={name} onChange={setName} />
        <MoneyField label="Prix" value={price} onChange={setPrice} />
        <TextField label="Enseigne" value={store} onChange={setStore} required={false} maxLength={60} placeholder="facultatif" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={!name.trim() || price === null}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={markBought}>
          Je l&apos;ai achetée
        </button>
        <ConfirmDelete label="Supprimer" onConfirm={() => remove("wishes", wish.id)} />
      </div>
      <p className="text-sm text-ink-soft">« Je l&apos;ai achetée » la compte en {formatMonth(pick?.startMonth ?? month)} et la range dans tes achats.</p>
    </form>
  );
}

function BoughtRow({ wish }: { wish: WishlistItem }) {
  const { update, remove } = useBudget();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="min-w-0">
        <span className="block truncate font-medium">{wish.name}</span>
        <span className="text-sm text-ink-soft">{wish.target_month ? `Achetée en ${formatMonth(wish.target_month)}` : "Achetée"}</span>
      </span>
      <span className="flex items-center gap-3">
        <span className="num font-semibold">{formatEuros(wish.price_cents)}</span>
        <button type="button" className="link text-sm" onClick={() => update("wishes", wish.id, { status: "wish", target_month: null, spread_months: 1 })}>
          Remettre en envie
        </button>
        <ConfirmDelete label="Supprimer" onConfirm={() => remove("wishes", wish.id)} />
      </span>
    </li>
  );
}

function AddWish({ onAdded }: { onAdded: (id: string) => void }) {
  const { insert } = useBudget();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [store, setStore] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || price === null) return;
    const created = await insert("wishes", {
      name: name.trim(),
      price_cents: price,
      store: store.trim() || null,
      target_month: null,
      spread_months: 1,
      status: "wish",
    });
    if (created) {
      setName("");
      setPrice(null);
      setStore("");
      setOpen(false);
      onAdded(created.id);
    }
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={() => setOpen(true)}>
        + Ajouter une envie
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="editor mt-4 grid gap-4 @xl:grid-cols-[1fr_8rem_10rem]">
      <TextField label="Envie" value={name} onChange={setName} placeholder="Casque, veste, week-end…" autoFocus />
      <MoneyField label="Prix" value={price} onChange={setPrice} />
      <TextField label="Enseigne" value={store} onChange={setStore} placeholder="facultatif" required={false} maxLength={60} />
      <div className="flex gap-2 @xl:col-span-3">
        <button type="submit" className="btn btn-sm min-h-10" disabled={!name.trim() || price === null}>
          Ajouter
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={() => setOpen(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}

// ───────────────────────── Bons d'achat ─────────────────────────

function Vouchers() {
  const { data, today } = useBudget();
  const [flashId, flash] = useFlash();
  const [adding, setAdding] = useState(false);

  const reservedFor = useMemo(() => {
    const alloc = allocateVouchers(scheduledCandidates(data.wishes), data.vouchers);
    const byVoucher = new Map<string, WishlistItem>();
    for (const [wishId, uses] of alloc) {
      const wish = data.wishes.find((w) => w.id === wishId);
      if (wish) uses.forEach((u) => byVoucher.set(u.voucher.id, wish));
    }
    return byVoucher;
  }, [data.wishes, data.vouchers]);

  const sorted = useMemo(() => {
    const rank: Record<VoucherState, number> = { soon: 0, ok: 1, expired: 2, used: 3 };
    return [...data.vouchers].sort(
      (a, b) => rank[voucherState(a, today)] - rank[voucherState(b, today)] || a.expires_on.localeCompare(b.expires_on),
    );
  }, [data.vouchers, today]);
  const soon = sorted.filter((v) => voucherState(v, today) === "soon");

  return (
    <Card id="bons" title="Bons d'achat" className="scroll-mt-24">
      <p className="-mt-2 mb-4 text-sm text-ink-soft">Déduits tout seuls d&apos;une envie de la même enseigne, prévue avant leur expiration.</p>
      {soon.length > 0 && (
        <p role="status" className="mb-4 rounded-xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">
          {soon.length === 1
            ? `Le bon ${soon[0].store} expire dans ${daysBetween(today, soon[0].expires_on)} jours.`
            : `${soon.length} bons expirent dans moins de 30 jours.`}
        </p>
      )}
      {sorted.length === 0 && !adding && <EmptyNote>Aucun bon pour l&apos;instant.</EmptyNote>}
      <ul className="grid gap-3">
        {sorted.map((v) => (
          <li key={v.id} className={flashId === v.id ? "just-added rounded-2xl" : ""}>
            <VoucherCard voucher={v} reservedFor={reservedFor.get(v.id)} />
          </li>
        ))}
      </ul>
      <div className="mt-4">
        {adding ? (
          <AddVoucherForm
            onCancel={() => setAdding(false)}
            onAdded={(id) => {
              flash(id);
              setAdding(false);
            }}
          />
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>
            + Ajouter un bon
          </button>
        )}
      </div>
    </Card>
  );
}

function VoucherCard({ voucher, reservedFor }: { voucher: Voucher; reservedFor?: WishlistItem }) {
  const { today, update, remove } = useBudget();
  const [armed, setArmed] = useState(false);
  const used = voucher.used;
  const small = "rounded-full bg-white/20 px-3 py-1 text-sm font-semibold hover:bg-white/30";

  return (
    <GiftCard voucher={voucher} today={today}>
      {reservedFor && !used && (
        <p className="mt-2 text-sm">
          Réservé pour <strong>{reservedFor.name}</strong>
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={small} onClick={() => update("vouchers", voucher.id, { used: !used })}>
          {used ? "Remettre en circulation" : "Marquer comme utilisé"}
        </button>
        <button type="button" className={small} onClick={() => (armed ? remove("vouchers", voucher.id) : setArmed(true))} onBlur={() => setArmed(false)}>
          {armed ? "Confirmer la suppression" : "Supprimer"}
        </button>
      </div>
    </GiftCard>
  );
}

function AddVoucherForm({ onAdded, onCancel }: { onAdded: (id: string) => void; onCancel: () => void }) {
  const { insert, data } = useBudget();
  const [store, setStore] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [expires, setExpires] = useState("");
  const stores = useMemo(
    () => [...new Set([...data.wishes.map((w) => w.store), ...data.vouchers.map((v) => v.store)].filter(Boolean))] as string[],
    [data.wishes, data.vouchers],
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!store.trim() || amount === null || amount <= 0 || !expires) return;
    const created = await insert("vouchers", { store: store.trim(), amount_cents: amount, expires_on: expires, used: false });
    if (created) onAdded(created.id);
  }

  return (
    <form onSubmit={submit} className="editor grid gap-4">
      <div>
        <TextField label="Enseigne" value={store} onChange={setStore} placeholder="Fnac, Decathlon…" list="stores" maxLength={60} autoFocus />
        <datalist id="stores">
          {stores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <MoneyField label="Montant" value={amount} onChange={setAmount} />
        <div>
          <label htmlFor="voucher-exp" className="label">
            Expire le
          </label>
          <input id="voucher-exp" type="date" className="field" value={expires} required onChange={(e) => setExpires(e.target.value)} />
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={!store.trim() || !amount || !expires}>
          Ajouter le bon
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
