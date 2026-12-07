import { book, fail, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState, SeriesState } from '../engine/types';
import { allRooms } from '../engine/helpers';
import { addDiamonds } from './diamonds';
import { addXp } from './progress';
import type { System } from './types';

// ---------- Seri misi bercerita ----------

export interface SeriesStep { stat: string; goal: number; cash: number; xp: number; text: string }
export interface SeriesDef { id: string; title: string; intro: string; steps: SeriesStep[]; bonusDiamonds: number }

export const SERIES: readonly SeriesDef[] = [
  {
    id: 'mahasiswa_baru', title: 'Pindahan Mahasiswa Baru', bonusDiamonds: 0.3,
    intro: 'Seorang mahasiswa baru mencari kost dekat kampus. Bantu dia betah dari hari pertama.',
    steps: [
      { stat: 'moveIns', goal: 1, cash: 200_000, xp: 10, text: 'Terima satu penghuni baru.' },
      { stat: 'screens', goal: 1, cash: 150_000, xp: 8, text: 'Periksa latar calon penghuni lewat penyaringan.' },
      { stat: 'rentSet', goal: 1, cash: 150_000, xp: 8, text: 'Atur sewa sebuah kamar agar bersahabat.' },
      { stat: 'gatherings', goal: 1, cash: 250_000, xp: 12, text: 'Adakan acara kumpul supaya dia mudah berkenalan.' },
      { stat: 'moments', goal: 1, cash: 400_000, xp: 20, text: 'Ambil satu momen kota untuk memperkenalkan lingkungan.' },
    ],
  },
  {
    id: 'kost_naik_kelas', title: 'Kost Naik Kelas', bonusDiamonds: 0.4,
    intro: 'Tamu penting akan berkunjung bulan depan. Saatnya mempercantik kostmu.',
    steps: [
      { stat: 'upgrades', goal: 2, cash: 300_000, xp: 14, text: 'Lakukan 2 peningkatan kamar atau fasilitas.' },
      { stat: 'roomManaged', goal: 3, cash: 250_000, xp: 12, text: 'Bersihkan atau rawat 3 kamar.' },
      { stat: 'campaigns', goal: 1, cash: 300_000, xp: 12, text: 'Pasang iklan baru untuk kostmu.' },
      { stat: 'suppliesRefilled', goal: 1, cash: 200_000, xp: 8, text: 'Isi ulang stok perlengkapan.' },
      { stat: 'hires', goal: 1, cash: 600_000, xp: 25, text: 'Rekrut satu karyawan untuk membantumu.' },
    ],
  },
  {
    id: 'juragan_kampung', title: 'Juragan Kampung', bonusDiamonds: 0.5,
    intro: 'Pak RT mengajakmu lebih akrab dengan warga. Jadilah juragan yang dikenal baik.',
    steps: [
      { stat: 'moments', goal: 3, cash: 400_000, xp: 18, text: 'Ambil 3 momen kota.' },
      { stat: 'gatherings', goal: 2, cash: 400_000, xp: 18, text: 'Adakan 2 acara kumpul.' },
      { stat: 'collects', goal: 3, cash: 300_000, xp: 12, text: 'Tagih sewa 3 kali.' },
      { stat: 'moveIns', goal: 2, cash: 500_000, xp: 20, text: 'Terima 2 penghuni baru.' },
      { stat: 'pondokActs', goal: 1, cash: 800_000, xp: 30, text: 'Adakan satu kegiatan di pondok cabang (atau selesaikan dengan kegiatan kost lain bila belum punya).' },
    ],
  },
];

export function seriesState(state: GameState): SeriesState {
  return (state.missions.series ??= { index: 0, step: 0, baseline: state.stats[SERIES[0]!.steps[0]!.stat] ?? 0, done: 0 });
}

export interface SeriesStatus { def: SeriesDef; step: number; total: number; value: number; goal: number; done: boolean; finished: boolean; text: string }

export function seriesStatus(state: GameState): SeriesStatus | null {
  const s = state.missions.series ?? null;
  if (!s) return null;
  const def = SERIES[s.index];
  if (!def) return null;
  const st = def.steps[s.step]!;
  const value = Math.min(st.goal, Math.max(0, (state.stats[st.stat] ?? 0) - s.baseline));
  return { def, step: s.step, total: def.steps.length, value, goal: st.goal, done: value >= st.goal, finished: false, text: st.text };
}

export function claimSeriesStep(state: GameState, ctx: Ctx): CommandResult {
  const status = seriesStatus(state);
  const s = state.missions.series;
  if (!status || !s) return fail('err.bad_mission');
  if (!status.done) return fail('err.mission_open');
  const st = status.def.steps[s.step]!;
  state.finance.cash += st.cash;
  state.finance.ledger.push({ date: { ...state.clock.date }, period: `${state.clock.date.y}-${String(state.clock.date.m).padStart(2, '0')}`, kind: 'income', category: 'misi', amount: st.cash });
  addXp(state, ctx, st.xp);
  if (s.step + 1 >= status.def.steps.length) {
    addDiamonds(state, status.def.bonusDiamonds);
    pushMessage(state, ctx, { from: 'Misi', kind: 'info', textKey: 'msg.series_done', params: { title: status.def.title } });
    s.done += 1;
    s.index += 1;
    s.step = 0;
    const next = SERIES[s.index];
    s.baseline = next ? state.stats[next.steps[0]!.stat] ?? 0 : 0;
  } else {
    s.step += 1;
    s.baseline = state.stats[status.def.steps[s.step]!.stat] ?? 0;
  }
  return OK;
}

// ---------- Tantangan sukarela ----------

export interface ChallengeDef { id: string; title: string; desc: string; days: number; cash: number; diamonds: number }

export const CHALLENGES: readonly ChallengeDef[] = [
  { id: 'tanpa_utang', title: 'Bebas Utang', desc: 'Tidak punya pinjaman sama sekali selama 180 hari berturut-turut.', days: 180, cash: 5_000_000, diamonds: 0.4 },
  { id: 'kamar_penuh', title: 'Kamar Selalu Penuh', desc: 'Seluruh kamar terisi selama 90 hari berturut-turut.', days: 90, cash: 4_000_000, diamonds: 0.4 },
  { id: 'penghuni_betah', title: 'Penghuni Betah', desc: 'Kepuasan rata-rata penghuni minimal 85 selama 60 hari berturut-turut.', days: 60, cash: 3_000_000, diamonds: 0.3 },
  { id: 'nama_harum', title: 'Nama Harum', desc: 'Reputasi kost minimal 95 selama 45 hari berturut-turut.', days: 45, cash: 3_000_000, diamonds: 0.3 },
];

const streakKey = (id: string): string => `ch_${id}`;

function conditionMet(state: GameState, id: string): boolean {
  const rooms = allRooms(state);
  switch (id) {
    case 'tanpa_utang': return state.loans.length === 0 && state.clock.elapsedDays > 0;
    case 'kamar_penuh': return rooms.length > 0 && rooms.every((r) => !!r.tenantId);
    case 'penghuni_betah': {
      const t = Object.values(state.tenants).filter((x) => x.status !== 'pindah');
      return t.length > 0 && t.reduce((a, x) => a + x.satisfaction, 0) / t.length >= 85;
    }
    case 'nama_harum': return state.reputation >= 95;
    default: return false;
  }
}

export interface ChallengeStatus { def: ChallengeDef; streak: number; done: boolean; claimed: boolean }

export function challengeStatuses(state: GameState): ChallengeStatus[] {
  const claimed = state.missions.challengesClaimed ?? [];
  return CHALLENGES.map((def) => {
    const streak = Math.min(def.days, state.stats[streakKey(def.id)] ?? 0);
    return { def, streak, done: streak >= def.days, claimed: claimed.includes(def.id) };
  });
}

export function claimChallenge(state: GameState, ctx: Ctx, id: string): CommandResult {
  const st = challengeStatuses(state).find((x) => x.def.id === id);
  if (!st) return fail('err.bad_mission');
  if (st.claimed) return fail('err.already_claimed');
  if (!st.done) return fail('err.mission_open');
  (state.missions.challengesClaimed ??= []).push(id);
  book(state, { kind: 'income', category: 'misi', amount: st.def.cash, note: `tantangan_${id}` });
  addDiamonds(state, st.def.diamonds);
  addXp(state, ctx, 60);
  pushMessage(state, ctx, { from: 'Misi', kind: 'info', textKey: 'msg.challenge_done', params: { title: st.def.title } });
  return OK;
}

// ---------- Tema mingguan ----------

export interface WeeklyTheme { id: string; title: string; desc: string; commands: readonly string[] }
export const THEMES: readonly WeeklyTheme[] = [
  { id: 'kebersihan', title: 'Pekan Kebersihan', desc: 'Tindakan membersihkan dan merawat kamar memberi XP tambahan.', commands: ['clean_room', 'repair_room', 'care_all', 'refill_supply'] },
  { id: 'sosial', title: 'Pekan Keakraban', desc: 'Acara kumpul, momen kota, dan kegiatan pondok memberi XP tambahan.', commands: ['host_gathering', 'claim_city_moment', 'branch_activity'] },
  { id: 'bisnis', title: 'Pekan Bisnis', desc: 'Menagih sewa, mengatur harga, dan memasang iklan memberi XP tambahan.', commands: ['collect', 'collect_all', 'set_rent', 'start_campaign'] },
  { id: 'tumbuh', title: 'Pekan Bertumbuh', desc: 'Menerima penghuni dan meningkatkan kost memberi XP tambahan.', commands: ['accept_prospect', 'branch_accept', 'buy_upgrade', 'build_common'] },
];
export const THEME_BONUS_XP = 5;
export const THEME_DAILY_CAP = 3;

export const weeklyTheme = (state: GameState): WeeklyTheme => THEMES[Math.floor(state.clock.elapsedDays / 7) % THEMES.length]!;

/** XP tambahan untuk tindakan yang cocok dengan tema pekan ini (maks. 3 kali per hari). */
export function themeBonusXp(state: GameState, cmdType: string): number {
  if (!weeklyTheme(state).commands.includes(cmdType)) return 0;
  const day = state.clock.elapsedDays;
  if (state.stats['themeDay'] !== day) { state.stats['themeDay'] = day; state.stats['themeCount'] = 0; }
  if ((state.stats['themeCount'] ?? 0) >= THEME_DAILY_CAP) return 0;
  state.stats['themeCount'] = (state.stats['themeCount'] ?? 0) + 1;
  return THEME_BONUS_XP;
}

export const questsSystem: System = {
  id: 'quests',
  onDay(state) {
    seriesState(state);
    for (const c of CHALLENGES) {
      const k = streakKey(c.id);
      state.stats[k] = conditionMet(state, c.id) ? (state.stats[k] ?? 0) + 1 : 0;
    }
  },
};
