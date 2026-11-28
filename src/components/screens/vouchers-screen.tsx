"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  allocateVouchers,
  daysBetween,
  formatEuros,
  formatMonth,
  scheduledCandidates,
  voucherState,
  type Voucher,
  type VoucherState,
  type WishlistItem,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const formatDate = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`));

export function VouchersScreen() {
  const { data, today } = useBudget();
  const [flashId, flash] = useFlash();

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

  const usable = data.vouchers.filter((v) => ["ok", "soon"].includes(voucherState(v, today)));
  const soon = usable.filter((v) => voucherState(v, today) === "soon");
  const total = usable.reduce((a, v) => a + v.amount_cents, 0);

  return (
    <>
      <ScreenHeader kicker="Valables aujourd'hui" title="Bons d'achat" total={total} totalLabel={`${usable.length} bon${usable.length > 1 ? "s" : ""} utilisable${usable.length > 1 ? "s" : ""}`}>
        Un bon est déduit tout seul du prix d&apos;une envie de la même enseigne, si elle est prévue avant son expiration.
      </ScreenHeader>

      {soon.length > 0 && (
        <p role="status" className="mb-8 border-l-4 border-stamp-ink py-1 pl-3 font-semibold text-stamp-ink">
          {soon.length === 1
            ? `Le bon ${soon[0].store} expire dans ${daysBetween(today, soon[0].expires_on)} jours.`
            : `${soon.length} bons expirent dans moins de 30 jours.`}
        </p>
      )}

      <AddVoucherForm onAdded={flash} />

      <section aria-label="Mes bons" className="mt-10">
        {sorted.length === 0 ? (
          <EmptyNote>Aucun bon pour l&apos;instant. Ajoute ceux qui traînent dans ton portefeuille ou tes mails.</EmptyNote>
        ) : (
          <ul className="space-y-4">
            {sorted.map((v) => (
              <VoucherTicket key={v.id} voucher={v} flash={flashId === v.id} reservedFor={reservedFor.get(v.id)} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function AddVoucherForm({ onAdded }: { onAdded: (id: string) => void }) {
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
    if (created) {
      setStore("");
      setAmount(null);
      setExpires("");
      onAdded(created.id);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 items-end gap-4 @2xl:grid-cols-[1fr_8rem_10rem_auto]">
      <div className="col-span-2 @2xl:col-span-1">
        <TextField label="Enseigne" value={store} onChange={setStore} placeholder="Fnac, Decathlon…" list="stores" maxLength={60} />
        <datalist id="stores">
          {stores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <MoneyField label="Montant" value={amount} onChange={setAmount} />
      <div>
        <label htmlFor="voucher-exp" className="eyebrow mb-1 block text-ink-soft">
          Expire le
        </label>
        <input id="voucher-exp" type="date" className="field" value={expires} required onChange={(e) => setExpires(e.target.value)} />
      </div>
      <button type="submit" className="btn col-span-2 @2xl:col-span-1" disabled={!store.trim() || !amount || !expires}>
        Ajouter le bon
      </button>
    </form>
  );
}

function expiryText(v: Voucher, state: VoucherState, today: string): string {
  if (state === "used") return "Utilisé";
  if (state === "expired") return `Expiré le ${formatDate(v.expires_on)}`;
  const days = daysBetween(today, v.expires_on);
  if (days === 0) return "Expire aujourd'hui";
  if (state === "soon") return `Expire dans ${days} jour${days > 1 ? "s" : ""}`;
  return `Valable jusqu'au ${formatDate(v.expires_on)}`;
}

function VoucherTicket({ voucher, flash, reservedFor }: { voucher: Voucher; flash: boolean; reservedFor?: WishlistItem }) {
  const { today, update, remove } = useBudget();
  const state = voucherState(voucher, today);

  return (
    <li className={flash ? "just-added" : ""}>
      <article className="ticket grid grid-cols-[1fr_auto] pl-5" data-state={state} aria-label={`Bon ${voucher.store}`}>
        <div className="min-w-0 py-4 pr-4">
          <p className="display truncate text-3xl">{voucher.store}</p>
          <p className={`mt-1 text-sm font-semibold ${state === "soon" ? "text-stamp-ink" : ""}`}>{expiryText(voucher, state, today)}</p>
          {reservedFor && state !== "used" && (
            <p className="mt-1 text-sm">
              Réservé pour <strong>{reservedFor.name}</strong>
              {reservedFor.target_month && ` (${formatMonth(reservedFor.target_month)})`}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost min-h-9 px-3 py-1 text-sm"
              onClick={() => update("vouchers", voucher.id, { used: !voucher.used })}
            >
              {voucher.used ? "Remettre en circulation" : "Marquer comme utilisé"}
            </button>
            <ConfirmDelete label="Supprimer" onConfirm={() => remove("vouchers", voucher.id)} />
          </div>
        </div>
        <div className="ticket-stub grid place-content-center px-4 text-center sm:px-6">
          <span className="num text-4xl font-extrabold sm:text-5xl">{formatEuros(voucher.amount_cents)}</span>
        </div>
      </article>
    </li>
  );
}
