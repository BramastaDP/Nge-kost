import { chance, pick, poisson, rand, randInt } from './rng';
import type { Customer, CustomerKind, ItemId, Op, Order, Review, Station, WarnetState } from './types';
import {
  DECOR, SIDE_BUSINESS, GAMES, GAME_REQ, GEAR, ITEM_BY_ID, NAMES, PKG, SEASONS, WIFI_LEVELS, MAX_OPS,
} from '../data/catalog';
import { EVENTS } from '../data/events';
import {
  newGame,
  absHour, attractiveness, availableItems, comfort, dow, gearBonus, genMissions, hasFacility, isWeekend, level, makeCandidates,
  nid, priceFactor, pushFx, genWeekly, stationDraw, pushLog, regulars, stationLabel,
} from './state';

const HOUR_WEIGHT = [0.45, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.12, 0.2, 0.25, 0.3, 0.4, 0.55, 0.6, 0.7, 0.95, 1.0, 1.0, 1.05, 1.15, 1.25, 1.2, 1.0, 0.7];
const BASE_ARRIVALS = 2.3;
export const ORDER_TTL = 3;

const addXp = (s: WarnetState, n: number): void => { s.xp += n; };

function kindWeights(h: number, weekend: boolean, season?: string): Record<CustomerKind, number> {
  const w: Record<CustomerKind, number> = { pelajar: 0.2, mahasiswa: 0.3, gamer: 0.5, bocil: 0.3 };
  if (!weekend && h >= 13 && h <= 18) w.pelajar = 3; else if (weekend && h >= 11 && h <= 20) w.pelajar = 1.6;
  if (h >= 10 && h <= 22) w.mahasiswa = 1.5;
  if (h >= 17 || h <= 3) w.gamer = 2;
  if (h >= 15 && h <= 23) w.bocil = 1.5; else if (h <= 4) w.bocil = 1;
  if (season === 'libur') { w.pelajar *= 2.5; w.bocil *= 1.5; }
  if (season === 'rilis') w.gamer *= 2.2;
  return w;
}

function pickKind(s: WarnetState): CustomerKind {
  const w = kindWeights(s.hour, isWeekend(s.day), s.season?.id);
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = rand(s) * total;
  for (const k of Object.keys(w) as CustomerKind[]) { r -= w[k]; if (r <= 0) return k; }
  return 'gamer';
}

const SESSION: Record<CustomerKind, [number, number]> = { pelajar: [2, 3], mahasiswa: [2, 4], gamer: [3, 6], bocil: [2, 6] };
const PATIENCE: Record<CustomerKind, number> = { pelajar: 2, mahasiswa: 2, gamer: 3, bocil: 2 };
const ORDER_P: Record<CustomerKind, number> = { pelajar: 0.2, mahasiswa: 0.3, gamer: 0.38, bocil: 0.42 };

/** Memulai permainan baru: warnet dibuka sore hari dengan beberapa pelanggan sudah di dalam supaya ruangan tidak kosong. */
export function startGame(opts: { seed?: string; juragan?: string; name?: string } = {}): WarnetState {
  const s = newGame(opts);
  s.hour = 15;
  const kinds: CustomerKind[] = ['pelajar', 'mahasiswa'];
  kinds.forEach((kind, i) => {
    const st = s.stations[i];
    if (!st) return;
    const c: Customer = {
      id: nid(s, 'c'), name: pick(s, NAMES[kind]!), kind, game: pickGame(s, kind), state: 'antre', stationId: null, pkg: 'jam',
      hoursLeft: 0, hoursPlayed: 0, waited: 0, patience: PATIENCE[kind], satisfaction: 62, rate: 0, prepaid: 0, orders: 0,
    };
    s.customers.push(c);
    seat(s, c, st);
    c.hoursLeft = 2 + i;
  });
  return s;
}

export const opOnShift = (op: Op, hour: number): boolean => (op.shift === 'pagi' ? hour >= 6 && hour < 18 : hour >= 18 || hour < 6);
export const activeOps = (s: WarnetState): Op[] => s.ops.filter((o) => opOnShift(o, s.hour) && o.stamina >= 15);

function review(s: WarnetState, c: Customer, stars: number, text: string): void {
  s.reviewCount++;
  const w = Math.max(0.02, 1 / (s.reviewCount + 12));
  s.rating = Math.min(5, Math.max(1, s.rating + (stars - s.rating) * w));
  if (stars >= 4) s.reviewStats.puas++; else if (stars === 3) s.reviewStats.biasa++; else s.reviewStats.komplain++;
  if (text) { const r: Review = { day: s.day, name: c.name, stars, text }; s.reviews.unshift(r); if (s.reviews.length > 30) s.reviews.length = 30; }
}

function reviewText(s: WarnetState, c: Customer, st: Station | undefined, stars: number): string {
  if (!chance(s, 0.3)) return '';
  if (stars >= 5) return pick(s, ['PC lancar jaya buat push rank sampai subuh!', 'Wi-Fi kenceng, tempatnya bersih. Mantap bang!', 'Indomie-nya juara, bakal balik lagi.', 'Kursinya empuk, betah main lama.']);
  if (stars === 4) return pick(s, ['Enak sih, tinggal ditambah bilik biar nggak antre.', 'Lumayan, harganya masuk akal.']);
  if (stars === 3) return pick(s, ['Biasa aja, nggak ada yang spesial.', 'Cukup lah buat nugas.']);
  if (st && st.cleanliness < 45) return 'Mejanya lengket bekas kuah mie, tolong dibersihkan bang.';
  if (c.waited >= 2) return 'Antrenya kelamaan, nunggu lama banget.';
  return pick(s, ['Pesanan telat datang.', 'PC-nya agak lemot, mohon dicek.', 'Kemahalan buat kualitas segini.']);
}

function starsFor(s: WarnetState, sat: number): number {
  const raw = 1 + (4 * Math.min(100, Math.max(0, sat))) / 100 + 0.25 + (rand(s) - 0.5) * 0.6;
  return Math.min(5, Math.max(1, Math.round(raw)));
}

function bookIncome(s: WarnetState, amount: number, kind: 'billing' | 'kantin' | 'lain', stationId?: string): void {
  if (amount <= 0) return;
  if (stationId) pushFx(s, 'coin', `+Rp ${amount.toLocaleString('id-ID')}`, stationId);
  if (kind === 'billing') s.wk.billing += amount;
  s.cash += amount;
  s.today[kind] += amount;
  s.stats.totalCuan += amount;
  if (kind === 'billing') s.counters.billing += amount;
  addXp(s, amount / 1000);
}

function findFree(s: WarnetState, c: Customer): Station | undefined {
  const free = s.stations.filter((x) => x.status === 'kosong' && !x.customerId);
  if (!free.length) return undefined;
  const reg = free.filter((x) => !x.vip);
  const vip = free.filter((x) => x.vip);
  const best = (arr: Station[]) => [...arr].sort((a, b) => b.cleanliness + b.condition - (a.cleanliness + a.condition))[0];
  if (vip.length && ((c.kind === 'gamer' && chance(s, 0.6)) || (!reg.length && chance(s, 0.35)))) return best(vip);
  return best(reg) ?? undefined;
}

function seat(s: WarnetState, c: Customer, st: Station): void {
  const disc = s.promos.happy && s.hour >= PKG.happy.from && s.hour < PKG.happy.to ? PKG.happy.discount : 0;
  c.state = 'main'; c.stationId = st.id; st.customerId = c.id; st.status = 'dipakai';
  c.rate = Math.round(((st.vip ? s.vipTariff : s.tariff) * (1 - disc) + (st.vip ? 0 : gearBonus(s))) / 100) * 100;
  const [a, b] = SESSION[c.kind];
  c.hoursLeft = randInt(s, a, b);
  const night = s.hour >= PKG.begadang.from || s.hour < PKG.begadang.to;
  if (s.promos.begadang && night && c.kind !== 'pelajar' && chance(s, 0.6)) {
    const left = s.hour >= PKG.begadang.from ? 24 + PKG.begadang.to - s.hour : PKG.begadang.to - s.hour;
    if (left >= 2) { c.pkg = 'begadang'; c.hoursLeft = Math.min(8, left); c.prepaid = PKG.begadang.price; }
  } else if (s.promos.pelajar && c.kind === 'pelajar' && chance(s, 0.6)) {
    c.pkg = 'pelajar'; c.hoursLeft = PKG.pelajar.hours; c.prepaid = PKG.pelajar.price;
  }
  if (c.prepaid > 0) { bookIncome(s, c.prepaid, 'billing'); if (c.pkg === 'begadang') { s.counters.begadang++; s.stats.begadang++; } }
}

/** Tujuan kepuasan pelanggan di sebuah bilik (0-100). */
export function satisfactionTarget(s: WarnetState, c: Customer, st: Station): number {
  let t = 58 + comfort(s, st.vip) * 0.9;
  t += (st.cleanliness - 60) * 0.25 + (st.condition - 70) * 0.15;
  if (c.kind === 'gamer') t += (s.gear.pc - 1) * 3;
  if (c.kind === 'mahasiswa') t += (s.wifi - 1) * 4;
  if (c.kind === 'bocil') t += 5;
  if ((GAME_REQ[c.game] ?? 1) > s.gear.pc) t -= 12;
  if (s.season?.id === 'rilis' && c.kind === 'gamer') t += s.gear.pc >= 2 ? 5 : -8;
  const value = 5000 * (1 + comfort(s, st.vip) / 60) * (st.vip ? 2.4 : 1);
  const ratio = c.rate / value;
  if (ratio > 1) t -= (ratio - 1) * 25 * (c.kind === 'pelajar' ? 1.5 : 1);
  if (activeOps(s).length) t += 3;
  return Math.min(100, Math.max(0, t));
}

function leave(s: WarnetState, c: Customer, st: Station | undefined, why: 'selesai' | 'rusak' | 'pergi'): void {
  let owed = c.prepaid > 0 ? 0 : c.hoursPlayed * c.rate;
  const sat = why === 'rusak' ? Math.min(c.satisfaction, 35) : c.satisfaction;
  if (st) { st.customerId = null; if (st.status === 'dipakai') st.status = 'kosong'; }
  s.orders = s.orders.filter((o) => o.customerId !== c.id);
  if (c.state === 'main' && owed > 0 && c.kind === 'bocil' && !c.tournament) {
    const guard = (hasFacility(s, 'cctv') ? 0.5 : 1) * (activeOps(s).length ? 0.6 : 1) * (absHour(s) < s.lockUntil ? 0.2 : 1);
    if (chance(s, 0.07 * guard)) {
      s.incidents.push({ id: nid(s, 'i'), type: 'kabur', stationId: st?.id ?? '', amount: owed, age: 0 });
      owed = 0;
    }
  }
  bookIncome(s, owed, 'billing', st?.id);
  if (c.state === 'main') {
    s.today.customers++; s.counters.served++; s.wk.served++; s.stats.pelanggan++;
    const reg = c.regular ? s.regulars.find((r) => r.name === c.name) : undefined;
    if (reg) { reg.visits++; if (sat >= 70) { const tip = Math.min(5, reg.visits) * 1000; s.cash += tip; s.today.billing += tip; s.stats.totalCuan += tip; pushFx(s, 'tip', `Tip +Rp ${tip.toLocaleString('id-ID')}`, st?.id); } }
    else if (why === 'selesai' && sat >= 78 && s.regulars.length < 14 && !s.regulars.some((r) => r.name === c.name) && chance(s, 0.18)) {
      s.regulars.push({ name: c.name, kind: c.kind, game: c.game, visits: 1 }); pushFx(s, 'star', `${c.name} jadi langganan!`, st?.id);
    }
    const stars = starsFor(s, sat);
    review(s, c, stars, reviewText(s, c, st, stars));
  }
  s.customers = s.customers.filter((x) => x.id !== c.id);
}

export function deliverOrder(s: WarnetState, o: Order): boolean {
  const def = ITEM_BY_ID[o.item];
  if (s.stock[o.item] <= 0) return false;
  s.stock[o.item]--;
  bookIncome(s, def.price, 'kantin', o.stationId);
  s.counters.orders++; s.wk.orders++;
  if (o.item === 'mie') { s.counters.mie++; s.wk.mie++; s.stats.mie++; }
  const c = s.customers.find((x) => x.id === o.customerId);
  const st = s.stations.find((x) => x.id === o.stationId);
  if (c) { c.satisfaction = Math.min(100, c.satisfaction + 10); c.orders++; }
  if (st) st.cleanliness = Math.max(0, st.cleanliness - 10);
  s.orders = s.orders.filter((x) => x.id !== o.id);
  return true;
}

function opWork(s: WarnetState): void {
  for (const op of s.ops) {
    if (opOnShift(op, s.hour) && op.stamina >= 15) {
      let budget = op.level;
      for (const st of [...s.stations].sort((a, b) => a.cleanliness - b.cleanliness)) {
        if (budget <= 0) break;
        if (st.status !== 'dipakai' && st.cleanliness < 70) { st.cleanliness = 100; s.counters.cleaned++; budget--; pushFx(s, 'clean', 'Bersih', st.id); }
      }
      if (op.perks.includes('lan')) for (const st of s.stations) if (st.status === 'rusak' && s.cash >= 20_000) { st.status = 'kosong'; st.condition = 90; s.cash -= 20_000; s.today.lain -= 20_000; pushLog(s, `${op.name} memperbaiki ${stationLabel(s, st)}`); }
      op.stamina = Math.max(0, op.stamina - (s.hour >= 18 || s.hour < 6 ? (op.perks.includes('begadang') ? 2 : 5) : 3));
    } else if (!opOnShift(op, s.hour)) op.stamina = Math.min(100, op.stamina + 12);
    else op.stamina = Math.min(100, op.stamina + 4);
  }
}

function spawnOrder(s: WarnetState, c: Customer, st: Station): void {
  if (s.orders.some((o) => o.customerId === c.id)) return;
  const items = availableItems(s);
  if (!items.length) return;
  const w: Record<ItemId, number> = { mie: 0.45, esteh: 0.3, kopi: 0.15, gorengan: 0.1 };
  let r = rand(s) * items.reduce((a, i) => a + w[i], 0);
  let item = items[0]!;
  for (const i of items) { r -= w[i]; if (r <= 0) { item = i; break; } }
  s.orders.push({ id: nid(s, 'o'), stationId: st.id, customerId: c.id, item, age: 0 });
}

function processSessions(s: WarnetState): void {
  const bocilGuard = (id: string) => s.customers.find((c) => c.id === id)?.kind === 'bocil';
  void bocilGuard;
  for (const c of [...s.customers]) {
    if (c.state !== 'main') continue;
    const st = s.stations.find((x) => x.id === c.stationId);
    if (!st) { s.customers = s.customers.filter((x) => x.id !== c.id); continue; }
    c.hoursPlayed++; c.hoursLeft--; s.today.occupiedHours++;
    const input = s.gear.input - 1;
    const save = c.kind === 'bocil' ? [0, 0.5, 0.8][input]! : [0, 0.1, 0.16][input]!;
    st.condition = Math.max(0, st.condition - 0.9 * (c.kind === 'bocil' ? 1.6 : 1) * (1 - save) * (1 - 0.08 * (s.gear.pc - 1)) * (st.vip ? 0.6 : 1));
    st.cleanliness = Math.max(0, st.cleanliness - 7 * (c.kind === 'bocil' ? 1.4 : 1) * [1, 0.9, 0.75][s.gear.desk - 1]!);
    c.satisfaction += (satisfactionTarget(s, c, st) - c.satisfaction) * 0.5;
    if (chance(s, ORDER_P[c.kind])) spawnOrder(s, c, st);
    if (chance(s, 0.012) && !s.incidents.some((i) => i.stationId === st.id)) {
      if (hasFacility(s, 'cctv') || activeOps(s).length) s.incidents.push({ id: nid(s, 'i'), type: 'casing', stationId: st.id, amount: 120_000, age: 0 });
      else { st.condition = Math.max(0, st.condition - 30); s.cash = Math.max(0, s.cash - 60_000); s.today.lain -= 60_000; pushLog(s, `Ada yang membuka casing ${stationLabel(s, st)} (kerugian Rp 60.000)`); }
    }
    if (st.condition < 30 && chance(s, 0.15)) { st.status = 'rusak'; leave(s, c, st, 'rusak'); pushLog(s, `${stationLabel(s, st)} rusak!`); pushFx(s, 'warn', 'PC rusak!', st.id); continue; }
    if (c.hoursLeft <= 0) leave(s, c, st, 'selesai');
  }
}

function processOrders(s: WarnetState): void {
  const ops = activeOps(s);
  for (const o of [...s.orders]) {
    if (s.autoAntar && ops.length) {
      const fast = ops.some((x) => x.perks.includes('masak'));
      if (fast || o.age >= 1) { deliverOrder(s, o); continue; }
    }
    o.age++;
    if (o.age >= ORDER_TTL * Math.max(1, s.speed)) {
      s.orders = s.orders.filter((x) => x.id !== o.id);
      const c = s.customers.find((x) => x.id === o.customerId);
      if (c) c.satisfaction = Math.max(0, c.satisfaction - 18);
      pushLog(s, 'Pesanan terlambat, pelanggan kecewa');
    }
  }
}

function processQueue(s: WarnetState): void {
  for (const c of s.customers.filter((x) => x.state === 'antre')) {
    const st = findFree(s, c);
    if (st) { seat(s, c, st); continue; }
    c.waited++; c.patience--;
    if (c.patience <= 0) {
      s.stats.pergi++;
      if (chance(s, 0.35)) review(s, c, randInt(s, 1, 2), 'Antrenya kelamaan, akhirnya pulang.');
      s.customers = s.customers.filter((x) => x.id !== c.id);
    }
  }
}

function pickGame(s: WarnetState, kind: CustomerKind): string {
  // Gamer cenderung memilih game yang sesuai PC; kadang tetap nekat memilih yang berat.
  const ok = GAMES.filter((g) => (GAME_REQ[g] ?? 1) <= s.gear.pc);
  return kind === 'gamer' && ok.length && chance(s, 0.75) ? pick(s, ok) : pick(s, GAMES);
}

function arrivals(s: WarnetState): void {
  const tournament = s.tournament?.day === s.day && s.hour >= 19 && s.hour <= 22;
  const disc = s.promos.happy && s.hour >= PKG.happy.from && s.hour < PKG.happy.to ? PKG.happy.discount : 0;
  let lambda = BASE_ARRIVALS * HOUR_WEIGHT[s.hour]! * (isWeekend(s.day) ? 1.25 : 1) * attractiveness(s) * priceFactor(s, disc);
  if (disc) lambda *= 1.35;
  if (s.promos.begadang && (s.hour >= 22 || s.hour < 6)) lambda *= 1.15;
  lambda *= stationDraw(s);
  const season = s.season?.id;
  if (season === 'libur') lambda *= 1.2; else if (season === 'ujian') lambda *= 0.75; else if (season === 'rilis') lambda *= 1.2;
  else if (season === 'saingan') lambda *= s.tariff <= 4500 || s.promos.begadang || s.promos.pelajar ? 0.95 : 0.85;
  else if (season === 'viral') lambda *= 1.5;
  if (absHour(s) < s.lockUntil) lambda *= 0.7;
  if (tournament) lambda *= 0.4;
  const cap = s.stations.length + 3;
  // Pelanggan langganan kembali sendiri.
  for (const r of s.regulars) {
    if (s.customers.length >= cap) break;
    if (s.customers.some((x) => x.name === r.name)) continue;
    if (!chance(s, 0.03 * HOUR_WEIGHT[s.hour]!)) continue;
    const c: Customer = { id: nid(s, 'c'), name: r.name, kind: r.kind, game: r.game, state: 'antre', stationId: null, pkg: 'jam', hoursLeft: 0, hoursPlayed: 0, waited: 0, patience: PATIENCE[r.kind] + 1 + (s.decor.includes('sofa') ? 1 : 0), satisfaction: 68, rate: 0, prepaid: 0, orders: 0, regular: true };
    s.customers.push(c);
    const st = findFree(s, c);
    if (st) seat(s, c, st);
  }
  const n = poisson(s, lambda);
  for (let i = 0; i < n; i++) {
    if (s.customers.length >= cap) break;
    const kind = pickKind(s);
    const c: Customer = {
      id: nid(s, 'c'), name: pick(s, NAMES[kind]!), kind, game: pickGame(s, kind), state: 'antre', stationId: null, pkg: 'jam',
      hoursLeft: 0, hoursPlayed: 0, waited: 0, patience: PATIENCE[kind] + (s.decor.includes('sofa') ? 1 : 0), satisfaction: 60, rate: 0, prepaid: 0, orders: 0,
    };
    s.customers.push(c);
    const st = findFree(s, c);
    if (st) seat(s, c, st);
  }
}

function incidents(s: WarnetState): void {
  for (const i of [...s.incidents]) {
    i.age++;
    if (i.age < 2) continue;
    s.incidents = s.incidents.filter((x) => x.id !== i.id);
    if (i.type === 'kabur') { pushLog(s, `Bocil kabur tanpa bayar (Rp ${i.amount.toLocaleString('id-ID')})`); }
    else {
      const st = s.stations.find((x) => x.id === i.stationId);
      if (st) st.condition = Math.max(0, st.condition - 35);
      s.cash = Math.max(0, s.cash - 100_000); s.today.lain -= 100_000;
      pushLog(s, 'Komponen PC raib dibongkar orang (Rp 100.000)');
    }
  }
}

function randomEvents(s: WarnetState): void {
  if (s.pendingEvent) return;
  if (s.day >= 2 && chance(s, 0.018)) {
    const ok = EVENTS.filter((e) => e.when(s) && s.day - (s.evLast[e.id] ?? -99) >= e.cooldown);
    const total = ok.reduce((a, e) => a + e.weight, 0);
    if (total > 0) {
      let r = rand(s) * total; let chosen = ok[0]!;
      for (const e of ok) { r -= e.weight; if (r <= 0) { chosen = e; break; } }
      s.evLast[chosen.id] = s.day; s.pendingEvent = { type: 'misc', id: chosen.id }; return;
    }
  }
  const pel = s.customers.filter((c) => c.state === 'main' && c.kind === 'pelajar');
  if (s.day >= 2 && !isWeekend(s.day) && s.hour >= 8 && s.hour <= 13 && pel.length && s.day - s.lastRaziaDay >= 3 && chance(s, 0.14)) {
    s.lastRaziaDay = s.day; s.pendingEvent = { type: 'razia', count: Math.max(1, Math.min(4, pel.length)) }; return;
  }
  if (s.day >= 2 && chance(s, 0.012)) {
    if (hasFacility(s, 'genset')) { s.cash = Math.max(0, s.cash - 25_000); s.today.lain -= 25_000; pushLog(s, 'Mati lampu! Genset menyala (BBM Rp 25.000)'); }
    else s.pendingEvent = { type: 'matilampu' };
  }
}

function tournament(s: WarnetState): void {
  const t = s.tournament;
  if (!t || t.day !== s.day || s.hour !== 23) return;
  const n = regulars(s).filter((x) => x.status !== 'rusak').length;
  const ticket = Math.round((n * 120_000) / 10_000) * 10_000;
  bookIncome(s, ticket, 'billing');
  s.rating = Math.min(5, s.rating + 0.12);
  s.stats.trofi++; s.lastTournamentDay = s.day; s.tournament = null;
  pushLog(s, `Turnamen ${t.game} selesai! Tiket Rp ${ticket.toLocaleString('id-ID')}, reputasi naik`);
}

function dayEnd(s: WarnetState): void {
  const pcLevel = s.gear.pc;
  const listrik = Math.round(s.today.occupiedHours * 600 * (1 + 0.25 * (pcLevel - 1)) + 15_000 + (hasFacility(s, 'ac') ? 12_000 : 0));
  const wifi = WIFI_LEVELS[s.wifi - 1]!.daily;
  const gaji = s.ops.reduce((a, o) => a + o.wage, 0);
  const passive = [...DECOR, ...SIDE_BUSINESS].reduce((a, d) => a + (s.decor.includes(d.id) ? d.passive ?? 0 : 0), 0);
  if (passive) bookIncome(s, passive, 'lain');
  const costs = listrik + wifi + gaji;
  s.cash = Math.max(0, s.cash - costs);
  // Cicilan pinjaman: dibayar sebisanya, sisanya tertunda (tanpa bangkrut).
  let cicilan = 0;
  for (const l of s.loans) {
    const pay = Math.min(l.daily, l.remaining, s.cash);
    l.remaining -= pay; s.cash -= pay; cicilan += pay;
  }
  if (s.loans.some((l) => l.remaining <= 0)) pushLog(s, 'Pinjaman lunas!');
  s.loans = s.loans.filter((l) => l.remaining > 0);
  const profit = s.today.billing + s.today.kantin + s.today.lain + passive - costs;
  const report = { cicilan, day: s.day, billing: s.today.billing, kantin: s.today.kantin, listrik, wifi, gaji, lain: s.today.lain + passive, profit, customers: s.today.customers };
  s.lastReport = report; s.reports.unshift(report); if (s.reports.length > 14) s.reports.length = 14;
  s.today = { billing: 0, kantin: 0, customers: 0, razia: 0, lain: 0, occupiedHours: 0 };
  s.counters = { served: 0, begadang: 0, mie: 0, cleaned: 0, orders: 0, billing: 0 };
  s.day++; s.hour = 0; s.chestClaimed = false;
  s.missions = genMissions(s);
  s.news = null;
  if (s.season && s.day > s.season.until) {
    if (s.season.id === 'viral') s.rating = Math.min(5, s.rating + 0.05);
    s.season = null;
  }
  if (!s.season && s.day >= 3) {
    for (const def of SEASONS) {
      if (chance(s, def.chance * 0.22)) {
        const [a, b] = def.days;
        s.season = { id: def.id as never, until: s.day + randInt(s, a, b) - 1 };
        s.news = def.news; pushLog(s, def.news);
        break;
      }
    }
  }
  if ((s.day - 1) % 7 === 0 || !s.weekly) genWeekly(s);
  if ((s.day - 1) % 3 === 0 || !s.candidates.length) s.candidates = makeCandidates(s);
  // Tanpa bangkrut: modal darurat kecil bila kas hampir habis.
  if (s.cash < 100_000) { s.cash = 100_000; pushLog(s, 'Bantuan modal darurat Rp 100.000'); }
}

/** Memajukan permainan satu jam. */
export function advanceHour(s: WarnetState): void {
  s.rp.n++;
  opWork(s);
  arrivals(s);
  processQueue(s);
  processSessions(s);
  processOrders(s);
  incidents(s);
  randomEvents(s);
  tournament(s);
  s.hour++;
  if (s.hour >= 24) dayEnd(s);
}
export { level, dow, GEAR, MAX_OPS, absHour };
export type { Station };
