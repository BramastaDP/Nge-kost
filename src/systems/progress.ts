import { periodOf } from '../engine/calendar';
import { seasonsOn, type SeasonId } from '../data/calendar';
import { allRooms, livingTenants, pushMessage, OK, fail, type CommandResult, type Ctx } from '../engine/helpers';
import type { DailyMissionItem, DailyMissions, GameState, MonthlyMission, MonthlyMissionKind, SeasonalMission } from '../engine/types';
import { GATES, levelOf, type Feature } from '../data/progress';
import { ranking } from './economy';
import { netWorth } from './invest';
import {
  addDiamonds, LEVEL_UP_DIAMONDS, missionDiamonds, MONTHLY_MISSION_DIAMONDS, SEASONAL_MISSION_DIAMONDS, WEEKLY_MISSION_DIAMONDS,
} from './diamonds';
import type { System } from './types';

export const bump = (state: GameState, key: string, n = 1): void => {
  state.stats[key] = (state.stats[key] ?? 0) + n;
};

/** Tambah XP; naik level memunculkan pesan (dan pembukaan fitur bila ada). */
export function addXp(state: GameState, ctx: Ctx, n: number): void {
  if (n <= 0) return;
  const before = levelOf(state.progress.xp);
  state.progress.xp += n;
  const after = levelOf(state.progress.xp);
  for (let lv = before + 1; lv <= after; lv++) {
    addDiamonds(state, LEVEL_UP_DIAMONDS);
    const unlocked = (Object.keys(GATES) as Feature[]).find((f) => GATES[f] === lv);
    pushMessage(state, ctx, {
      from: 'Kabar Kost', kind: 'info', textKey: unlocked ? 'msg.level_up_unlock' : 'msg.level_up',
      params: { level: lv, feature: unlocked ? `gate.${unlocked}` : 'gate.none' },
    });
  }
}

// ---- Misi ----

export interface MissionDef {
  id: string;
  cash: number;
  xp: number;
  goal(state: GameState): number;
  value(state: GameState): number;
}

const occupied = (s: GameState): number => allRooms(s).filter((r) => r.tenantId).length;
const stat = (k: string) => (s: GameState): number => s.stats[k] ?? 0;
const avgSat = (s: GameState): number => {
  const ts = livingTenants(s).filter((t) => t.status === 'tinggal');
  return ts.length ? ts.reduce((a, t) => a + t.satisfaction, 0) / ts.length : 0;
};
const profitStreak = (s: GameState): number => {
  let n = 0;
  for (const r of [...s.finance.reports].reverse()) { if (r.net > 0) n++; else break; }
  return Math.min(n, 3);
};

export const MISSIONS: MissionDef[] = [
  { id: 'isi_kamar', cash: 500_000, xp: 30, goal: (s) => allRooms(s).length, value: occupied },
  { id: 'pasang_iklan', cash: 200_000, xp: 15, goal: () => 1, value: stat('campaigns') },
  { id: 'tanya_calon', cash: 150_000, xp: 15, goal: () => 3, value: stat('screens') },
  { id: 'acara_pertama', cash: 200_000, xp: 20, goal: () => 1, value: stat('gatherings') },
  { id: 'fasilitas_pertama', cash: 300_000, xp: 20, goal: () => 1, value: stat('upgrades') },
  { id: 'hias_pertama', cash: 200_000, xp: 20, goal: () => 1, value: (s) => s.decor.owned.length + (s.decor.facade !== 'mint' ? 1 : 0) + (s.decor.sign !== 'klasik' ? 1 : 0) },
  { id: 'rekrut_karyawan', cash: 300_000, xp: 25, goal: () => 1, value: stat('hires') },
  { id: 'tiga_untung', cash: 1_000_000, xp: 40, goal: () => 3, value: profitStreak },
  { id: 'rep_60', cash: 1_000_000, xp: 40, goal: () => 60, value: (s) => Math.round(s.reputation) },
  { id: 'puas_80', cash: 800_000, xp: 40, goal: () => 80, value: (s) => Math.round(avgSat(s)) },
  { id: 'bangun_warung', cash: 500_000, xp: 40, goal: () => 1, value: (s) => s.warung.level },
  { id: 'kas_30jt', cash: 1_500_000, xp: 50, goal: () => 30_000_000, value: (s) => Math.max(0, s.finance.cash) },
  { id: 'setahun', cash: 1_500_000, xp: 80, goal: () => 365, value: (s) => s.clock.elapsedDays },
  { id: 'lahan_pertama', cash: 2_000_000, xp: 60, goal: () => 1, value: (s) => s.holdings.length },
  { id: 'peringkat_1', cash: 2_000_000, xp: 70, goal: () => 1, value: (s) => (ranking(s)[0]?.player ? 1 : 0) },
  { id: 'rep_80', cash: 3_000_000, xp: 100, goal: () => 80, value: (s) => Math.round(s.reputation) },
  { id: 'kekayaan_100jt', cash: 5_000_000, xp: 150, goal: () => 100_000_000, value: (s) => Math.max(0, netWorth(s)) },
];

/** Layar yang membantu menyelesaikan tiap misi (tombol pintas di daftar misi); null = tak ada layar khusus. */
export const MISSION_GO: Record<string, string | null> = {
  isi_kamar: 'calon', pasang_iklan: 'iklan', tanya_calon: 'calon', acara_pertama: 'acara', fasilitas_pertama: 'toko',
  hias_pertama: 'hias', rekrut_karyawan: 'karyawan', tiga_untung: 'ringkasan', rep_60: 'reputasi', puas_80: 'penghuni',
  bangun_warung: 'warung', kas_30jt: 'ringkasan', setahun: null, lahan_pertama: null, peringkat_1: 'peringkat',
  rep_80: 'reputasi', kekayaan_100jt: 'investasi',
};

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m])) as Record<string, MissionDef>;

export interface MissionStatus {
  def: MissionDef;
  value: number;
  goal: number;
  done: boolean;
  claimed: boolean;
}

export function missionStatuses(state: GameState): MissionStatus[] {
  return MISSIONS.map((def) => {
    const goal = def.goal(state);
    const value = Math.min(def.value(state), goal);
    return { def, value, goal, done: value >= goal, claimed: state.missions.claimed.includes(def.id) };
  });
}

export const claimableMissions = (state: GameState): number => {
  const ms = monthlyMissionStatus(state);
  const ws = weeklyMissionStatus(state);
  const ss = seasonalMissionStatus(state);
  return dailyStatuses(state).filter((x) => x.done && !x.item.claimed).length + missionStatuses(state).filter((m) => m.done && !m.claimed).length + (ms && ms.done && !ms.claimed ? 1 : 0) + (ws && ws.done && !ws.claimed ? 1 : 0) + (ss && ss.done && !ss.claimed ? 1 : 0);
};

// ---- Misi harian ----

interface DailyDef { id: string; stat: string; goal: number; cash: number; xp: number; need?: 'cabang' | 'kavling' }

/** Kumpulan misi harian: tindakan ringan yang sudah biasa dilakukan pemain. */
export const DAILY_POOL: readonly DailyDef[] = [
  { id: 'tagih', stat: 'collects', goal: 1, cash: 120_000, xp: 6 },
  { id: 'penghuni', stat: 'moveIns', goal: 1, cash: 160_000, xp: 8 },
  { id: 'rawat', stat: 'roomManaged', goal: 2, cash: 120_000, xp: 6 },
  { id: 'momen', stat: 'moments', goal: 1, cash: 150_000, xp: 8 },
  { id: 'iklan', stat: 'campaigns', goal: 1, cash: 150_000, xp: 8 },
  { id: 'kumpul', stat: 'gatherings', goal: 1, cash: 200_000, xp: 10 },
  { id: 'stok', stat: 'suppliesRefilled', goal: 1, cash: 110_000, xp: 6 },
  { id: 'pondok_kegiatan', stat: 'pondokActs', goal: 1, cash: 180_000, xp: 9, need: 'cabang' },
  { id: 'pondok_terima', stat: 'pondokAccepts', goal: 1, cash: 180_000, xp: 9, need: 'cabang' },
  { id: 'pondok_bersih', stat: 'pondokClean', goal: 2, cash: 140_000, xp: 7, need: 'cabang' },
];
export const DAILY_BONUS = { cash: 250_000, xp: 15 };

/** Susun tiga misi harian secara deterministik dari seed + hari (tanpa ctx.rng). */
export function createDailyMissions(state: GameState): DailyMissions {
  const day = state.clock.elapsedDays;
  const hasBranch = state.branches.some((b) => !!b.ops);
  const pool = DAILY_POOL.filter((d) => (d.need === 'cabang' ? hasBranch : true));
  const picked: DailyDef[] = [];
  let h = hashMission(`${state.meta.seed}|daily|${day}`);
  while (picked.length < 3 && picked.length < pool.length) {
    const d = pool[h % pool.length]!;
    if (!picked.includes(d)) picked.push(d);
    h = hashMission(`${h}|${picked.length}`);
  }
  const items: DailyMissionItem[] = picked.map((d) => ({ id: d.id, stat: d.stat, goal: d.goal, baseline: state.stats[d.stat] ?? 0, cash: d.cash, xp: d.xp, claimed: false }));
  return { day, items, bonusClaimed: false };
}

export interface DailyStatus { item: DailyMissionItem; value: number; done: boolean }

export function dailyStatuses(state: GameState): DailyStatus[] {
  const d = state.missions.daily;
  if (!d) return [];
  return d.items.map((item) => {
    const value = Math.min(item.goal, Math.max(0, (state.stats[item.stat] ?? 0) - item.baseline));
    return { item, value, done: value >= item.goal };
  });
}

export function claimDailyMission(state: GameState, ctx: Ctx, id: string): CommandResult {
  const d = state.missions.daily;
  const st = dailyStatuses(state).find((x) => x.item.id === id);
  if (!d || !st) return fail('err.bad_mission');
  if (st.item.claimed) return fail('err.already_claimed');
  if (!st.done) return fail('err.mission_open');
  const period = periodOf(state.clock.date);
  st.item.claimed = true;
  state.finance.cash += st.item.cash;
  state.finance.ledger.push({ date: { ...state.clock.date }, period, kind: 'income', category: 'misi', amount: st.item.cash });
  addXp(state, ctx, st.item.xp);
  if (!d.bonusClaimed && d.items.every((x) => x.claimed)) {
    d.bonusClaimed = true;
    state.finance.cash += DAILY_BONUS.cash;
    state.finance.ledger.push({ date: { ...state.clock.date }, period, kind: 'income', category: 'misi', amount: DAILY_BONUS.cash });
    addXp(state, ctx, DAILY_BONUS.xp);
    pushMessage(state, ctx, { from: 'Misi', kind: 'info', textKey: 'msg.daily_all_done', params: { amount: DAILY_BONUS.cash } });
  }
  return OK;
}

// ---- Misi bulanan bergilir ----

const MONTHLY_KINDS: MonthlyMissionKind[] = ['profit', 'avg_sat', 'clean_rooms', 'care_actions', 'occupancy'];

function hashMission(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const careActionTotal = (s: GameState): number =>
  (s.stats.roomManaged ?? 0) + (s.stats.upgrades ?? 0) + (s.stats.gatherings ?? 0) + (s.stats.suppliesRefilled ?? 0);

/** Buat misi bulanan baru secara deterministik (tanpa menyentuh ctx.rng). */
export function createMonthlyMission(state: GameState): MonthlyMission {
  const period = periodOf(state.clock.date);
  const idx = hashMission(`${state.meta.seed}|${period}`) % MONTHLY_KINDS.length;
  const kind = MONTHLY_KINDS[idx]!;
  const rooms = allRooms(state).length || 6;
  switch (kind) {
    case 'profit':
      return { period, kind, goal: Math.max(1_000_000, rooms * 300_000), baseline: 0, cash: 600_000, xp: 25, claimed: false };
    case 'avg_sat':
      return { period, kind, goal: 75, baseline: 0, cash: 500_000, xp: 25, claimed: false };
    case 'clean_rooms':
      return { period, kind, goal: 85, baseline: 0, cash: 450_000, xp: 20, claimed: false };
    case 'care_actions':
      return { period, kind, goal: 3, baseline: careActionTotal(state), cash: 500_000, xp: 25, claimed: false };
    case 'occupancy':
      return { period, kind, goal: 75, baseline: 0, cash: 650_000, xp: 30, claimed: false };
  }
}

const WEEKLY_KINDS: MonthlyMissionKind[] = ['avg_sat', 'clean_rooms', 'care_actions', 'occupancy'];

/**
 * Misi mingguan: berganti tiap 7 hari permainan (deterministik, tanpa ctx.rng). Targetnya relatif terhadap keadaan saat
 * dibuat (naik sedikit dari sekarang), sehingga tak pernah langsung selesai begitu muncul.
 */
export function createWeeklyMission(state: GameState): MonthlyMission {
  const week = Math.floor(state.clock.elapsedDays / 7);
  const period = `w${week}`;
  const rooms = allRooms(state);
  const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
  const sat = Math.round(avgSat(state));
  const clean = rooms.length ? Math.round(rooms.reduce((a, r) => a + r.cleanliness, 0) / rooms.length) : 0;
  const occ = rooms.length ? Math.round((occupied(state) / rooms.length) * 100) : 0;
  const kinds = WEEKLY_KINDS.filter((k) => (k === 'avg_sat' ? sat < 92 : k === 'clean_rooms' ? clean < 94 : k === 'occupancy' ? occ <= 85 : true));
  const kind = kinds[hashMission(`${state.meta.seed}|${period}`) % kinds.length]!;
  switch (kind) {
    case 'avg_sat': return { period, kind, goal: clamp(sat + 5, 65, 96), baseline: 0, cash: 250_000, xp: 10, claimed: false };
    case 'clean_rooms': return { period, kind, goal: clamp(clean + 6, 70, 98), baseline: 0, cash: 220_000, xp: 10, claimed: false };
    case 'occupancy': return { period, kind, goal: clamp(occ + 12, 60, 100), baseline: 0, cash: 300_000, xp: 12, claimed: false };
    default: return { period, kind: 'care_actions', goal: 2, baseline: careActionTotal(state), cash: 260_000, xp: 12, claimed: false };
  }
}

export interface MonthlyMissionStatus {
  mission: MonthlyMission;
  value: number;
  goal: number;
  done: boolean;
  claimed: boolean;
}

export function monthlyMissionStatus(state: GameState): MonthlyMissionStatus | null {
  return statusOfMission(state, state.missions.monthly);
}

export function weeklyMissionStatus(state: GameState): MonthlyMissionStatus | null {
  return statusOfMission(state, state.missions.weekly);
}

function statusOfMission(state: GameState, m: MonthlyMission | null): MonthlyMissionStatus | null {
  if (!m) return null;
  let raw = 0;
  switch (m.kind) {
    case 'profit': {
      const rep = state.finance.reports.find((r) => r.period === m.period);
      const net = rep
        ? rep.net
        : state.finance.ledger
            .filter((e) => e.period === m.period)
            .reduce((a, e) => a + (e.kind === 'income' ? e.amount : -e.amount), 0);
      raw = Math.max(0, net);
      break;
    }
    case 'avg_sat':
      raw = Math.round(avgSat(state));
      break;
    case 'clean_rooms': {
      const rooms = allRooms(state);
      raw = rooms.length ? Math.round(rooms.reduce((a, r) => a + r.cleanliness, 0) / rooms.length) : 0;
      break;
    }
    case 'care_actions':
      raw = Math.max(0, careActionTotal(state) - m.baseline);
      break;
    case 'occupancy': {
      const total = allRooms(state).length;
      raw = total ? Math.round((occupied(state) / total) * 100) : 0;
      break;
    }
  }
  const value = Math.min(raw, m.goal);
  return { mission: m, value, goal: m.goal, done: value >= m.goal, claimed: m.claimed };
}

export function claimMonthlyMission(state: GameState, ctx: Ctx): CommandResult {
  return claimPeriodMission(state, ctx, monthlyMissionStatus(state), MONTHLY_MISSION_DIAMONDS);
}

export function claimWeeklyMission(state: GameState, ctx: Ctx): CommandResult {
  return claimPeriodMission(state, ctx, weeklyMissionStatus(state), WEEKLY_MISSION_DIAMONDS);
}

function claimPeriodMission(state: GameState, ctx: Ctx, st: MonthlyMissionStatus | null, diamonds = 0): CommandResult {
  if (!st) return fail('err.bad_mission');
  if (st.claimed) return fail('err.already_claimed');
  if (!st.done) return fail('err.mission_open');
  st.mission.claimed = true;
  state.finance.cash += st.mission.cash;
  state.finance.ledger.push({
    date: { ...state.clock.date },
    period: periodOf(state.clock.date),
    kind: 'income',
    category: 'misi',
    amount: st.mission.cash,
  });
  addDiamonds(state, diamonds);
  addXp(state, ctx, st.mission.xp);
  return OK;
}

export function claimMission(state: GameState, ctx: Ctx, id: string): CommandResult {
  const def = MISSION_BY_ID[id];
  if (!def) return fail('err.bad_mission');
  const st = missionStatuses(state).find((m) => m.def.id === id)!;
  if (st.claimed) return fail('err.already_claimed');
  if (!st.done) return fail('err.mission_open');
  state.missions.claimed.push(id);
  state.finance.cash += def.cash;
  state.finance.ledger.push({ date: { ...state.clock.date }, period: `${state.clock.date.y}-${String(state.clock.date.m).padStart(2, '0')}`, kind: 'income', category: 'misi', amount: def.cash });
  addDiamonds(state, missionDiamonds(def));
  addXp(state, ctx, def.xp);
  return OK;
}

export const progressSystem: System = {
  id: 'progress',

  onDay(state, ctx) {
    // Misi musiman: dibuat saat musim bermisi dimulai; yang musimnya sudah lewat dibuang bila sudah diklaim atau tak relevan.
    const want = wantedSeasonal(state);
    const cur = state.missions.seasonal;
    if (want && (!cur || cur.key !== want.key)) state.missions.seasonal = want;
    else if (!want && cur && (cur.claimed || (state.stats[cur.stat] ?? 0) - cur.baseline < cur.goal)) state.missions.seasonal = null;
    // Misi harian baru tiap hari permainan.
    if (!state.missions.daily || state.missions.daily.day !== state.clock.elapsedDays) state.missions.daily = createDailyMissions(state);
    // Misi mingguan baru tiap 7 hari (atau bila belum ada, mis. simpanan lama).
    if (!state.missions.weekly || (state.clock.elapsedDays % 7 === 0 && state.missions.weekly.period !== `w${Math.floor(state.clock.elapsedDays / 7)}`)) {
      state.missions.weekly = createWeeklyMission(state);
    }
    // Beri tahu sekali saat misi tercapai.
    for (const m of missionStatuses(state)) {
      const key = `notified_${m.def.id}`;
      if (m.done && !m.claimed && !state.stats[key]) {
        state.stats[key] = 1;
        pushMessage(state, ctx, { from: 'Misi', kind: 'info', textKey: 'msg.mission_done', params: { mission: `mission.${m.def.id}` } });
      }
    }
  },

  // Setelah sistem keuangan, supaya laporan bulan lalu sudah tersedia.
  onMonthStart(state, ctx) {
    const rooms = allRooms(state);
    const occ = rooms.length ? occupied(state) / rooms.length : 0;
    const last = state.finance.reports.at(-1);
    addXp(state, ctx, 25 + Math.round(occ * 25) + (last && last.net > 0 ? 15 : 0));
    state.missions.monthly = createMonthlyMission(state);
  },
};

// ---- Langkah awal (tutorial aktif) ----

export interface StarterGoal { id: 'penghuni' | 'perabot' | 'iklan' | 'misi'; done: boolean; go: string }

/** Empat langkah awal yang terdeteksi otomatis dari tindakan pemain; dipakai penanda "Langkah awal" di layar. */
export function starterGoals(state: GameState): StarterGoal[] {
  return [
    { id: 'penghuni', done: (state.stats.moveIns ?? 0) >= 1, go: 'calon' },
    { id: 'perabot', done: (state.stats.upgrades ?? 0) >= 1, go: 'toko' },
    { id: 'iklan', done: (state.stats.campaigns ?? 0) >= 1, go: 'iklan' },
    { id: 'misi', done: state.missions.claimed.length >= 1, go: 'misi' },
  ];
}

/** Langkah awal berikutnya yang belum selesai, atau null bila semua selesai atau permainan sudah lama berjalan. */
export function nextStarterGoal(state: GameState): { goal: StarterGoal; index: number; total: number } | null {
  if (state.clock.elapsedDays > 90) return null;
  const goals = starterGoals(state);
  const index = goals.findIndex((g) => !g.done);
  return index < 0 ? null : { goal: goals[index]!, index, total: goals.length };
}

// ---- Misi musiman ----

/** Misi tiap musim: urutan = prioritas bila beberapa musim berlangsung bersamaan. */
export const SEASON_MISSIONS: { season: SeasonId; stat: string; goal: number; cash: number; xp: number; renew: 'year' | 'month' }[] = [
  { season: 'tahun_ajaran', stat: 'moveIns', goal: 2, cash: 700_000, xp: 25, renew: 'year' },
  { season: 'ramadan', stat: 'gatherings', goal: 1, cash: 500_000, xp: 20, renew: 'year' },
  { season: 'agustusan', stat: 'gatherings', goal: 1, cash: 400_000, xp: 20, renew: 'year' },
  { season: 'lebaran', stat: 'suppliesRefilled', goal: 1, cash: 300_000, xp: 15, renew: 'year' },
  { season: 'natal', stat: 'roomManaged', goal: 2, cash: 300_000, xp: 15, renew: 'year' },
  { season: 'imlek', stat: 'roomManaged', goal: 2, cash: 300_000, xp: 15, renew: 'year' },
  { season: 'akhir_tahun', stat: 'roomManaged', goal: 2, cash: 300_000, xp: 15, renew: 'year' },
  { season: 'hujan', stat: 'roomManaged', goal: 4, cash: 350_000, xp: 15, renew: 'month' },
];

/** Misi musiman yang seharusnya aktif hari ini (null bila tak ada musim bermisi). */
export function wantedSeasonal(state: GameState): SeasonalMission | null {
  const now = seasonsOn(state.clock.date);
  const def = SEASON_MISSIONS.find((m) => now.has(m.season));
  if (!def) return null;
  const d = state.clock.date;
  const key = def.renew === 'month' ? `${def.season}:${d.y}-${d.m}` : `${def.season}:${d.y}`;
  return { key, season: def.season, stat: def.stat, goal: def.goal, baseline: state.stats[def.stat] ?? 0, cash: def.cash, xp: def.xp, claimed: false };
}

export interface SeasonalStatus { mission: SeasonalMission; value: number; goal: number; done: boolean; claimed: boolean }

export function seasonalMissionStatus(state: GameState): SeasonalStatus | null {
  const m = state.missions.seasonal;
  if (!m) return null;
  const value = Math.min(m.goal, Math.max(0, (state.stats[m.stat] ?? 0) - m.baseline));
  return { mission: m, value, goal: m.goal, done: value >= m.goal, claimed: m.claimed };
}

export function claimSeasonalMission(state: GameState, ctx: Ctx): CommandResult {
  const st = seasonalMissionStatus(state);
  if (!st) return fail('err.bad_mission');
  if (st.claimed) return fail('err.already_claimed');
  if (!st.done) return fail('err.mission_open');
  st.mission.claimed = true;
  state.finance.cash += st.mission.cash;
  state.finance.ledger.push({ date: { ...state.clock.date }, period: periodOf(state.clock.date), kind: 'income', category: 'misi', amount: st.mission.cash });
  addDiamonds(state, SEASONAL_MISSION_DIAMONDS);
  addXp(state, ctx, st.mission.xp);
  return OK;
}

// ---- Target berikutnya (setelah langkah awal selesai) ----

export interface Ambition { id: 'kamar' | 'misi' | 'cabang' | 'tantangan' | 'liga'; go: string }

/** Satu tujuan jangka menengah yang sebaiknya dikejar sesudah langkah awal selesai; null bila belum waktunya atau tak ada. */
export function nextAmbition(state: GameState): Ambition | null {
  if (nextStarterGoal(state)) return null; // langkah awal masih berjalan
  const lv = levelOf(state.progress.xp);
  if (allRooms(state).length < 4) return { id: 'kamar', go: 'ekspansi' };
  if (!state.missions.daily || state.missions.daily.items.every((i) => !i.claimed)) return { id: 'misi', go: 'misi' };
  if (lv >= 10 && state.branches.length === 0) return { id: 'cabang', go: 'cabang' };
  if ((state.missions.challengesClaimed ?? []).length === 0) return { id: 'tantangan', go: 'seri' };
  return { id: 'liga', go: 'liga' };
}
