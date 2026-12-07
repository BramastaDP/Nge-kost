import { addDays, compareDate } from '../engine/calendar';
import type { GameState, Room } from '../engine/types';
import { allRooms, clamp, nextId, playerTitle, pushMessage, variantKey } from '../engine/helpers';
import { flagMult } from '../engine/events/flags';
import { seasonProspectMult } from '../data/calendar';
import { SUPPLY_KINDS } from '../data/supplies';
import { cityOf } from '../data/cities';
import { neighborhoodMults } from '../data/neighborhood';
import { DIFFICULTY } from '../data/economy';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../data/people';
import { HABITS } from '../data/personality';
import { ruleProspectMult, rulesAgainst } from '../data/rules';
import { competitionMult } from './economy';
import { landmarkMultipliers, NORTH_PROSPECT_MULT } from './expansion';
import { commonEffects } from './facilities';
import { marketingMult, occupationMults, pickSource } from './marketing';
import { fullScreenOf, generateProfile, prospectBudget, prospectOffer, roomFits } from './tenants';
import { marketRentFor } from './wellbeing';
import type { System } from './types';

/**
 * Standar kelayakan kamar untuk disewakan (rata-rata kebersihan dan kondisi, 0-100). Naik pelan seiring waktu karena
 * ekspektasi calon penghuni ikut naik: kamar yang dibiarkan kotor atau rusak tak laku lagi.
 */
export const roomStandard = (state: GameState): number => clamp(25 + (state.clock.elapsedDays / 365) * 6, 25, 50);

export const roomMeetsStandard = (state: GameState, r: Room): boolean => (r.cleanliness + r.condition) / 2 >= roomStandard(state);

/** Kamar kosong yang tak dilirik calon penghuni karena kurang layak. */
export const substandardVacant = (state: GameState): Room[] =>
  allRooms(state).filter((r) => !r.tenantId && !r.renovation && !roomMeetsStandard(state, r));

/** Pengali kedatangan calon dari reputasi: 50 = ×1,0; di bawah itu turun tajam, di atas naik. */
export const reputationDemand = (state: GameState): number => clamp(0.25 + 1.5 * (state.reputation / 100), 0.3, 1.6);

/** Kamar kosong yang bisa ditawarkan ke calon baru (layak, tak direnovasi, belum dipesan calon lain). */
function vacantForProspects(state: GameState): Room[] {
  const reserved = new Set(state.prospects.map((p) => p.roomId));
  return allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id) && roomMeetsStandard(state, r));
}

export const MAX_PROSPECTS = 4;

/** Peluang seorang calon datang pada satu hari: banyak kamar kosong, harga sepadan fasilitas, reputasi baik. */
function arrivalChance(state: GameState, vacant: Room[]): number {
  const avgRatio = vacant.reduce((a, r) => {
    const fair = Math.max(100_000, marketRentFor(state, r.sizeM2, r.bathroom === 'dalam', r.facilities, !!r.painted));
    return a + r.rent / fair;
  }, 0) / vacant.length;
  const priceFactor = Math.pow(clamp(1 / avgRatio, 0.4, 1.65), 1.85);
  const city = cityOf(state);
  const noSupply = SUPPLY_KINDS.some((k) => state.supplies[k] <= 0) ? 0.65 : 1; // kost tanpa listrik/air/gas tak menarik
  return (
    noSupply *
    (0.052 + 0.023 * Math.min(vacant.length, 5)) *
    DIFFICULTY[state.meta.difficulty].prospectMult *
    reputationDemand(state) *
    priceFactor *
    flagMult(state, 'prospectMult') *
    seasonProspectMult(state.clock.date) *
    city.demandMult *
    marketingMult(state) *
    commonEffects(state).prospectMult *
    (state.world.unlockedNorth ? NORTH_PROSPECT_MULT : 1) *
    landmarkMultipliers(state).prospectMult *
    state.market.demandIndex *
    competitionMult(state) *
    ruleProspectMult(state.rules)
  );
}

/**
 * Pemain baru tak boleh menunggu lama untuk calon pertamanya: sebelum menerima penghuni pertama dan selama 8 hari
 * pertama, peluang datang minimal 70% per hari (hari ke-3 dan seterusnya dijamin datang bila antrean kosong).
 */
export function onboardingChance(state: GameState): number {
  const day = state.clock.elapsedDays;
  if (day > 8 || (state.stats.moveIns ?? 0) >= 1 || state.prospects.length > 0) return 0;
  return day >= 3 ? 1 : 0.7;
}

/** Perkiraan calon yang datang per hari (0 bila pendaftaran ditutup, antrean penuh, atau tak ada kamar layak). */
export function expectedProspectsPerDay(state: GameState): number {
  if (state.registrationClosed || state.prospects.length >= MAX_PROSPECTS) return 0;
  const vacant = vacantForProspects(state);
  return vacant.length === 0 ? 0 : clamp(Math.max(arrivalChance(state, vacant), onboardingChance(state)), 0, 1);
}

/** Kamar kosong yang cocok untuk seorang calon (jenis kamar dan anggaran), selain yang dipesan calon lain. */
export function roomsForProspect(state: GameState, p: { id: string; roomId: string; profile: { gender: 'L' | 'P'; budget: number } }): Room[] {
  const budget = prospectBudget(state, p.profile);
  const reserved = new Set(state.prospects.filter((o) => o.id !== p.id).map((o) => o.roomId));
  return allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id) && roomFits(r, p.profile.gender) && r.rent <= budget * 1.25);
}

export const prospectsSystem: System = {
  id: 'prospects',

  onDay(state, ctx) {
    const date = state.clock.date;
    // Calon hilang bila sudah kedaluwarsa atau kamarnya sudah terisi/direnovasi (mis. penghuni dipindahkan ke sana).
    const free = new Set(allRooms(state).filter((r) => !r.tenantId && !r.renovation).map((r) => r.id));
    state.prospects = state.prospects.filter((p) => compareDate(date, p.expires) <= 0 && free.has(p.roomId));
    if (state.registrationClosed) return; // pendaftaran ditutup pemilik
    if (state.prospects.length >= MAX_PROSPECTS) return;

    const vacant = vacantForProspects(state);
    if (vacant.length === 0) return;
    const p = Math.max(arrivalChance(state, vacant), onboardingChance(state));
    const city = cityOf(state);
    if (!ctx.rng.chance(p)) return;

    const maxVacantRent = Math.max(...vacant.map((r) => r.rent));
    const targetRoom = maxVacantRent >= 1_800_000 ? ctx.rng.pick(vacant) : null;
    const targetRent = targetRoom?.rent ?? 0;
    const mMults = occupationMults(state);
    const occMult: typeof mMults = { ...mMults };
    for (const [k, v] of Object.entries(city.occMult)) {
      const occKey = k as keyof typeof occMult;
      occMult[occKey] = (occMult[occKey] ?? 1) * (v ?? 1);
    }
    for (const [k, v] of Object.entries(neighborhoodMults())) {
      const occKey = k as keyof typeof occMult;
      occMult[occKey] = (occMult[occKey] ?? 1) * (v ?? 1);
    }
    // Kamar kelas menengah–mewah (Rp 1,8–4 jt) menarik segmen penghuni mapan (karyawan senior, freelancer, perawat).
    if (targetRent >= 2_800_000) {
      occMult.karyawan = (occMult.karyawan ?? 1) * 3.8;
      occMult.freelancer = (occMult.freelancer ?? 1) * 3.2;
      occMult.perawat = (occMult.perawat ?? 1) * 2.0;
    } else if (targetRent >= 1_800_000) {
      occMult.karyawan = (occMult.karyawan ?? 1) * 2.4;
      occMult.freelancer = (occMult.freelancer ?? 1) * 2.2;
      occMult.perawat = (occMult.perawat ?? 1) * 1.6;
    }

    const maxTries = targetRent >= 1_800_000 ? 3 : 1;
    let profile: ReturnType<typeof generateProfile> | null = null;
    let budget = 0;
    let candidates: Room[] = [];
    for (let tries = 0; tries < maxTries; tries++) {
      const cand = generateProfile(ctx.rng, state, occMult, targetRent);
      const blocked = cand.habits.some((h) => !HABITS[h].hidden && rulesAgainst(state.rules, h).some((r) => r.level === 2));
      if (blocked && ctx.rng.chance(0.5)) continue;
      const b = prospectBudget(state, cand);
      const fit = vacant.filter((r) => roomFits(r, cand.gender) && r.rent <= b * 1.25);
      if (fit.length > 0) {
        profile = cand;
        budget = b;
        candidates = fit;
        break;
      }
    }
    if (!profile || candidates.length === 0) return;

    const room = targetRoom && candidates.includes(targetRoom) ? targetRoom : ctx.rng.pick(candidates);
    const offer = prospectOffer(room.rent, budget);
    const id = nextId(state, 'pro');
    const source = state.campaigns.length > 0 ? pickSource(state, ctx.rng.next()) : undefined;
    const autoScreened = state.world?.autoScreen ? { screened: fullScreenOf(profile) } : {};
    state.prospects.push({ id, profile, roomId: room.id, offer, expires: addDays(date, 12), ...(source ? { source } : {}), ...autoScreened });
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

export type HassleLevel = 'ringan' | 'sedang' | 'repot';

/** Perkiraan kerepotan menghadapi calon: dari kepatuhan, kesabaran, dan jumlah sifat/kebiasaan yang kerap bikin masalah. */
export function hassleLevel(p: { compliance: number; patience: number; traits: readonly string[]; habits: readonly string[]; sociability: number }): HassleLevel {
  const score = (100 - p.compliance) * 0.4 + (100 - p.patience) * 0.3 + p.habits.length * 4 + p.traits.length * 3 + Math.max(0, p.sociability - 70) * 0.2;
  return score >= 48 ? 'repot' : score >= 30 ? 'sedang' : 'ringan';
}
