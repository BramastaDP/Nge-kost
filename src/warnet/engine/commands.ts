import { chance } from './rng';
import {
  ACHIEVEMENTS, TITLES, DECOR, SIDE_BUSINESS, EXPAND_BASE, FACILITIES, FLOOR2_COST, FLOOR2_RATING, GAMES, GEAR, ITEM_BY_ID, ITEMS, MARKET_RATE, MAX_OPS, MAX_REGULAR,
  OP_CANDIDATES, TARIFF_MAX, TARIFF_MIN, VIP_COSTS, VIP_RATING, VIP_SLOTS, WIFI_LEVELS,
} from '../data/catalog';
import { absHour, hasFacility, level, newStation, nid, pushFx, pushLog, ratingOk, regulars, vips } from './state';
import { deliverOrder } from './sim';
import { EVENT_BY_ID } from '../data/events';
import { fail, OK, type FacilityId, type GearKey, type ItemId, type Result, type WarnetState } from './types';

const round = (n: number, to = 5000): number => Math.round(n / to) * to;
const spend = (s: WarnetState, amount: number): Result | null => (s.cash < amount ? fail('Uang tidak cukup') : ((s.cash -= amount), null));
const addXp = (s: WarnetState, n: number): void => { s.xp += n; };

/** Biaya upgrade perangkat: total untuk semua bilik reguler (basis 4 bilik). */
export function gearCost(s: WarnetState, key: GearKey): number | null {
  const next = GEAR[key].levels[s.gear[key]];
  return next ? round(next.cost * Math.max(1, regulars(s).length / 4)) : null;
}
export const expandCost = (s: WarnetState): number => round(EXPAND_BASE * 1.35 ** (regulars(s).length - 4), 10_000);
export const restockCost = (s: WarnetState, id: ItemId): number => (ITEM_BY_ID[id].max - s.stock[id]) * ITEM_BY_ID[id].cost;
export const repairCost = (s: WarnetState): number => 40_000 * s.gear.pc;
export const serviceCost = (): number => 15_000;

export type Command =
  | { type: 'deliver'; orderId: string }
  | { type: 'clean'; stationId: string }
  | { type: 'clean_all' }
  | { type: 'repair'; stationId: string }
  | { type: 'service'; stationId: string }
  | { type: 'end_session'; stationId: string }
  | { type: 'extend'; stationId: string }
  | { type: 'set_tariff'; value: number }
  | { type: 'set_vip_tariff'; value: number }
  | { type: 'toggle_promo'; promo: 'begadang' | 'pelajar' | 'happy' }
  | { type: 'upgrade'; key: GearKey }
  | { type: 'upgrade_wifi' }
  | { type: 'buy_facility'; id: string }
  | { type: 'buy_decor'; id: string }
  | { type: 'expand' }
  | { type: 'build_floor2' }
  | { type: 'buy_vip' }
  | { type: 'restock'; item: ItemId }
  | { type: 'restock_all' }
  | { type: 'auto_antar'; on: boolean }
  | { type: 'hire'; candidateId: string }
  | { type: 'fire'; opId: string }
  | { type: 'upgrade_op'; opId: string }
  | { type: 'set_shift'; opId: string; shift: 'pagi' | 'malam' }
  | { type: 'claim_mission'; id: string }
  | { type: 'claim_chest' }
  | { type: 'claim_weekly' }
  | { type: 'claim_title'; id: string }
  | { type: 'set_speed'; value: number }
  | { type: 'grant'; amount: number }
  | { type: 'take_loan'; amount: number }
  | { type: 'repay_loan'; id: string }
  | { type: 'claim_achievement'; id: string }
  | { type: 'resolve_event'; choice: string }
  | { type: 'catch'; incidentId: string }
  | { type: 'scold'; incidentId: string }
  | { type: 'lock_door' }
  | { type: 'alarm' }
  | { type: 'start_tournament'; game: string }
  | { type: 'rename'; name: string };

export const CHEST_REWARD = 250_000;
export const LOAN_RATE = 1.2;
export const LOAN_DAYS = 30;
export const LOAN_OPTIONS = [
  { amount: 1_000_000, minDay: 2, minRating: 0, name: 'KUR Mikro' },
  { amount: 3_000_000, minDay: 7, minRating: 3.5, name: 'Kredit Usaha' },
  { amount: 8_000_000, minDay: 15, minRating: 4.2, name: 'Kredit Ekspansi' },
];
export const CLEAN_COST = 3_000;
export const CLEAN_BATCH = 3;
export const OP_UPGRADE_COST = (lv: number): number => 300_000 * lv;

/** Menjalankan perintah dan merekamnya (bila berhasil) untuk verifikasi ulang. */
export function applyCommand(s: WarnetState, c: Command): Result {
  const r = execute(s, c);
  if (r.ok) s.rp.entries.push([s.rp.n, c]);
  return r;
}

export const GRANT_STEPS = [100_000, 200_000, 300_000, 400_000, 500_000, 600_000, 700_000];

function execute(s: WarnetState, c: Command): Result {
  switch (c.type) {
    case 'take_loan': {
      const opt = LOAN_OPTIONS.find((o) => o.amount === c.amount);
      if (!opt) return fail('Pilihan pinjaman tidak ada');
      if (s.loans.length >= 2) return fail('Maksimal 2 pinjaman aktif');
      if (s.day < opt.minDay) return fail(`Pinjaman ini tersedia mulai Hari ${opt.minDay}`);
      if (!ratingOk(s, opt.minRating)) return fail(`Butuh reputasi ${opt.minRating} ★`);
      s.cash += opt.amount;
      s.loans.push({ id: nid(s, 'ln'), principal: opt.amount, remaining: Math.round(opt.amount * LOAN_RATE), daily: Math.ceil((opt.amount * LOAN_RATE) / LOAN_DAYS / 1000) * 1000, day: s.day });
      return OK;
    }
    case 'repay_loan': {
      const l = s.loans.find((x) => x.id === c.id);
      if (!l) return fail('Pinjaman tidak ada');
      const e = spend(s, l.remaining); if (e) return e;
      s.loans = s.loans.filter((x) => x !== l); return OK;
    }
    case 'grant': {
      if (!GRANT_STEPS.includes(c.amount)) return fail('Nilai hadiah tidak valid');
      s.cash += c.amount; return OK;
    }
    case 'deliver': {
      const o = s.orders.find((x) => x.id === c.orderId);
      if (!o) return fail('Pesanan sudah tidak ada');
      return deliverOrder(s, o) ? OK : fail('Stok habis, restok dulu di Kantin');
    }
    case 'clean': {
      const st = s.stations.find((x) => x.id === c.stationId);
      if (!st) return fail('Bilik tidak ada');
      if (st.cleanliness >= 100) return fail('Sudah bersih');
      if (st.cleanliness < 60) s.counters.cleaned++;
      st.cleanliness = 100; pushFx(s, 'clean', 'Bersih', st.id); return OK;
    }
    case 'clean_all': {
      if (absHour(s) < s.cleanCd) return fail('Tim kebersihan masih bekerja, tunggu sebentar');
      const dirty = s.stations.filter((x) => x.cleanliness < 85 && x.status !== 'rusak').sort((a, b) => a.cleanliness - b.cleanliness).slice(0, CLEAN_BATCH);
      if (!dirty.length) return fail('Semua bilik sudah bersih');
      const cost = dirty.length * CLEAN_COST;
      const e = spend(s, cost); if (e) return e;
      for (const st of dirty) { if (st.cleanliness < 60) s.counters.cleaned++; st.cleanliness = 100; pushFx(s, 'clean', 'Bersih', st.id); }
      s.cleanCd = absHour(s) + 1; return OK;
    }
    case 'repair': {
      const st = s.stations.find((x) => x.id === c.stationId);
      if (!st || st.status !== 'rusak') return fail('Bilik tidak rusak');
      const e = spend(s, repairCost(s)); if (e) return e;
      st.status = 'kosong'; st.condition = 90; pushFx(s, 'fix', 'Diperbaiki', st.id); return OK;
    }
    case 'service': {
      const st = s.stations.find((x) => x.id === c.stationId);
      if (!st || st.status === 'rusak') return fail('Perbaiki dulu bilik yang rusak');
      if (st.condition >= 95) return fail('Kondisi PC masih prima');
      const e = spend(s, serviceCost()); if (e) return e;
      st.condition = Math.min(100, st.condition + 40); return OK;
    }
    case 'end_session': {
      const st = s.stations.find((x) => x.id === c.stationId);
      const cu = st && s.customers.find((x) => x.id === st.customerId);
      if (!st || !cu) return fail('Bilik kosong');
      cu.hoursLeft = 0; // selesai pada jam berikutnya
      return OK;
    }
    case 'extend': {
      const st = s.stations.find((x) => x.id === c.stationId);
      const cu = st && s.customers.find((x) => x.id === st.customerId);
      if (!cu) return fail('Bilik kosong');
      cu.hoursLeft += 1; cu.satisfaction = Math.min(100, cu.satisfaction + 2); return OK;
    }
    case 'set_tariff': {
      s.tariff = Math.min(TARIFF_MAX, Math.max(TARIFF_MIN, round(c.value, 500))); return OK;
    }
    case 'set_vip_tariff': {
      s.vipTariff = Math.min(30_000, Math.max(8_000, round(c.value, 500))); return OK;
    }
    case 'toggle_promo': s.promos[c.promo] = !s.promos[c.promo]; return OK;
    case 'upgrade': {
      const cost = gearCost(s, c.key);
      if (cost === null) return fail('Sudah level tertinggi');
      const need = GEAR[c.key].levels[s.gear[c.key]]!.ratingReq;
      if (need && !ratingOk(s, need)) return fail(`Butuh reputasi ${need} ★`);
      const e = spend(s, cost); if (e) return e;
      s.gear[c.key]++; return OK;
    }
    case 'upgrade_wifi': {
      const next = WIFI_LEVELS[s.wifi];
      if (!next) return fail('Sudah level tertinggi');
      const e = spend(s, next.cost); if (e) return e;
      s.wifi++; return OK;
    }
    case 'buy_facility': {
      const f = FACILITIES.find((x) => x.id === c.id);
      if (!f) return fail('Fasilitas tidak dikenal');
      if (hasFacility(s, f.id)) return fail('Sudah dimiliki');
      if (!ratingOk(s, f.ratingReq)) return fail(`Butuh reputasi ${f.ratingReq} ★`);
      const e = spend(s, f.cost); if (e) return e;
      s.facilities.push(f.id as FacilityId); return OK;
    }
    case 'buy_decor': {
      const d = [...DECOR, ...SIDE_BUSINESS].find((x) => x.id === c.id);
      if (!d) return fail('Dekorasi tidak dikenal');
      if (s.decor.includes(d.id)) return fail('Sudah dimiliki');
      const e = spend(s, d.cost); if (e) return e;
      s.decor.push(d.id); return OK;
    }
    case 'expand': {
      if (regulars(s).length >= MAX_REGULAR) return fail('Ruangan sudah penuh');
      const e = spend(s, expandCost(s)); if (e) return e;
      s.stations.push(newStation(s, false)); return OK;
    }
    case 'build_floor2': {
      if (s.floor2) return fail('Lantai 2 sudah ada');
      if (!ratingOk(s, FLOOR2_RATING)) return fail(`Butuh reputasi ${FLOOR2_RATING.toFixed(1)} ★`);
      const e = spend(s, FLOOR2_COST); if (e) return e;
      s.floor2 = true; s.stations.push(newStation(s, true), newStation(s, true)); return OK;
    }
    case 'buy_vip': {
      if (!s.floor2) return fail('Bangun Lantai 2 dulu');
      const n = vips(s).length;
      if (n >= VIP_SLOTS) return fail('Semua bilik VIP sudah dibuka');
      if (!ratingOk(s, VIP_RATING[n]!)) return fail(`Butuh reputasi ${VIP_RATING[n]!.toFixed(1)} ★`);
      const e = spend(s, VIP_COSTS[n]!); if (e) return e;
      s.stations.push(newStation(s, true)); return OK;
    }
    case 'restock': {
      const cost = restockCost(s, c.item);
      if (cost <= 0) return fail('Stok sudah penuh');
      const e = spend(s, cost); if (e) return e;
      s.stock[c.item] = ITEM_BY_ID[c.item].max; return OK;
    }
    case 'restock_all': {
      let total = 0;
      for (const i of ITEMS) if (level(s) >= i.unlockLevel) total += restockCost(s, i.id);
      if (total <= 0) return fail('Semua stok sudah penuh');
      const e = spend(s, total); if (e) return e;
      for (const i of ITEMS) if (level(s) >= i.unlockLevel) s.stock[i.id] = i.max;
      return OK;
    }
    case 'auto_antar': s.autoAntar = c.on; return OK;
    case 'hire': {
      if (s.ops.length >= MAX_OPS) return fail('Slot OP penuh');
      const cand = s.candidates.find((x) => x.id === c.candidateId);
      if (!cand) return fail('Kandidat sudah tidak ada');
      const hire = OP_CANDIDATES.find((x) => x.name === cand.name)?.hire ?? 300_000;
      const e = spend(s, hire); if (e) return e;
      s.ops.push({ ...cand, shift: s.ops.some((o) => o.shift === 'pagi') ? 'malam' : 'pagi' });
      s.candidates = s.candidates.filter((x) => x.id !== cand.id); return OK;
    }
    case 'fire': {
      if (!s.ops.some((o) => o.id === c.opId)) return fail('OP tidak ada');
      s.ops = s.ops.filter((o) => o.id !== c.opId); return OK;
    }
    case 'upgrade_op': {
      const op = s.ops.find((o) => o.id === c.opId);
      if (!op) return fail('OP tidak ada');
      if (op.level >= 3) return fail('Sudah level tertinggi');
      const e = spend(s, OP_UPGRADE_COST(op.level)); if (e) return e;
      op.level++; op.wage = Math.round(op.wage * 1.2 / 1000) * 1000; return OK;
    }
    case 'set_shift': {
      const op = s.ops.find((o) => o.id === c.opId);
      if (!op) return fail('OP tidak ada');
      op.shift = c.shift; return OK;
    }
    case 'claim_mission': {
      const m = s.missions.find((x) => x.id === c.id);
      if (!m || m.claimed) return fail('Misi tidak tersedia');
      if (missionProgress(s, m.kind) < m.target) return fail('Misi belum selesai');
      m.claimed = true; s.cash += m.reward; addXp(s, 20); return OK;
    }
    case 'claim_weekly': {
      const w = s.weekly;
      if (!w || w.claimed) return fail('Misi mingguan tidak tersedia');
      if (weeklyProgress(s) < w.target) return fail('Misi mingguan belum selesai');
      w.claimed = true; s.cash += w.reward; addXp(s, 60); return OK;
    }
    case 'claim_title': {
      const t = TITLES.find((x) => x.id === c.id);
      if (!t || s.titles.includes(t.id)) return fail('Gelar tidak tersedia');
      const v = titleView(s);
      if (!t.needs.every((n) => n.ok(v))) return fail('Syarat gelar belum terpenuhi');
      s.titles.push(t.id); s.cash += t.reward; addXp(s, 100); return OK;
    }
    case 'set_speed': s.speed = Math.max(1, Math.min(8, c.value)); return OK;
    case 'claim_chest': {
      if (s.chestClaimed) return fail('Peti sudah diklaim');
      if (!s.missions.every((m) => m.claimed)) return fail('Selesaikan semua misi dulu');
      s.chestClaimed = true; s.cash += CHEST_REWARD; addXp(s, 30); return OK;
    }
    case 'claim_achievement': {
      const a = ACHIEVEMENTS.find((x) => x.id === c.id);
      if (!a || s.achievements.includes(a.id)) return fail('Pencapaian tidak tersedia');
      if (achievementProgress(s, a.id) < 1) return fail('Belum tercapai');
      s.achievements.push(a.id); s.cash += a.reward; addXp(s, 50); return OK;
    }
    case 'resolve_event': {
      const ev = s.pendingEvent;
      if (!ev) return fail('Tidak ada kejadian');
      if (ev.type === 'misc') {
        const def = EVENT_BY_ID[ev.id];
        const opt = def?.options[Number(c.choice.replace('o', ''))];
        if (!def || !opt) return fail('Pilihan tidak valid');
        if (opt.cost) { const e = spend(s, opt.cost); if (e) return e; s.today.lain -= opt.cost; }
        pushLog(s, `${def.title.charAt(0) + def.title.slice(1).toLowerCase()}: ${opt.apply(s)}`);
      } else if (ev.type === 'razia') {
        if (c.choice === 'sembunyi') {
          if (chance(s, 0.7)) { s.stats.raziaLolos++; pushLog(s, 'Lolos razia lewat pintu belakang!'); }
          else { s.cash = Math.max(0, s.cash - 150_000); s.rating = Math.max(1, s.rating - 0.1); pushLog(s, 'Ketahuan! Denda Rp 150.000'); }
        } else if (c.choice === 'denda') { s.cash = Math.max(0, s.cash - 150_000); pushLog(s, 'Bayar denda Rp 150.000'); }
        else return fail('Pilihan tidak valid');
      } else {
        if (c.choice === 'genset') { const e = spend(s, 75_000); if (e) return e; pushLog(s, 'Genset menyala, semua aman'); }
        else if (c.choice === 'tunggu') { s.rating = Math.max(1, s.rating - 0.3); for (const cu of s.customers) cu.satisfaction = Math.max(0, cu.satisfaction - 15); pushLog(s, 'Menunggu PLN nyala, reputasi turun'); }
        else return fail('Pilihan tidak valid');
      }
      s.pendingEvent = null; return OK;
    }
    case 'catch': {
      const i = s.incidents.find((x) => x.id === c.incidentId && x.type === 'kabur');
      if (!i) return fail('Kejadian sudah lewat');
      s.incidents = s.incidents.filter((x) => x !== i);
      s.cash += i.amount; s.today.billing += i.amount; s.stats.totalCuan += i.amount; pushLog(s, `Bocil tertangkap, bayar Rp ${i.amount.toLocaleString('id-ID')}`); return OK;
    }
    case 'scold': {
      const i = s.incidents.find((x) => x.id === c.incidentId && x.type === 'casing');
      if (!i) return fail('Kejadian sudah lewat');
      s.incidents = s.incidents.filter((x) => x !== i); pushLog(s, 'Orang usil ditegur lewat speaker'); return OK;
    }
    case 'lock_door': {
      if (!hasFacility(s, 'cctv')) return fail('Butuh CCTV');
      s.lockUntil = absHour(s) + 4; return OK;
    }
    case 'alarm': {
      const n = s.incidents.filter((i) => i.type === 'casing').length;
      if (!n) return fail('Tidak ada yang mencurigakan');
      s.incidents = s.incidents.filter((i) => i.type !== 'casing');
      for (const cu of s.customers) cu.satisfaction = Math.max(0, cu.satisfaction - 5); return OK;
    }
    case 'start_tournament': {
      if (!GAMES.includes(c.game)) return fail('Game tidak dikenal');
      if (!tournamentAvailable(s)) return fail('Turnamen belum tersedia');
      if (regulars(s).filter((x) => x.status !== 'rusak').length < 6) return fail('Butuh minimal 6 bilik siap pakai');
      const e = spend(s, 300_000); if (e) return e;
      s.tournament = { day: s.day, game: c.game }; return OK;
    }
    case 'rename': {
      const n = c.name.trim();
      if (n.length < 3 || n.length > 28) return fail('Nama 3–28 huruf');
      s.name = n; return OK;
    }
  }
}

export function tournamentAvailable(s: WarnetState): boolean {
  return !s.tournament && s.day >= 3 && s.day - s.lastTournamentDay >= 7 && s.hour < 18;
}

export function missionProgress(s: WarnetState, kind: string): number {
  const c = s.counters;
  return ({ serve: c.served, begadang: c.begadang, mie: c.mie, cleaned: c.cleaned, orders: c.orders, billing: c.billing } as Record<string, number>)[kind] ?? 0;
}

export function weeklyProgress(s: WarnetState): number {
  const w = s.weekly; if (!w) return 0;
  return ({ served: s.wk.served, billing: s.wk.billing, mie: s.wk.mie, orders: s.wk.orders } as Record<string, number>)[w.kind] ?? 0;
}

export function titleView(s: WarnetState) {
  return { stations: s.stations.length, rating: s.rating, ops: s.ops.length, cuan: s.stats.totalCuan, trofi: s.stats.trofi, floor2: s.floor2 };
}

export function achievementProgress(s: WarnetState, id: string): number {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return 0;
  return Math.min(1, a.check({ ...s.stats, rating: s.rating, stations: s.stations.length }));
}

export { MARKET_RATE };
