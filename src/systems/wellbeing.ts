import { bondOf, clamp, findRoom, livingTenants, playerTitle, pushMessage } from '../engine/helpers';
import { addDays, compareDate } from '../engine/calendar';
import type { GameState, Tenant } from '../engine/types';
import { cityOf } from '../data/cities';
import { ECONOMY, inflationFactor } from '../data/economy';
import { REGION_BY_ID } from '../data/people';
import { ruleLevel, totalStrictness } from '../data/rules';
import { facilityPremium, FACILITY_VALUE } from '../data/upgrades';
import { buildingRentPremium } from './market';
import { commonSatisfaction } from './facilities';
import { landmarkMultipliers, NORTH_RENT_MULT } from './expansion';
import { habitConflicts } from './rules';
import { staffSatisfaction } from './staff';
import { decorSatisfaction, themeSatisfaction } from './decor';
import { warungSatisfaction } from './warung';
import { lotSatisfactionBonus } from './invest';
import { socialFactor } from './social';
import { MAX_ROOM_RENT } from './rooms';
import { supplySatisfaction } from './supplies';
import type { System } from './types';

export interface Factor {
  key: string;
  value: number;
}


/**
 * Kost yang bereputasi baik boleh menaruh harga sedikit lebih tinggi dan penghuni menganggapnya wajar;
 * reputasi buruk menekan harga yang bisa diterima. Reputasi 50 = netral (×1,0), 100 = ×1,1, 0 = ×0,9.
 */
export const reputationPremium = (state: Pick<GameState, 'reputation'>): number => 0.9 + 0.2 * (state.reputation / 100);

/** Harga pasar wajar untuk sebuah kamar saat ini (maksimal `MAX_ROOM_RENT` = Rp 4.000.000). */
export function marketRentFor(state: GameState, sizeM2: number, inside: boolean, facilities: string[] = [], painted = false): number {
  const raw =
    ECONOMY.marketRent *
    reputationPremium(state) *
    inflationFactor(state.clock.elapsedDays) *
    state.market.rentIndex *
    cityOf(state).rentMult *
    (state.world.unlockedNorth ? NORTH_RENT_MULT : 1) *
    landmarkMultipliers(state).rentMult *
    (1 + (sizeM2 - 9) * 0.04) *
    (inside ? 1.3 : 1) *
    (1 + facilityPremium(facilities) + (painted ? 0.03 : 0)) *
    (1 + buildingRentPremium(state));
  return Math.min(MAX_ROOM_RENT, raw);
}

/** Pengaruh harga sewa ke mood: negatif bila lebih mahal dari pasaran, positif bila diskon (maks. +10, min. −18). */
export const priceMood = (ratio: number, hemat = false): number => clamp((1 - ratio) * 30 * (hemat ? 1.5 : 1), -18, 10);

/** Rincian faktor kepuasan dan targetnya (0-100). */
export function satisfactionFactors(state: GameState, t: Tenant): { target: number; factors: Factor[] } {
  const room = t.roomId ? findRoom(state, t.roomId) : undefined;
  const f: Factor[] = [];
  if (room) {
    const cleanSens = t.traits.includes('rapi') ? 1.5 : t.traits.includes('jorok') ? 0.5 : 1;
    f.push({ key: 'sat.clean', value: (room.cleanliness - 60) * 0.15 * cleanSens });
    f.push({ key: 'sat.condition', value: (room.condition - 60) * 0.12 });
    const fac = room.facilities.reduce((a, x) => a + (FACILITY_VALUE[x] ?? 0), 0);
    f.push({ key: 'sat.facilities', value: clamp((fac - 7) * 0.8, -4, 8) + (room.bathroom === 'dalam' ? 4 : 0) + themeSatisfaction(room, t.traits) });
    const ratio = t.rent / marketRentFor(state, room.sizeM2, room.bathroom === 'dalam', room.facilities, !!room.painted);
    f.push({ key: 'sat.price', value: priceMood(ratio, t.traits.includes('hemat')) });
  }
  f.push({ key: 'sat.noise', value: -(t.noiseHeard * 0.25) });
  f.push({ key: 'sat.stress', value: t.stress > 30 ? -(t.stress - 30) * 0.12 : 0 });
  f.push({ key: 'sat.sick', value: t.sickUntil ? -8 : 0 });
  f.push({ key: 'sat.bond', value: clamp((bondOf(t, state.clock.date) - 50) * 0.3, -12, 12) });
  // Aturan: kebiasaan yang dibatasi bikin kesal; yang pendiam/religius senang dengan aturan ketat.
  const chafe = habitConflicts(t, state.rules).reduce((a, c) => a + (c.level === 2 ? 5 : 2.5), 0);
  const calm = t.traits.includes('pendiam') || t.traits.includes('religius') || t.traits.includes('rapi')
    ? Math.min(4, totalStrictness(state.rules) * 0.7) : 0;
  const guestsOk = t.traits.includes('ramah') ? -ruleLevel(state.rules, 'tamu') * 1.5 : 0;
  f.push({ key: 'sat.rules', value: calm - chafe + guestsOk });
  // Pelanggaran yang dibiarkan mengganggu penghuni lain.
  const open = livingTenants(state).reduce((a, x) => a + (x.id !== t.id && x.status === 'tinggal' ? x.openViolations.length : 0), 0);
  f.push({ key: 'sat.order', value: -Math.min(5, open * 1.5) * (t.traits.includes('rapi') || t.traits.includes('religius') ? 1.4 : 1) });
  f.push({ key: 'sat.common', value: commonSatisfaction(state, t) });
  f.push({ key: 'sat.staff', value: staffSatisfaction(state) });
  f.push({ key: 'sat.warung', value: warungSatisfaction(state, t) });
  const lotBonus = lotSatisfactionBonus(state);
  if (lotBonus > 0) f.push({ key: 'sat.lot_business', value: lotBonus });
  f.push({ key: 'sat.decor', value: decorSatisfaction(state, t) });
  f.push({ key: 'sat.social', value: socialFactor(state, t) });
  f.push({ key: 'sat.supplies', value: supplySatisfaction(state) });
  f.push({ key: 'sat.personality', value: t.traits.includes('ramah') ? 4 : t.traits.includes('pemarah') ? -4 : 0 });
  const target = clamp(57 + f.reduce((a, x) => a + x.value, 0), 0, 100);
  return { target, factors: f };
}

function stressTarget(state: GameState, t: Tenant): number {
  let s = 25;
  s += t.noiseHeard * 0.2;
  if (t.cash < t.rent * 0.3) s += 15;
  if (t.pendingIncome) s += 8;
  if (t.sickUntil) s += 10;
  const room = t.roomId ? findRoom(state, t.roomId) : undefined;
  if (room && room.cleanliness < 40) s += 8;
  if (t.traits.includes('ramah')) s -= 5;
  if (t.traits.includes('religius')) s -= 3;
  return clamp(s, 0, 100);
}

const isRainySeason = (m: number): boolean => m >= 11 || m <= 3;

const UNHAPPY_KEY: Record<string, string> = {
  'sat.clean': 'msg.unhappy.clean',
  'sat.condition': 'msg.unhappy.condition',
  'sat.facilities': 'msg.unhappy.generic',
  'sat.price': 'msg.unhappy.price',
  'sat.noise': 'msg.unhappy.noise',
  'sat.stress': 'msg.unhappy.generic',
  'sat.sick': 'msg.unhappy.generic',
  'sat.bond': 'msg.unhappy.bond',
  'sat.personality': 'msg.unhappy.generic',
  'sat.rules': 'msg.unhappy.generic',
  'sat.social': 'msg.unhappy.social',
  'sat.common': 'msg.unhappy.generic',
  'sat.staff': 'msg.unhappy.generic',
  'sat.warung': 'msg.unhappy.generic',
  'sat.decor': 'msg.unhappy.generic',
  'sat.supplies': 'msg.unhappy.supplies',
  'sat.order': 'msg.unhappy.order',
};

export const wellbeingSystem: System = {
  id: 'wellbeing',

  onDay(state, ctx) {
    const date = state.clock.date;
    for (const t of livingTenants(state)) {
      // Kesehatan: sakit lebih sering di musim hujan, kamar kotor, dan saat stres.
      if (t.sickUntil) {
        if (compareDate(date, t.sickUntil) >= 0) t.sickUntil = null;
      } else {
        const room = t.roomId ? findRoom(state, t.roomId) : undefined;
        const p = 0.0025 * (isRainySeason(date.m) ? 2.5 : 1) * (room && room.cleanliness < 40 ? 2 : 1) * (t.stress > 60 ? 1.5 : 1);
        if (ctx.rng.chance(p)) {
          t.sickUntil = addDays(date, ctx.rng.int(3, 7));
          if (ctx.rng.chance(0.5)) {
            pushMessage(state, ctx, {
              from: t.name, kind: 'tenant', textKey: 'msg.sick',
              params: { name: t.name, bu: playerTitle(state), sorry: REGION_BY_ID[t.region].sorry },
              ref: { type: 'tenant', id: t.id },
            });
          }
        }
      }
      t.health = t.sickUntil ? Math.max(35, t.health - 8) : Math.min(100, t.health + 5);

      t.stress += (stressTarget(state, t) - t.stress) * 0.05;
      const { target } = satisfactionFactors(state, t);
      const rate = 0.02 + ((100 - t.patience) / 100) * 0.03;
      t.satisfaction = clamp(t.satisfaction + (target - t.satisfaction) * rate, 0, 100);
    }
  },

  onMonthStart(state, ctx) {
    for (const t of livingTenants(state)) {
      if (t.status !== 'tinggal' || t.satisfaction >= 45) continue;
      if (!ctx.rng.chance(0.5)) continue;
      const { factors } = satisfactionFactors(state, t);
      const worst = [...factors].sort((a, b) => a.value - b.value)[0];
      pushMessage(state, ctx, {
        from: t.name, kind: 'tenant', textKey: UNHAPPY_KEY[worst?.key ?? ''] ?? 'msg.unhappy.generic',
        params: { name: t.name, bu: playerTitle(state), sorry: REGION_BY_ID[t.region].sorry },
        ref: { type: 'tenant', id: t.id },
      });
    }
  },
};
