"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  addMonths,
  allocateVouchers,
  computeMonth,
  daysBetween,
  formatEuros,
  formatMonth,
  leftToSpend,
  projectMonths,
  scheduledCandidates,
  totalUses,
  voucherState,
  type Voucher,
  type VoucherState,
  type VoucherUse,
  type WishlistItem,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { GiftCard } from "../gift-card";
import { ProjectionChart } from "../projection-chart";
import { Card, ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

const SPREADS = [1, 2, 3, 4, 6, 10, 12];
const HORIZON = 6;

/**
 * Les envies : on les note, puis on prévoit l'achat d'un geste (quand, en combien de fois),
 * en voyant avant de valider ce qu'il restera ce mois-là. Les bons d'achat sont déduits tout seuls.
 */
export function EnviesScreen() {
  const { data, month } = useBudget();
  const { saved } = useMonthBudget();
  const [flashId, flash] = useFlash();

  const open = data.wishes.filter((w) => w.status !== "bought");
  const bought = data.wishes.filter((w) => w.status === "bought");
  const projection = useMemo(() => projectMonths(data, month, HORIZON), [data, month]);
  const discounts = useDiscounts();
  const left = leftToSpend(saved);

  return (
    <>
      <ScreenHeader title="Envies">
        Note ce qui te fait envie. Quand tu veux te l&apos;offrir, touche « Prévoir l&apos;achat » : tu vois tout de suite ce qu&apos;il te restera.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
        <div className="grid gap-4 lg:col-span-8 lg:gap-5">
          <section className="hero-card p-5 sm:p-6" data-over={left < 0} aria-live="polite" aria-label="Ce qu'il te reste">
            <p className="font-medium opacity-90">Avec tes achats prévus, tu peux encore dépenser en {monthName(month)}</p>
            <p className="num mt-1 text-4xl font-bold sm:text-5xl">{formatEuros(left)}</p>
          </section>

          <Card title="Ma liste" aside={<span className="text-sm text-ink-soft">{open.length} envie{open.length > 1 ? "s" : ""}</span>}>
            {open.length === 0 && <EmptyNote>Ta liste est vide. Note la prochaine chose qui te fait envie, avec son prix.</EmptyNote>}
            {open.length > 0 && (
              <ul className="divide-y divide-line">
                {open.map((w) => (
                  <WishRow key={w.id} wish={w} uses={discounts.get(w.id)} flash={flashId === w.id} />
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
          <Card title="Les prochains mois">
            <p className="-mt-2 mb-6 text-sm text-ink-soft">Ce que tu pourras dépenser, achats prévus compris.</p>
            <ProjectionChart months={projection} height={150} />
          </Card>
          <Vouchers />
        </div>
      </div>
    </>
  );
}

const monthName = (m: string) => formatMonth(m).split(" ")[0];

/** Bons appliqués : d'abord aux envies prévues (dans l'ordre d'achat), puis aux autres envies, au mois affiché. */
function useDiscounts(): Map<string, VoucherUse[]> {
  const { data, month } = useBudget();
  return useMemo(() => {
    const alloc = allocateVouchers(scheduledCandidates(data.wishes), data.vouchers);
    const taken = new Set([...alloc.values()].flat().map((u) => u.voucher.id));
    const loose = data.wishes.filter((w) => w.status === "wish").map((wish) => ({ wish, purchaseMonth: month }));
    const rest = allocateVouchers(loose, data.vouchers.filter((v) => !taken.has(v.id)));
    return new Map([...alloc, ...rest]);
  }, [data, month]);
}

function whenText(wish: WishlistItem, net: number): string {
  if (wish.status !== "planned" || !wish.target_month) return "Pas encore prévue";
  const when = formatMonth(wish.target_month);
  return wish.spread_months > 1
    ? `Prévue dès ${when}, en ${wish.spread_months} fois (${formatEuros(Math.round(net / wish.spread_months))} par mois)`
    : `Prévue en ${when}`;
}

function WishRow({ wish, uses, flash }: { wish: WishlistItem; uses?: VoucherUse[]; flash: boolean }) {
  const { update } = useBudget();
  const [panel, setPanel] = useState<"plan" | "edit" | null>(null);
  const discount = totalUses(uses);
  const net = wish.price_cents - discount;
  const planned = wish.status === "planned";
  const id = `wish-${wish.id}`;

  return (
    <li className={`py-4 ${flash ? "just-added" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{wish.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
            <span className={planned ? "font-medium text-accent-ink" : ""}>{whenText(wish, net)}</span>
            {wish.store && <span>· {wish.store}</span>}
            {discount > 0 && (
              <span className="chip" data-tone="gain">
                Bon {uses![0].voucher.store} −{formatEuros(discount)}
              </span>
            )}
          </p>
        </div>
        <p className="text-right">
          {discount > 0 && <span className="num block text-sm text-ink-soft line-through">{formatEuros(wish.price_cents)}</span>}
          <span className="num text-lg font-semibold">{formatEuros(net)}</span>
        </p>
      </div>

      {panel === null && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className="btn btn-sm min-h-10" onClick={() => setPanel("plan")} aria-controls={`${id}-plan`}>
            {planned ? "Changer la date" : "Prévoir l'achat"}
          </button>
          {planned && (
            <button type="button" className="link text-sm" onClick={() => update("wishes", wish.id, { status: "wish", target_month: null, spread_months: 1 })}>
              Ne plus prévoir
            </button>
          )}
          <button type="button" className="link text-sm" onClick={() => setPanel("edit")} aria-controls={`${id}-edit`}>
            Modifier
          </button>
        </div>
      )}
      {panel === "plan" && <Planner id={`${id}-plan`} wish={wish} net={net} onDone={() => setPanel(null)} />}
      {panel === "edit" && <WishEditor id={`${id}-edit`} wish={wish} onDone={() => setPanel(null)} />}
    </li>
  );
}

/** Choisir quand acheter et en combien de fois, en voyant ce qu'il restera ce mois-là avant de valider. */
function Planner({ id, wish, net, onDone }: { id: string; wish: WishlistItem; net: number; onDone: () => void }) {
  const { data, month, update } = useBudget();
  const [start, setStart] = useState(wish.target_month ?? month);
  const [spread, setSpread] = useState(wish.spread_months || 1);
  const [busy, setBusy] = useState(false);

  const { before, after, short } = useMemo(() => {
    const withWish = (patch: Partial<WishlistItem>) => ({ ...data, wishes: data.wishes.map((w) => (w.id === wish.id ? { ...w, ...patch } : w)) });
    const trial = withWish({ status: "planned", target_month: start, spread_months: spread });
    const without = withWish({ status: "wish", target_month: null, spread_months: 1 });
    // Un étalement pèse sur plusieurs mois : on signale le premier qui passerait sous zéro.
    const months = Array.from({ length: spread }, (_, i) => computeMonth(trial, addMonths(start, i)));
    return {
      before: leftToSpend(computeMonth(without, start)),
      after: leftToSpend(months[0]),
      short: months.find((m) => leftToSpend(m) < 0),
    };
  }, [data, wish.id, start, spread]);

  async function save() {
    setBusy(true);
    await update("wishes", wish.id, { status: "planned", target_month: start, spread_months: spread });
    setBusy(false);
    onDone();
  }

  return (
    <div id={id} className="editor mt-3 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-start`} className="label">
            Quand ?
          </label>
          <input id={`${id}-start`} type="month" className="field" value={start} min={month} onChange={(e) => e.target.value && setStart(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-spread`} className="label">
            Payer
          </label>
          <select id={`${id}-spread`} className="field" value={spread} onChange={(e) => setSpread(Number(e.target.value))}>
            {SPREADS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "en une fois" : `en ${n} fois · ${formatEuros(Math.round(net / n))} par mois`}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${short ? "bg-loss-soft text-loss" : "bg-card"}`}>
        {short
          ? `Ça ne passe pas : en ${monthName(short.month)}, il te manquerait ${formatEuros(-leftToSpend(short))}. Essaie plus tard ou en plus de fois.`
          : `En ${monthName(start)}, il te resterait ${formatEuros(after)} au lieu de ${formatEuros(before)}.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm min-h-10" onClick={save} disabled={busy}>
          {wish.status === "planned" ? "Valider" : "Prévoir cet achat"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onDone} disabled={busy}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function WishEditor({ id, wish, onDone }: { id: string; wish: WishlistItem; onDone: () => void }) {
  const { update, remove, month } = useBudget();
  const [name, setName] = useState(wish.name);
  const [price, setPrice] = useState<number | null>(wish.price_cents);
  const [store, setStore] = useState(wish.store ?? "");
  const boughtIn = wish.target_month ?? month;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || price === null) return;
    await update("wishes", wish.id, { name: name.trim(), price_cents: price, store: store.trim() || null });
    onDone();
  }

  async function markBought() {
    await update("wishes", wish.id, { status: "bought", target_month: boughtIn, spread_months: 1 });
    onDone();
  }

  return (
    <form id={id} onSubmit={save} className="editor mt-3 space-y-4">
      <div className="grid gap-4 @xl:grid-cols-[1fr_8rem_10rem]">
        <TextField label="Envie" value={name} onChange={setName} />
        <MoneyField label="Prix" value={price} onChange={setPrice} />
        <TextField label="Magasin" value={store} onChange={setStore} required={false} maxLength={60} placeholder="facultatif" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={!name.trim() || price === null}>
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={markBought}>
          Je l&apos;ai achetée en {monthName(boughtIn)}
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onDone}>
          Annuler
        </button>
        <ConfirmDelete label="Supprimer" onConfirm={() => remove("wishes", wish.id)} />
      </div>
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
      <TextField label="Magasin" value={store} onChange={setStore} placeholder="facultatif" required={false} maxLength={60} />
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
