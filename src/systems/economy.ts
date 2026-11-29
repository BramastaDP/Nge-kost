import { prevPeriod } from '../engine/calendar';
import { allRooms, clamp, livingTenants, pushMessage } from '../engine/helpers';
import type { GameState, MarketRegime, Rival } from '../engine/types';
import { cityOf } from '../data/cities';
import { ECONOMY, inflationFactor } from '../data/economy';
import { STRATEGY_RENT } from '../data/rivals';
import { appealTotal } from './facilities';
import { roomScore } from './reputation';
import type { System } from './types';

const REGIME_TARGET: Record<MarketRegime, { rent: number; demand: number }> = {
  normal: { rent: 1, demand: 1 },
  boom: { rent: 1.12, demand: 1.22 },
  resesi: { rent: 0.9, demand: 0.74 },
};

const NEXT_WEIGHTS: Record<MarketRegime, [MarketRegime, number][]> = {
  normal: [['normal', 50], ['boom', 25], ['resesi', 25]],
  boom: [['normal', 70], ['resesi', 30]],
  resesi: [['normal', 70], ['boom', 30]],
};

/** Harga sewa pasar rata-rata sebuah kamar standar saat ini. */
export const marketAverageRent = (state: GameState): number =>
  ECONOMY.marketRent * inflationFactor(state.clock.elapsedDays) * state.market.rentIndex * cityOf(state).rentMult;

/** Pengali penghasilan penghuni: resesi menggerus, boom menambah. */
export const incomeMult = (state: GameState): number =>
  state.market.regime === 'boom' ? 1.03 : state.market.regime === 'resesi' ? 0.94 : 1;

/** Pengali peluang uang masuk telat. */
export const delayMult = (state: GameState): number => (state.market.regime === 'resesi' ? 1.4 : 1);

/** Daya tarik sebuah kost (0-100): reputasi, kualitas, dan kewajaran harga. */
export function attractiveness(reputation: number, quality: number, rent: number, market: number): number {
  const value = clamp(60 - (rent / market - 1) * 120, 0, 100);
  return 0.4 * reputation + 0.35 * quality + 0.25 * value;
}

export function playerQuality(state: GameState): number {
  return clamp(roomScore(state) + appealTotal(state) * 3, 0, 100);
}

export function playerAvgRent(state: GameState): number {
  const rooms = allRooms(state);
  return rooms.length ? rooms.reduce((a, r) => a + r.rent, 0) / rooms.length : 0;
}

export const playerAttractiveness = (state: GameState): number =>
  attractiveness(state.reputation, playerQuality(state), playerAvgRent(state) || marketAverageRent(state), marketAverageRent(state));

export function rivalRent(state: GameState, r: Rival): number {
  return r.promoUntilDay > state.clock.elapsedDays ? r.rent * 0.85 : r.rent;
}

export const rivalAttractiveness = (state: GameState, r: Rival): number =>
  attractiveness(r.reputation, r.quality, rivalRent(state, r), marketAverageRent(state));

/** Pengali kedatangan calon penghuni dari persaingan: lebih menarik dari rata-rata = lebih banyak calon. */
export function competitionMult(state: GameState): number {
  if (state.rivals.length === 0) return 1;
  const mine = playerAttractiveness(state);
  const all = [mine, ...state.rivals.map((r) => rivalAttractiveness(state, r))];
  const mean = all.reduce((a, b) => a + b, 0) / all.length;
  return clamp(Math.pow(mine / Math.max(1, mean), 1.3), 0.6, 1.5);
}

export interface RankRow {
  id: string;
  name: string;
  player: boolean;
  score: number;
  reputation: number;
  quality: number;
  rent: number;
  occupancy: number;
}

/** Peringkat kost di kawasan, dari yang paling menarik. */
export function ranking(state: GameState): RankRow[] {
  const rooms = allRooms(state);
  const occ = rooms.length ? rooms.filter((r) => r.tenantId).length / rooms.length : 0;
  const rows: RankRow[] = [
    {
      id: 'me', name: state.properties[0]?.name ?? '', player: true, score: playerAttractiveness(state),
      reputation: state.reputation, quality: playerQuality(state), rent: playerAvgRent(state), occupancy: occ,
    },
    ...state.rivals.map((r) => ({
      id: r.id, name: r.name, player: false, score: rivalAttractiveness(state, r),
      reputation: r.reputation, quality: r.quality, rent: rivalRent(state, r), occupancy: r.occupancy,
    })),
  ];
  return rows.sort((a, b) => b.score - a.score);
}

export const economySystem: System = {
  id: 'economy',

  onMonthStart(state, ctx) {
    const day = state.clock.elapsedDays;
    const m = state.market;

    // 1) Rezim ekonomi berganti tiap beberapa bulan.
    if (day >= m.regimeUntilDay) {
      const next = ctx.rng.weighted(NEXT_WEIGHTS[m.regime]);
      if (next !== m.regime) {
        pushMessage(state, ctx, { from: 'Kabar Kost', kind: 'info', textKey: `msg.economy.${next}`, params: {} });
      }
      m.regime = next;
      m.regimeUntilDay = day + ctx.rng.int(4, 10) * 30;
    }
    const target = REGIME_TARGET[m.regime];
    m.rentIndex = clamp(m.rentIndex + (target.rent - m.rentIndex) * 0.25 + ctx.rng.float(-0.01, 0.01), 0.8, 1.25);
    m.demandIndex = clamp(m.demandIndex + (target.demand - m.demandIndex) * 0.25 + ctx.rng.float(-0.03, 0.03), 0.6, 1.4);
    m.history.push({ period: prevPeriod(state.clock.date), rentIndex: Math.round(m.rentIndex * 1000) / 1000, regime: m.regime });
    if (m.history.length > 36) m.history.shift();

    // 2) Kost saingan menyesuaikan harga, kualitas, dan promo.
    const market = marketAverageRent(state);
    const mine = playerAttractiveness(state);
    for (const r of state.rivals) {
      const goal = market * STRATEGY_RENT[r.strategy]! * (0.9 + 0.2 * (r.quality / 100));
      r.rent = Math.round((r.rent + (goal - r.rent) * 0.3 + ctx.rng.float(-15_000, 15_000)) / 10_000) * 10_000;
      if (r.quality < 98 && ctx.rng.chance(r.strategy === 'mewah' ? 0.6 : 0.45)) r.quality = clamp(r.quality + ctx.rng.int(1, 3), 0, 98);
      const a = rivalAttractiveness(state, r);
      const all = [mine, ...state.rivals.map((x) => rivalAttractiveness(state, x))];
      const mean = all.reduce((s, v) => s + v, 0) / all.length;
      const occTarget = clamp(0.55 + 0.45 * (a / mean - 0.8) + (m.demandIndex - 1) * 0.3, 0.3, 1);
      r.occupancy = clamp(r.occupancy + (occTarget - r.occupancy) * 0.4, 0.25, 1);
      r.reputation = clamp(r.reputation + (0.6 * r.quality + 0.4 * r.occupancy * 100 - r.reputation) * 0.1, 0, 100);
      if (r.promoUntilDay <= day && r.occupancy < 0.6 && ctx.rng.chance(0.25)) {
        r.promoUntilDay = day + 30;
        pushMessage(state, ctx, { from: 'Bu Sri (tetangga)', kind: 'info', textKey: 'msg.rival_promo', params: { rival: r.name } });
      }
    }

    // 3) Penghuni yang tak puas bisa dibajak kost yang lebih menarik.
    const best = state.rivals.reduce<Rival | null>((b, r) => (!b || rivalAttractiveness(state, r) > rivalAttractiveness(state, b) ? r : b), null);
    if (!best) return;
    const gap = rivalAttractiveness(state, best) - mine;
    for (const t of livingTenants(state)) {
      if (t.status !== 'tinggal' || t.satisfaction >= 50) continue;
      const p = 0.12 * clamp(gap / 30 + 0.5, 0, 1.5);
      if (!ctx.rng.chance(p)) continue;
      t.status = 'pamit';
      t.leaveReason = 'pindah_saingan';
      t.leaveOn = { ...state.clock.date, d: Math.min(28, state.clock.date.d + 7) };
      pushMessage(state, ctx, {
        from: t.name, kind: 'tenant', textKey: 'msg.poached',
        params: { name: t.name, rival: best.name, bu: state.player.gender === 'ibu' ? 'Bu' : 'Pak' },
        ref: { type: 'tenant', id: t.id },
      });
    }
  },
};
