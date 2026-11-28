"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  allocateVouchers,
  formatEuros,
  formatMonth,
  scheduledCandidates,
  monthOfDate,
  totalUses,
  type VoucherUse,
  type WishlistItem,
  type WishStatus,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { ConfirmDelete, EmptyNote, MoneyField, MonthField, ScreenHeader, Segmented, TextField, useFlash } from "../ui";

const GROUPS: { status: WishStatus; title: string }[] = [
  { status: "planned", title: "Planifiées" },
  { status: "wish", title: "Envies" },
  { status: "bought", title: "Achetées" },
];

/** Répartition des bons pour l'affichage : les envies planifiées d'abord, puis les simples envies au mois courant. */
function useVoucherMap(): Map<string, VoucherUse[]> {
  const { data, today } = useBudget();
  return useMemo(() => {
    const now = monthOfDate(today);
    const planned = scheduledCandidates(data.wishes);
    const loose = data.wishes.filter((w) => w.status === "wish").map((wish) => ({ wish, purchaseMonth: now }));
    // Les simples envies ne prennent que les bons laissés libres par ce qui est planifié.
    const alloc = allocateVouchers(planned, data.vouchers);
    const takenIds = new Set([...alloc.values()].flat().map((u) => u.voucher.id));
    const rest = allocateVouchers(loose, data.vouchers.filter((v) => !takenIds.has(v.id)));
    return new Map([...alloc, ...rest]);
  }, [data.wishes, data.vouchers, today]);
}

export function WishlistScreen() {
  const { data } = useBudget();
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);
  const vouchers = useVoucherMap();

  const open = data.wishes.filter((w) => w.status !== "bought");
  const totalNet = open.reduce((a, w) => a + w.price_cents - totalUses(vouchers.get(w.id)), 0);

  return (
    <>
      <ScreenHeader kicker="Ce qui me fait envie" title="Wishlist" total={totalNet} totalLabel="Total à financer, bons déduits">
        Planifie une envie sur un mois pour qu&apos;elle entre dans ton reste à vivre, ou teste-la d&apos;abord dans la simulation.
      </ScreenHeader>

      <AddWishForm onAdded={flash} />

      {data.wishes.length === 0 && (
        <div className="mt-10">
          <EmptyNote>Ta wishlist est vide. Note la prochaine chose qui te fait envie, avec son prix.</EmptyNote>
        </div>
      )}

      {GROUPS.map(({ status, title }) => {
        const wishes = data.wishes.filter((w) => w.status === status);
        if (!wishes.length) return null;
        return (
          <section key={status} className="mt-10" aria-labelledby={`g-${status}`}>
            <h2 id={`g-${status}`} className="display mb-2 text-2xl">
              {title} <span className="num text-ink-soft">{wishes.length}</span>
            </h2>
            <ul className="border-t-2 border-ink">
              {wishes.map((w) => (
                <WishRow
                  key={w.id}
                  wish={w}
                  uses={vouchers.get(w.id)}
                  flash={flashId === w.id}
                  open={openId === w.id}
                  onToggle={() => setOpenId((id) => (id === w.id ? null : w.id))}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function AddWishForm({ onAdded }: { onAdded: (id: string) => void }) {
  const { insert } = useBudget();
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
      onAdded(created.id);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 items-end gap-4 @2xl:grid-cols-[1fr_8rem_10rem_auto]">
      <div className="col-span-2 @2xl:col-span-1">
        <TextField label="Envie" value={name} onChange={setName} placeholder="Casque, veste, week-end…" />
      </div>
      <MoneyField label="Prix" value={price} onChange={setPrice} />
      <TextField label="Enseigne" value={store} onChange={setStore} placeholder="facultatif" required={false} maxLength={60} />
      <button type="submit" className="btn col-span-2 @2xl:col-span-1" disabled={!name.trim() || price === null}>
        Ajouter
      </button>
    </form>
  );
}

function whenLabel(w: WishlistItem): string | null {
  if (!w.target_month) return null;
  const month = formatMonth(w.target_month);
  if (w.status === "bought") return `acheté en ${month}`;
  return w.spread_months > 1 ? `dès ${month}, sur ${w.spread_months} mois` : month;
}

function WishRow({
  wish,
  uses,
  flash,
  open,
  onToggle,
}: {
  wish: WishlistItem;
  uses?: VoucherUse[];
  flash: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const discount = totalUses(uses);
  const net = wish.price_cents - discount;
  const when = whenLabel(wish);
  const panelId = `wish-${wish.id}`;

  return (
    <li className={`border-b border-rule ${flash ? "just-added" : ""}`}>
      <button type="button" className="ledger-row w-full py-3.5 text-left" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className="min-w-0">
          <span className="block truncate text-lg font-semibold">{wish.name}</span>
          <span className="block text-sm text-ink-soft">
            {[wish.store, when].filter(Boolean).join(" · ") || "sans enseigne"}
            {discount > 0 && (
              <span className="ml-2 bg-marker px-1 font-semibold text-ink">
                bon {uses![0].voucher.store} −{formatEuros(discount)}
              </span>
            )}
          </span>
        </span>
        <span className="leader" aria-hidden="true" />
        <span className="text-right">
          {discount > 0 && <span className="num mr-2 text-base text-ink-soft line-through">{formatEuros(wish.price_cents)}</span>}
          <span className="num text-2xl font-bold">{formatEuros(net)}</span>
        </span>
      </button>
      {open && <WishEditor id={panelId} wish={wish} onDone={onToggle} />}
    </li>
  );
}

const SPREADS = [1, 2, 3, 4, 6, 10, 12];

function WishEditor({ id, wish, onDone }: { id: string; wish: WishlistItem; onDone: () => void }) {
  const { update, remove, month } = useBudget();
  const [name, setName] = useState(wish.name);
  const [price, setPrice] = useState<number | null>(wish.price_cents);
  const [store, setStore] = useState(wish.store ?? "");
  const [status, setStatus] = useState<WishStatus>(wish.status);
  const [target, setTarget] = useState(wish.target_month ?? month);
  const [spread, setSpread] = useState(wish.spread_months);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || price === null || (status !== "wish" && !target)) return;
    await update("wishes", wish.id, {
      name: name.trim(),
      price_cents: price,
      store: store.trim() || null,
      status,
      target_month: status === "wish" ? null : target,
      spread_months: status === "planned" ? spread : 1,
    });
    onDone();
  }

  return (
    <form id={id} onSubmit={save} className="mb-5 space-y-5 border-l-4 border-note bg-paper-deep/60 px-4 py-5 sm:px-5">
      <div className="grid gap-4 @xl:grid-cols-[1fr_8rem_10rem]">
        <TextField label="Envie" value={name} onChange={setName} />
        <MoneyField label="Prix" value={price} onChange={setPrice} />
        <TextField label="Enseigne" value={store} onChange={setStore} required={false} maxLength={60} />
      </div>
      <Segmented<WishStatus>
        legend="Statut"
        value={status}
        onChange={setStatus}
        options={[
          { value: "wish", label: "Envie" },
          { value: "planned", label: "Planifiée" },
          { value: "bought", label: "Achetée" },
        ]}
      />
      {status !== "wish" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <MonthField label={status === "bought" ? "Acheté en" : "À partir de"} value={target} onChange={setTarget} />
          {status === "planned" && (
            <div>
              <label htmlFor={`${id}-spread`} className="eyebrow mb-1 block text-ink-soft">
                Étaler sur
              </label>
              <select id={`${id}-spread`} className="field" value={spread} onChange={(e) => setSpread(Number(e.target.value))}>
                {SPREADS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "1 mois (en une fois)" : `${n} mois, ${formatEuros(Math.round((price ?? 0) / n))} par mois`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={!name.trim() || price === null}>
          Enregistrer
        </button>
        <ConfirmDelete label="Supprimer l'envie" onConfirm={() => remove("wishes", wish.id)} />
      </div>
    </form>
  );
}
