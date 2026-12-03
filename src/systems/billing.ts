import { addDays, compareDate, daysInMonth, diffDays, periodOf, sameDay } from '../engine/calendar';
import {
  addMemory, book, clamp, fail, livingTenants, nextId, OK, playerTitle, pushMessage, variantKey,
  type CommandResult, type Ctx,
} from '../engine/helpers';
import type { GameState, Invoice, Tenant } from '../engine/types';
import { REGION_BY_ID } from '../data/people';
import { staffSkill } from './staff';
import { getLiveEvent } from '../online/liveEvent';
import type { System } from './types';

const remaining = (i: Invoice): number => i.amount - i.paid;

export const MAX_DEFERRALS = 2;
export const NEGOTIATION_COOLDOWN = 3;

function payDelayDays(ctx: Ctx, r: number, chase = 0): number {
  // Keterlambatan dipersingkat (sebelumnya sampai 21 hari): uang masuk lebih cepat tanpa menghilangkan peran penagihan.
  const days = r >= 0.7 ? 0 : r >= 0.5 ? (ctx.rng.chance(0.55) ? 0 : ctx.rng.int(1, 3)) : r >= 0.3 ? ctx.rng.int(1, 6) : ctx.rng.int(3, 10);
  // Pengelola yang rajin mengingatkan memperpendek keterlambatan.
  return Math.round(days * (1 - 0.4 * chase));
}

function payInvoice(state: GameState, inv: Invoice, t: Tenant): void {
  const amt = remaining(inv);
  t.cash -= amt;
  inv.paid = inv.amount;
  inv.status = 'paid';
  if (compareDate(state.clock.date, inv.due) <= 0) t.record.onTime += 1;
  else t.record.late += 1;
  const ev = getLiveEvent();
  const payout = ev.active && ev.rentMult > 1 ? Math.round(amt * ev.rentMult) : amt;
  book(state, { kind: 'income', category: 'sewa', amount: payout, note: t.name });
}

/** Penghuni melunasi semua tagihan yang sudah jatuh tempo (mis. setelah mendapat kiriman). Mengembalikan jumlah yang masuk. */
export function settleOverdue(state: GameState, tenantId: string): number {
  const t = state.tenants[tenantId];
  if (!t || t.status === 'pindah') return 0;
  let total = 0;
  for (const inv of state.invoices) {
    if (inv.tenantId !== tenantId || inv.status !== 'open' || compareDate(inv.due, state.clock.date) > 0) continue;
    const amt = remaining(inv);
    t.cash = Math.max(t.cash, amt);
    payInvoice(state, inv, t);
    total += amt;
  }
  return total;
}

export const billingSystem: System = {
  id: 'billing',

  onDay(state, ctx) {
    const date = state.clock.date;
    const period = periodOf(date);
    const dim = daysInMonth(date.y, date.m);

    // 1) Terbitkan tagihan pada tanggal jatuh tempo.
    for (const t of livingTenants(state)) {
      if (date.d !== Math.min(t.dueDay, dim)) continue;
      if (sameDay(t.moveIn, date)) continue;
      if (t.leaveOn && compareDate(t.leaveOn, date) <= 0) continue;
      if (!t.roomId) continue;
      if (state.invoices.some((i) => i.tenantId === t.id && i.period === period)) continue;
      state.invoices.push({
        id: nextId(state, 'inv'), tenantId: t.id, roomId: t.roomId, period,
        amount: t.rent, paid: 0, due: { ...date },
        payOn: addDays(date, payDelayDays(ctx, t.payReliability, staffSkill(state, 'pengelola'))),
        status: 'open', notified: false,
      });
    }

    // 2) Penghuni membayar bila sudah waktunya dan uangnya cukup.
    for (const inv of state.invoices) {
      if (inv.status !== 'open') continue;
      const t = state.tenants[inv.tenantId];
      if (!t || t.status === 'pindah') continue;
      if (compareDate(date, inv.payOn) >= 0 && t.cash >= remaining(inv)) payInvoice(state, inv, t);
    }

    // 3) Kabar keterlambatan.
    for (const inv of state.invoices) {
      // Telat 1-2 hari dianggap wajar; baru kirim kabar kalau sudah 3 hari atau lebih.
      if (inv.status !== 'open' || inv.notified || diffDays(date, inv.due) < 3) continue;
      const t = state.tenants[inv.tenantId];
      if (!t || t.status === 'pindah') continue;
      inv.notified = true;
      if (!ctx.rng.chance(0.7)) continue;
      pushMessage(state, ctx, {
        from: t.name, kind: 'bill', textKey: variantKey(ctx.rng, 'msg.late'),
        params: { name: t.name, bu: playerTitle(state), sorry: REGION_BY_ID[t.region].sorry, amount: remaining(inv) },
        ref: { type: 'invoice', id: inv.id },
      });
    }
  },

  onMonthStart(state) {
    // Buang tagihan lama yang sudah selesai.
    state.invoices = state.invoices.filter(
      (i) => i.status === 'open' || diffDays(state.clock.date, i.due) <= 60,
    );
  },
};

// ---- Ikhtisar penagihan ----

export interface CollectionRow { invoiceId?: string; tenantId: string; name: string; roomId: string; amount: number; days: number }

/** Ikhtisar uang yang akan masuk: jatuh tempo sekarang, sudah berjanji bayar, dan jatuh tempo berikutnya. */
export function collectionsOverview(state: GameState): { dueNow: CollectionRow[]; promised: CollectionRow[]; upcoming: CollectionRow[] } {
  const today = state.clock.date;
  const dueNow: CollectionRow[] = [];
  const promised: CollectionRow[] = [];
  const hasInvoiceThisPeriod = new Set<string>();
  for (const inv of state.invoices) {
    if (inv.status !== 'open') continue;
    const t = state.tenants[inv.tenantId];
    if (!t || t.status === 'pindah') continue;
    const row = { invoiceId: inv.id, tenantId: t.id, name: t.name, roomId: inv.roomId, amount: inv.amount - inv.paid };
    if (compareDate(inv.due, today) > 0) continue;
    if (compareDate(inv.payOn, today) > 0) promised.push({ ...row, days: diffDays(inv.payOn, today) });
    else dueNow.push({ ...row, days: Math.max(0, diffDays(today, inv.due)) });
  }
  for (const inv of state.invoices) hasInvoiceThisPeriod.add(`${inv.tenantId}|${inv.period}`);
  const upcoming: CollectionRow[] = [];
  const period = periodOf(today);
  for (const t of livingTenants(state)) {
    if (!t.roomId || (t.leaveOn && compareDate(t.leaveOn, today) <= 0)) continue;
    const dim = daysInMonth(today.y, today.m);
    const due = Math.min(t.dueDay, dim);
    let days: number;
    if (due > today.d || (due === today.d && !hasInvoiceThisPeriod.has(`${t.id}|${period}`) && !sameDay(t.moveIn, today))) {
      days = due - today.d;
    } else {
      const nm = today.m === 12 ? { y: today.y + 1, m: 1 } : { y: today.y, m: today.m + 1 };
      days = diffDays({ y: nm.y, m: nm.m, d: Math.min(t.dueDay, daysInMonth(nm.y, nm.m)) }, today);
    }
    upcoming.push({ tenantId: t.id, name: t.name, roomId: t.roomId, amount: t.rent, days });
  }
  upcoming.sort((a, b) => a.days - b.days);
  return { dueNow, promised, upcoming };
}

/** Hari sampai uang sewa berikutnya masuk (0 = hari ini), atau null bila belum ada penghuni. */
export function daysToNextIncome(state: GameState): number | null {
  const o = collectionsOverview(state);
  const all = [...o.promised.map((r) => r.days), ...o.upcoming.map((r) => r.days)];
  return all.length ? Math.min(...all) : null;
}

// ---- Perintah pemain ----

function getOpen(state: GameState, id: string): { inv: Invoice; t: Tenant } | null {
  const inv = state.invoices.find((i) => i.id === id);
  if (!inv || inv.status !== 'open') return null;
  const t = state.tenants[inv.tenantId];
  return t ? { inv, t } : null;
}

/** Tagih langsung. Kalau penghuni belum punya uang, dia minta waktu. */
export function collectInvoice(state: GameState, ctx: Ctx, id: string): CommandResult {
  const g = getOpen(state, id);
  if (!g) return fail('err.invoice_gone');
  const { inv, t } = g;
  if (t.cash >= remaining(inv)) {
    payInvoice(state, inv, t);
    return OK;
  }
  // Sudah berjanji bayar di kemudian hari: menagih lagi tak mengubah apa-apa dan tak menghukumnya berkali-kali.
  if (compareDate(inv.payOn, state.clock.date) > 0) return fail('err.already_promised');
  const days = ctx.rng.int(3, 8);
  inv.payOn = addDays(state.clock.date, days);
  t.satisfaction = clamp(t.satisfaction - 3, 0, 100);
  addMemory(t, state, 'ditagih_saat_bokek', -1);
  pushMessage(state, ctx, {
    from: t.name, kind: 'tenant', textKey: variantKey(ctx.rng, 'msg.deferred'),
    params: { name: t.name, bu: playerTitle(state), sorry: REGION_BY_ID[t.region].sorry, days },
    ref: { type: 'invoice', id: inv.id },
  });
  return OK;
}

export function deferInvoice(state: GameState, ctx: Ctx, id: string, days: number): CommandResult {
  const g = getOpen(state, id);
  if (!g) return fail('err.invoice_gone');
  const { inv, t } = g;
  // Penundaan dibatasi supaya tidak bisa dipakai menggarap kepuasan/kedekatan tanpa batas.
  if ((inv.deferrals ?? 0) >= MAX_DEFERRALS) return fail('err.defer_limit');
  inv.deferrals = (inv.deferrals ?? 0) + 1;
  inv.due = addDays(inv.due, days);
  inv.payOn = addDays(compareDate(inv.payOn, state.clock.date) > 0 ? inv.payOn : state.clock.date, days);
  inv.notified = false;
  t.satisfaction = clamp(t.satisfaction + 2, 0, 100);
  addMemory(t, state, 'ditunda', 2);
  pushMessage(state, ctx, {
    from: t.name, kind: 'tenant', textKey: variantKey(ctx.rng, 'msg.thanks_defer'),
    params: { name: t.name, bu: playerTitle(state), days },
  });
  return OK;
}

export function reliefInvoice(state: GameState, ctx: Ctx, id: string, pct: number): CommandResult {
  const g = getOpen(state, id);
  if (!g) return fail('err.invoice_gone');
  const { inv, t } = g;
  if (inv.paid > 0) return fail('err.invoice_partial');
  if (inv.relieved) return fail('err.already_relieved');
  inv.relieved = true;
  inv.amount = Math.round(inv.amount * (1 - pct));
  t.satisfaction = clamp(t.satisfaction + 8, 0, 100);
  addMemory(t, state, 'keringanan', 5);
  pushMessage(state, ctx, {
    from: t.name, kind: 'tenant', textKey: variantKey(ctx.rng, 'msg.thanks_relief'),
    params: { name: t.name, bu: playerTitle(state) },
  });
  return OK;
}

export type NegotiationApproach = 'coffee' | 'strict' | 'gembok' | 'barter';

/** Minigame negosiasi tagih sewa alot dengan 4 pendekatan strategis */
export function negotiateInvoice(
  state: GameState,
  ctx: Ctx,
  id: string,
  approach: NegotiationApproach,
): CommandResult {
  const g = getOpen(state, id);
  if (!g) return fail('err.invoice_gone');
  const { inv, t } = g;
  // Jeda antar-negosiasi: klik berulang tak menumpuk keandalan, kepuasan, atau reputasi.
  if (inv.lastNegotiationDay !== undefined && state.clock.elapsedDays - inv.lastNegotiationDay < NEGOTIATION_COOLDOWN) return fail('err.negotiate_cooldown');
  inv.lastNegotiationDay = state.clock.elapsedDays;

  if (approach === 'coffee') {
    // Pendekatan ngopi santai: Dengarkan curhat & beri kelonggaran
    t.satisfaction = clamp(t.satisfaction + 8, 0, 100);
    addMemory(t, state, 'diajak_ngopi_saat_bokek', 3);
    const half = Math.round(remaining(inv) / 2);
    if (t.cash >= half && half > 0) {
      t.cash -= half;
      inv.paid += half;
      inv.payOn = addDays(state.clock.date, 4);
      book(state, { kind: 'income', category: 'sewa', amount: half, note: `${t.name} (Cicil 50%)` });
    } else {
      inv.payOn = addDays(state.clock.date, 5);
    }
    return OK;
  }

  if (approach === 'strict') {
    // Pendekatan formal surat peringatan
    t.payReliability = Math.min(1, t.payReliability + 0.15);
    if (t.cash >= remaining(inv)) {
      payInvoice(state, inv, t);
    } else {
      inv.due = addDays(state.clock.date, 3);
      inv.payOn = addDays(state.clock.date, 3);
      t.satisfaction = clamp(t.satisfaction - 3, 0, 100);
    }
    return OK;
  }

  if (approach === 'gembok') {
    // Pendekatan gertak gembok kamar
    if (t.cash >= remaining(inv)) {
      payInvoice(state, inv, t);
      t.satisfaction = clamp(t.satisfaction - 10, 0, 100);
      addMemory(t, state, 'diancam_gembok_bayar', -2);
    } else {
      t.satisfaction = clamp(t.satisfaction - 18, 0, 100);
      t.stress = clamp((t.stress ?? 0) + 20, 0, 100);
      addMemory(t, state, 'diancam_gembok', -5);
      inv.payOn = addDays(state.clock.date, 2);
    }
    return OK;
  }

  if (approach === 'barter') {
    // Barter bantuan: bersihkan kost
    const discount = Math.min(remaining(inv), 100_000);
    inv.amount = Math.max(0, inv.amount - discount);
    t.satisfaction = clamp(t.satisfaction + 10, 0, 100);
    state.reputation = clamp(state.reputation + 2, 0, 100);
    addMemory(t, state, 'barter_kerjaan', 4);
    // Membantu bersih-bersih memulihkan sebagian kebersihan (sebanding jasa kebersihan sebulan), bukan menyulap semua jadi sempurna.
    for (const prop of state.properties) {
      for (const r of prop.rooms) r.cleanliness = clamp(r.cleanliness + 35, 0, 100);
    }
    if (t.cash >= remaining(inv) && remaining(inv) > 0) {
      payInvoice(state, inv, t);
    } else {
      inv.payOn = addDays(state.clock.date, 4);
    }
    return OK;
  }

  return OK;
}

