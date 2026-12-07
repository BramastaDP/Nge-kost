import { book, pushMessage, type Ctx } from '../engine/helpers';
import { prevPeriod } from '../engine/calendar';
import type { CityId, GameState } from '../engine/types';
import { lotCityId } from '../data/world';
import { branchIncome, branchOf } from './branches';
import { seasonOf } from './cityEconomy';
import type { System } from './types';

const roundK = (n: number): number => Math.round(n / 1000) * 1000;

/** Kota tempat pemain punya cabang atau usaha kavling (selain kost utama). */
function activeCities(state: GameState): CityId[] {
  const out = new Set<CityId>();
  for (const b of state.branches) out.add(b.cityId);
  for (const h of state.holdings) { const c = lotCityId(h.lotId); if (c !== 'jakarta') out.add(c); }
  return [...out];
}

/**
 * Kabar dan peristiwa khas kota yang membuat ekonomi kota terasa hidup: pergantian musim (kalender kampus & wisata)
 * dan kejadian lokal (wisuda, Sekaten, abu Merapi). Hanya berlaku untuk kota tempat pemain punya sesuatu.
 */
export const cityEventsSystem: System = {
  id: 'cityEvents',

  onMonthStart(state, ctx: Ctx) {
    const m = state.clock.date.m;
    const prevM = m === 1 ? 12 : m - 1;
    const prev = prevPeriod(state.clock.date);
    for (const city of activeCities(state)) {
      const season = seasonOf(city, m);
      if (!season) continue;
      if (seasonOf(city, prevM)?.id !== season.id) {
        pushMessage(state, ctx, { from: 'Kabar Kota', kind: 'info', textKey: `msg.season.${season.id}`, params: { city: `city.${city}` } });
      }
      const b = branchOf(state, city);
      const busyBase = b ? Math.max(500_000, branchIncome(state, city).revenue - branchIncome(state, city).cost) : 0;
      // Wisuda kampus (Feb, Mei, Agu, Nov): orang tua menginap dan mencari kamar.
      if (city === 'yogyakarta' && b && [2, 5, 8, 11].includes(m) && ctx.rng.chance(0.7)) {
        const amount = roundK(busyBase * ctx.rng.float(0.25, 0.5));
        book(state, { kind: 'income', category: 'sewa_investasi', amount, period: prev, note: `cabang_${city}_wisuda` });
        pushMessage(state, ctx, { from: 'Kabar Kota', kind: 'info', textKey: 'msg.city_event.wisuda', params: { city: `city.${city}`, amount } });
      }
      // Sekaten dan Grebeg (kira-kira Okt): pasar malam ramai, usaha dan cabang ikut kebanjiran pengunjung.
      if (city === 'yogyakarta' && m === 10 && (b || state.holdings.some((h) => h.building && lotCityId(h.lotId) === city)) && ctx.rng.chance(0.8)) {
        const amount = roundK(Math.max(600_000, busyBase * 0.4));
        book(state, { kind: 'income', category: 'sewa_investasi', amount, period: prev, note: `${city}_sekaten` });
        pushMessage(state, ctx, { from: 'Kabar Kota', kind: 'info', textKey: 'msg.city_event.sekaten', params: { city: `city.${city}`, amount } });
      }
      // Abu Merapi: jarang, tetapi membuat biaya bersih-bersih mendadak.
      if (city === 'yogyakarta' && ctx.rng.chance(0.04)) {
        const n = (b ? 1 : 0) + state.holdings.filter((h) => h.building && lotCityId(h.lotId) === city).length;
        if (n > 0) {
          const amount = roundK(ctx.rng.int(180_000, 420_000) * n);
          book(state, { kind: 'expense', category: 'perawatan', amount, period: prev, note: `${city}_abu_merapi` });
          state.world.abuUntilDay = state.clock.elapsedDays + 6;
          pushMessage(state, ctx, { from: 'Kabar Kota', kind: 'info', textKey: 'msg.city_event.abu_merapi', params: { city: `city.${city}`, amount } });
        }
      }
    }
  },
};
