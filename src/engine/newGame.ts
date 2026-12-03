import { addMonths, type GameDate } from './calendar';
import { emptyEvents } from './events/types';
import { clamp, linkNeighbors, pushMessage } from './helpers';
import { createRngState, Rng } from './rng';
import type { CityId, Difficulty, GameMode, GameState, LegacyPerkId, PlayerGender, Room, RoomType } from './types';
import { CITY_BY_ID, DEFAULT_CITY } from '../data/cities';
import { DIFFICULTY, ECONOMY } from '../data/economy';
import { DEFAULT_RULES } from '../data/rules';
import { initialRivals } from '../data/rivals';
import { DEFAULT_DECOR } from '../data/decor';
import { containsProfanity } from '../online/profanity';
import { addJournal } from '../systems/journal';
import { createMonthlyMission, createWeeklyMission } from '../systems/progress';
import { refreshCandidates } from '../systems/staff';
import { generateProfile, moveInTenant, roomFits } from '../systems/tenants';
import { makeCtx } from './game';

export const SAVE_VERSION = 15;
export { linkNeighbors };

export interface NewGameOptions {
  seed?: string;
  playerName: string;
  playerGender: PlayerGender;
  kostName: string;
  kostType: RoomType;
  difficulty?: Difficulty;
  mode?: GameMode;
  cityId?: CityId;
  startDate?: GameDate;
  generation?: number;
  legacyPerks?: LegacyPerkId[];
}

function buildRooms(type: RoomType, rentMult = 1): Room[] {
  // Permainan baru dimulai dari Lantai 1 dengan 2 kamar terbuka (Kamar 1 KM dalam terisi awal + Kamar 2 KM luar siap huni); sisa slot & lantai 2-4 terkunci dan harus dibeli.
  const sizes = [12, 9];
  const rooms: Room[] = sizes.map((size, i) => {
    const inside = size === 12;
    const baseRent = inside ? 850_000 : 600_000;
    return {
      id: `room_${i + 1}`,
      name: `Kamar ${i + 1}`,
      floor: 1,
      sizeM2: size,
      type,
      rent: Math.round((baseRent * rentMult) / 10_000) * 10_000,
      cleanliness: 80,
      condition: 60,
      bathroom: inside ? 'dalam' : 'luar',
      facilities: inside ? ['kasur', 'lemari', 'ac', 'meja'] : ['kasur', 'lemari', 'kipas'],
      tenantId: null,
      neighbors: [],
      kwhMonth: 0,
      kwhLast: 0,
      waterMonth: 0,
      waterLast: 0,
      renovation: null,
    };
  });
  linkNeighbors(rooms);
  return rooms;
}

export function createNewGame(opts: NewGameOptions): GameState {
  const kostName = containsProfanity(opts.kostName) ? 'Kost Santun' : opts.kostName;
  const startDate = opts.startDate ?? { y: 2026, m: 1, d: 5 };
  const seed = opts.seed ?? `KOST-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const cityId = opts.cityId ?? DEFAULT_CITY;
  const city = CITY_BY_ID[cityId] ?? CITY_BY_ID[DEFAULT_CITY];
  const difficulty = opts.difficulty ?? 'normal';
  const diff = DIFFICULTY[difficulty];
  const mode = opts.mode ?? 'cerita';
  const startCash = city.startCash ?? diff.startCash;
  const state: GameState = {
    version: SAVE_VERSION,
    meta: { seed, difficulty, mode, cityId, startDate },
    rng: createRngState(seed),
    clock: { date: { ...startDate }, elapsedDays: 0 },
    // Pagar terakhir: nama tidak pantas (mis. lewat replay atau skrip) diganti nama bawaan.
    player: { name: containsProfanity(opts.playerName) ? 'Juragan Santun' : opts.playerName, gender: opts.playerGender },
    finance: { cash: startCash, ledger: [], reports: [], accum: { occupiedRoomDays: 0, roomDays: 0 } },
    properties: [
      {
        id: 'prop_1',
        name: kostName,
        city: city.name,
        district: city.district,
        ageYears: 18,
        rooms: buildRooms(opts.kostType, city.rentMult),
        common: [],
      },
    ],
    tenants: {},
    invoices: [],
    prospects: [],
    inbox: [],
    reputation: 50,
    rules: { ...DEFAULT_RULES },
    campaigns: [],
    reviews: [],
    relations: {},
    community: { lastHeld: {} },
    staff: [],
    staffCandidates: [],
    market: { rentIndex: 1, demandIndex: 1, regime: 'normal', regimeUntilDay: 150, history: [] },
    rivals: initialRivals(ECONOMY.marketRent * city.rentMult).map((r) => ({
      ...r,
      quality: clamp(r.quality + city.rivalQualityShift, 30, 95),
    })),
    loans: [],
    credit: 50,
    holdings: [],
    branches: [],
    digest: [],
    career: { tier: 0, reached: {} },
    progress: { xp: 0 },
    stats: {},
    missions: { claimed: [], monthly: null, weekly: null },
    projects: [],
    supplies: { token: 100, galon: 100, gas: 100, warned: { token: false, galon: false, gas: false } },
    world: { unlockedNorth: false },
    warung: { level: 0, lastProfit: 0 },
    decor: { ...DEFAULT_DECOR, owned: [] },
    journal: { entries: [] },
    achievements: { unlocked: {} },
    stories: { completed: {} },
    legacy: {
      generation: opts.generation ?? 1,
      perks: [...(opts.legacyPerks ?? [])],
      retired: false,
      record: null,
    },
    events: emptyEvents(),
    counters: { nextId: 1 },
  };

  const ctx = makeCtx(state);
  const rng: Rng = ctx.rng;
  const rooms = state.properties[0]?.rooms ?? [];
  const startTenants = Math.min(rooms.length, difficulty === 'normal' ? (city.startTenants ?? diff.startTenants) : diff.startTenants);
  for (let i = 0; i < startTenants; i++) {
    const room = rooms.find((r) => !r.tenantId);
    if (!room) break;
    let profile = generateProfile(rng, state, city.occMult);
    for (let tries = 0; tries < 30 && !roomFits(room, profile.gender); tries++) profile = generateProfile(rng, state, city.occMult);
    if (!roomFits(room, profile.gender)) continue;
    const lived = rng.int(1, 14);
    const t = moveInTenant(state, rng, profile, room, room.rent, { moveIn: addMonths(startDate, -lived), free: true });
    t.plannedStayMonths = Math.max(t.plannedStayMonths, lived + rng.int(3, 24));
  }

  refreshCandidates(state, ctx);
  pushMessage(state, ctx, {
    from: 'Bu Sri (tetangga)', kind: 'info', textKey: 'msg.welcome',
    params: { bu: opts.playerGender === 'ibu' ? 'Bu' : 'Pak', kost: kostName, deposit: ECONOMY.depositMonths },
  });

  for (const perk of state.legacy.perks) {
    if (perk === 'nama_harum') state.reputation = clamp(state.reputation + 10, 0, 100);
    else if (perk === 'modal_warisan') state.finance.cash += 5_000_000;
    else if (perk === 'kredit_keluarga') state.credit = clamp(state.credit + 15, 0, 100);
    else if (perk === 'langganan_tukang') {
      for (const r of rooms) r.condition = clamp(r.condition + 15, 0, 100);
    }
  }

  addJournal(state, {
    kind: 'bangunan',
    textKey: 'journal.opened',
    params: { kost: kostName, gen: state.legacy.generation },
  });

  state.missions.monthly = createMonthlyMission(state);
  state.missions.weekly = createWeeklyMission(state);

  return state;
}
