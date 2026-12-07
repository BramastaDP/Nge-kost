import { compareDate } from '../engine/calendar';
import { allRooms, livingTenants } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { levelOf } from './progress';
import { netWorth } from '../systems/invest';
import { lotCityId } from './world';

export type AchievementTier = 'perunggu' | 'perak' | 'emas' | 'legenda';

export const TIER_XP: Record<AchievementTier, number> = {
  perunggu: 20,
  perak: 40,
  emas: 80,
  legenda: 150,
};

export interface AchievementDef {
  id: string;
  tier: AchievementTier;
  check(state: GameState): boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'penuh_pertama',
    tier: 'perunggu',
    check(state) {
      const rooms = allRooms(state);
      return rooms.length > 0 && rooms.every((r) => !!r.tenantId);
    },
  },
  {
    id: 'tuan_rumah_hangat',
    tier: 'perunggu',
    check: (state) => (state.stats.gatherings ?? 0) >= 5,
  },
  {
    id: 'bebas_utang',
    tier: 'perunggu',
    check: (state) => (state.stats.loansTaken ?? 0) >= 1 && state.loans.length === 0 && state.credit >= 60,
  },
  {
    id: 'juragan_ramah',
    tier: 'perak',
    check(state) {
      const active = livingTenants(state).filter((t) => t.status === 'tinggal');
      if (active.length < 4) return false;
      const avgSat = active.reduce((a, t) => a + t.satisfaction, 0) / active.length;
      return avgSat >= 85;
    },
  },
  {
    id: 'bebas_tunggakan',
    tier: 'perak',
    check(state) {
      const onTime = Object.values(state.tenants).reduce((a, t) => a + t.record.onTime, 0);
      if (onTime < 15) return false;
      return !state.invoices.some((i) => i.status === 'open' && compareDate(i.due, state.clock.date) < 0);
    },
  },
  {
    id: 'lulus_bareng',
    tier: 'perak',
    check(state) {
      const n = Object.values(state.tenants).filter(
        (t) => t.status === 'pindah' && (t.leaveReason === 'lulus' || t.leaveReason === 'menikah'),
      ).length;
      return n >= 3;
    },
  },
  {
    id: 'serba_lengkap',
    tier: 'perak',
    check: (state) => (state.properties[0]?.common.length ?? 0) >= 4,
  },
  {
    id: 'tim_solid',
    tier: 'perak',
    check: (state) => state.staff.length >= 4,
  },
  {
    id: 'warung_laris',
    tier: 'perak',
    check: (state) => state.warung.level >= 3,
  },
  {
    id: 'tahan_badai',
    tier: 'emas',
    check: (state) => (state.stats.resesiProfit ?? 0) >= 1,
  },
  {
    id: 'raja_gang',
    tier: 'emas',
    check: (state) => state.holdings.length >= 3 && state.holdings.some((h) => h.building === 'cabang'),
  },
  {
    id: 'tanpa_kabur',
    tier: 'emas',
    check(state) {
      if (state.clock.elapsedDays < 365 || state.reputation < 70) return false;
      return !Object.values(state.tenants).some((t) => t.leaveReason === 'kabur' || t.leaveReason === 'diusir');
    },
  },
  {
    id: 'penulis_cerita',
    tier: 'emas',
    check: (state) => Object.keys(state.stories.completed).length >= 2,
  },
  {
    id: 'legenda_kost',
    tier: 'emas',
    check: (state) =>
      levelOf(state.progress.xp) >= 10 && netWorth(state) >= 150_000_000 && state.reputation >= 85,
  },
];

/** Target Legenda: sasaran jangka panjang setelah Juragan Legenda, supaya pemain lama tetap punya tujuan. */
ACHIEVEMENTS.push(
  { id: 'miliarder', tier: 'legenda', check: (state) => netWorth(state) >= 1_000_000_000 },
  { id: 'taipan', tier: 'legenda', check: (state) => netWorth(state) >= 5_000_000_000 },
  { id: 'lima_tahun', tier: 'legenda', check: (state) => state.clock.elapsedDays >= 1825 && state.reputation >= 80 },
  { id: 'juragan_jogja', tier: 'perak', check: (state) => state.branches.some((b) => b.cityId === 'yogyakarta') },
  { id: 'raja_angkringan', tier: 'perak', check: (state) => state.holdings.some((h) => h.building === 'angkringan' && lotCityId(h.lotId) === 'yogyakarta') },
  {
    id: 'juragan_kampus',
    tier: 'emas',
    check: (state) => state.branches.some((b) => b.cityId === 'yogyakarta') && state.holdings.filter((h) => h.building && lotCityId(h.lotId) === 'yogyakarta').length >= 4,
  },
  { id: 'warga_aktif', tier: 'perunggu', check: (state) => (state.world?.rtRep ?? 0) >= 20 },
  { id: 'tokoh_kampung', tier: 'emas', check: (state) => (state.world?.rtRep ?? 0) >= 60 },
  { id: 'pemburu_momen', tier: 'perak', check: (state) => (state.stats.moments ?? 0) >= 15 },
  { id: 'pondok_penuh', tier: 'perak', check: (state) => state.branches.some((b) => !!b.ops && b.ops.rooms.length > 0 && b.ops.tenants.length === b.ops.rooms.length) },
  {
    id: 'pondok_betah',
    tier: 'emas',
    check: (state) => state.branches.some((b) => !!b.ops && b.ops.tenants.length >= 6 && b.ops.tenants.reduce((a, t) => a + t.mood, 0) / b.ops.tenants.length >= 75),
  },
  { id: 'juara_liga', tier: 'emas', check: (state) => (state.liga?.history ?? []).some((h) => h.rank === 1) },
  { id: 'langganan_podium', tier: 'perak', check: (state) => (state.liga?.history ?? []).filter((h) => h.rank <= 3).length >= 3 },
  { id: 'seri_pertama', tier: 'perunggu', check: (state) => (state.missions.series?.done ?? 0) >= 1 },
  { id: 'penakluk_tantangan', tier: 'emas', check: (state) => (state.missions.challengesClaimed ?? []).length >= 1 },
  { id: 'cabang_tiga', tier: 'legenda', check: (state) => state.holdings.filter((h) => h.building === 'cabang').length >= 3 },
  {
    id: 'gedung_penuh',
    tier: 'legenda',
    check(state) {
      const rooms = allRooms(state);
      return rooms.length >= 20 && rooms.every((r) => !!r.tenantId);
    },
  },
  {
    id: 'kost_sempurna',
    tier: 'legenda',
    check(state) {
      const rooms = allRooms(state);
      if (rooms.length < 10 || state.reputation < 90) return false;
      const active = livingTenants(state).filter((t) => t.status === 'tinggal');
      if (active.length < 8) return false;
      return active.reduce((a, t) => a + t.satisfaction, 0) / active.length >= 90;
    },
  },
  {
    id: 'mandiri_kaya',
    tier: 'legenda',
    check: (state) => netWorth(state) >= 500_000_000 && state.loans.length === 0 && state.credit >= 80,
  },
);

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<string, AchievementDef>;
