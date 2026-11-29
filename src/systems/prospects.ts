import { addDays, compareDate } from '../engine/calendar';
import { allRooms, clamp, nextId, playerTitle, pushMessage, variantKey } from '../engine/helpers';
import { flagMult } from '../engine/events/flags';
import { seasonProspectMult } from '../data/calendar';
import { cityOf } from '../data/cities';
import { DIFFICULTY, inflationFactor } from '../data/economy';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../data/people';
import { HABITS } from '../data/personality';
import { ruleProspectMult, rulesAgainst } from '../data/rules';
import { competitionMult, marketAverageRent } from './economy';
import { NORTH_PROSPECT_MULT } from './expansion';
import { commonEffects } from './facilities';
import { marketingMult, occupationMults, pickSource } from './marketing';
import { generateProfile, roomFits } from './tenants';
import type { System } from './types';

export const prospectsSystem: System = {
  id: 'prospects',

  onDay(state, ctx) {
    const date = state.clock.date;
    state.prospects = state.prospects.filter((p) => compareDate(date, p.expires) <= 0);
    if (state.prospects.length >= 3) return;

    const reserved = new Set(state.prospects.map((p) => p.roomId));
    const vacant = allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id));
    if (vacant.length === 0) return;

    // Peluang calon penghuni datang: banyak kamar kosong, harga wajar, reputasi baik.
    const market = marketAverageRent(state);
    const avgRent = vacant.reduce((a, r) => a + r.rent, 0) / vacant.length;
    const priceFactor = Math.pow(clamp(market / avgRent, 0.35, 1.6), 2.0);
    const city = cityOf(state);
    const p =
      (0.03 + 0.018 * Math.min(vacant.length, 5)) *
      DIFFICULTY[state.meta.difficulty].prospectMult *
      (0.6 + (state.reputation / 100) * 0.8) *
      priceFactor *
      flagMult(state, 'prospectMult') *
      seasonProspectMult(date) *
      city.demandMult *
      marketingMult(state) *
      commonEffects(state).prospectMult *
      (state.world.unlockedNorth ? NORTH_PROSPECT_MULT : 1) *
      state.market.demandIndex *
      competitionMult(state) *
      ruleProspectMult(state.rules);
    if (!ctx.rng.chance(p)) return;

    const mMults = occupationMults(state);
    const occMult: typeof mMults = { ...mMults };
    for (const [k, v] of Object.entries(city.occMult)) {
      const occKey = k as keyof typeof occMult;
      occMult[occKey] = (occMult[occKey] ?? 1) * (v ?? 1);
    }
    const profile = generateProfile(ctx.rng, state, occMult);
    // Calon yang kebiasaannya jelas dilarang keras tidak jadi melamar (kebiasaan tersembunyi tetap lolos).
    const blocked = profile.habits.some((h) => !HABITS[h].hidden && rulesAgainst(state.rules, h).some((r) => r.level === 2));
    if (blocked && ctx.rng.chance(0.6)) return;
    const budget = profile.budget * inflationFactor(state.clock.elapsedDays);
    const candidates = vacant.filter((r) => roomFits(r, profile.gender) && r.rent <= budget * 1.2);
    if (candidates.length === 0) return;

    const room = ctx.rng.pick(candidates);
    const offer = room.rent <= budget ? room.rent : Math.round(budget / 10_000) * 10_000;
    const id = nextId(state, 'pro');
    const source = state.campaigns.length > 0 ? pickSource(state, ctx.rng.next()) : undefined;
    state.prospects.push({ id, profile, roomId: room.id, offer, expires: addDays(date, 4), ...(source ? { source } : {}) });
    pushMessage(state, ctx, {
      from: profile.name,
      kind: 'prospect',
      textKey: variantKey(ctx.rng, offer < room.rent ? 'msg.prospect.nego' : 'msg.prospect.ok'),
      params: {
        name: profile.name, bu: playerTitle(state), sorry: REGION_BY_ID[profile.region].sorry,
        room: room.name, offer, rent: room.rent, occupation: `occupation.${OCCUPATION_BY_ID[profile.occupation].id}`,
      },
      ref: { type: 'prospect', id },
    });
  },
};
