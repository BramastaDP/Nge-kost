import { allRooms, clamp, livingTenants } from '../engine/helpers';
import type { Ctx } from '../engine/helpers';
import type { GameState, LeaveReason, Review, Tenant } from '../engine/types';
import { SUPPLY_KINDS } from '../data/supplies';
import { appealTotal } from './facilities';
import { averageAffinity } from './social';
import { marketRentFor, reputationPremium } from './wellbeing';
import type { System } from './types';

export interface RepFactor {
  key: string;
  value: number;
}

const BAD_REASONS: LeaveReason[] = ['tidak_betah', 'diusir', 'kabur', 'pindah_saingan'];

/** Rata-rata bintang dari ulasan terbaru; null bila belum ada. */
export function reviewAverage(state: Pick<GameState, 'reviews'>, last = 10): number | null {
  const rs = state.reviews.slice(-last);
  return rs.length ? rs.reduce((a, r) => a + r.stars, 0) / rs.length : null;
}

/** Skor kamar 0-100 dari kebersihan dan kondisi, rata-rata semua kamar. */
export function roomScore(state: GameState): number {
  const rooms = allRooms(state);
  if (rooms.length === 0) return 0;
  return rooms.reduce((a, r) => a + (r.cleanliness + r.condition) / 2, 0) / rooms.length;
}

/** Penyusun reputasi: target jangka panjang (0-100) dan rinciannya. Murni, tanpa RNG. */
export function reputationFactors(state: GameState): { target: number; factors: RepFactor[] } {
  const f: RepFactor[] = [];
  const living = livingTenants(state).filter((t) => t.status === 'tinggal');
  if (living.length > 0) {
    const avg = living.reduce((a, t) => a + t.satisfaction, 0) / living.length;
    f.push({ key: 'rep.satisfaction', value: (avg - 65) * 0.4 });
  }
  f.push({ key: 'rep.rooms', value: (roomScore(state) - 60) * 0.25 });
  const stars = reviewAverage(state);
  if (stars !== null) f.push({ key: 'rep.reviews', value: (stars - 3.5) * 8 });

  const rooms = allRooms(state);
  if (rooms.length > 0) {
    const avgRent = rooms.reduce((a, r) => a + r.rent, 0) / rooms.length;
    // Dibagi premi reputasi supaya harga tidak ikut menaikkan reputasi lewat lingkaran tertutup.
    const market = rooms.reduce((a, r) => a + marketRentFor(state, r.sizeM2, r.bathroom === 'dalam', r.facilities), 0) / rooms.length / reputationPremium(state);
    f.push({ key: 'rep.price', value: clamp((1 - avgRent / market) * 10, -6, 6) });
  }
  const open = living.reduce((a, t) => a + t.openViolations.length, 0);
  const appeal = appealTotal(state);
  if (appeal > 0) f.push({ key: 'rep.facilities', value: Math.min(6, appeal * 0.7) });
  if (living.length >= 2) f.push({ key: 'rep.social', value: clamp(averageAffinity(state) * 0.12, -5, 5) });
  // Token listrik, air galon, atau gas habis: kabar buruknya cepat menyebar di antara penghuni dan calon penghuni.
  const empty = SUPPLY_KINDS.filter((k) => state.supplies[k] <= 0).length;
  if (empty > 0) f.push({ key: 'rep.supplies', value: -Math.min(12, empty * 4) });
  f.push({ key: 'rep.order', value: -Math.min(8, open * 2) });
  return { target: clamp(50 + f.reduce((a, x) => a + x.value, 0), 0, 100), factors: f };
}

const starsFor = (sat: number): number => (sat >= 85 ? 5 : sat >= 70 ? 4 : sat >= 55 ? 3 : sat >= 40 ? 2 : 1);

/** Ulasan dari penghuni yang pindah; yang kabur tidak sempat menulis. */
export function addReview(state: GameState, ctx: Ctx, t: Tenant, reason: LeaveReason): Review | null {
  if (reason === 'kabur') return null;
  let stars = starsFor(t.satisfaction);
  if (reason === 'diusir') stars = Math.min(stars, 2);
  const review: Review = {
    date: { ...state.clock.date },
    name: t.name,
    stars,
    textKey: `review.${stars}.${ctx.rng.int(1, 2)}`,
  };
  state.reviews.push(review);
  if (state.reviews.length > 30) state.reviews.shift();
  return review;
}

export const isBadExit = (r: LeaveReason): boolean => BAD_REASONS.includes(r);

export const reputationSystem: System = {
  id: 'reputation',

  onMonthStart(state) {
    // Reputasi pelan-pelan mendekati kenyataan; kejadian hanya memberi dorongan sementara.
    const { target } = reputationFactors(state);
    state.reputation = clamp(state.reputation + (target - state.reputation) * 0.15, 0, 100);
  },
};
