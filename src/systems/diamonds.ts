import { addDays } from '../engine/calendar';
import { allRooms, book, clamp, fail, nextId, OK, playerTitle, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../data/people';
import { addJournal } from './journal';
import { rushAllProjects } from './expansion';
import { generateProfile, prospectBudget, prospectOffer, roomFits } from './tenants';

export const WEEKLY_MISSION_DIAMONDS = 3;
export const MONTHLY_MISSION_DIAMONDS = 8;
export const SEASONAL_MISSION_DIAMONDS = 6;
export const LEVEL_UP_DIAMONDS = 2;
export const CITY_MOMENT_DIAMONDS = 1;
export const MAX_EXTRA_BUILDER_SLOTS = 2;

export type DiamondShopItemId =
  | 'cash_small'
  | 'cash_medium'
  | 'cash_large'
  | 'rush_projects'
  | 'vip_prospects'
  | 'sparkle_kost'
  | 'builder_slot';

export interface DiamondShopItem {
  id: DiamondShopItemId;
  icon: string;
  name: string;
  cost: number;
  tag: string;
  desc: string;
  /** Nominal dasar kas untuk item tukar uang (skala inflasi). */
  baseCash?: number;
}

export const DIAMOND_SHOP: readonly DiamondShopItem[] = [
  {
    id: 'cash_small',
    icon: '💰',
    name: 'Kantong Kas Cepat',
    cost: 5,
    tag: 'Tukar Uang',
    desc: 'Tukar berlian menjadi dana segar langsung masuk kas tunai kost.',
    baseCash: 5_000_000,
  },
  {
    id: 'cash_medium',
    icon: '💼',
    name: 'Modal Ekspansi',
    cost: 15,
    tag: 'Hemat 20%',
    desc: 'Paket dana pengembangan usaha dengan nilai tukar lebih menguntungkan.',
    baseCash: 18_000_000,
  },
  {
    id: 'cash_large',
    icon: '🏦',
    name: 'Brankas Juragan',
    cost: 35,
    tag: 'Hemat 40%',
    desc: 'Suntikan modal besar untuk buka lantai baru, kavling, atau kota cabang.',
    baseCash: 50_000_000,
  },
  {
    id: 'rush_projects',
    icon: '⚡',
    name: 'Percepat Semua Tukang',
    cost: 8,
    tag: 'Instan',
    desc: 'Selesaikan seluruh proyek bangun kamar & lantai yang sedang berjalan saat ini juga.',
  },
  {
    id: 'vip_prospects',
    icon: '🌟',
    name: 'Iklan VIP Instan',
    cost: 10,
    tag: 'Calon Penghuni',
    desc: 'Datangkan hingga 2 calon penghuni berkualitas tinggi (andal bayar & anggaran mantap) ke kamar kosong.',
  },
  {
    id: 'sparkle_kost',
    icon: '✨',
    name: 'Perawatan Total + Pamor',
    cost: 12,
    tag: 'Reputasi',
    desc: 'Seluruh kamar langsung bersih & kondisi 100%, ditambah +5 Reputasi kost.',
  },
  {
    id: 'builder_slot',
    icon: '👷',
    name: '+1 Slot Proyek Tukang',
    cost: 20,
    tag: 'Permanen',
    desc: 'Tambah permanen kapasitas proyek pembangunan bersamaan (maks. +2 slot tambahan).',
  },
];

export const DIAMOND_SHOP_BY_ID = Object.fromEntries(DIAMOND_SHOP.map((x) => [x.id, x])) as Record<DiamondShopItemId, DiamondShopItem>;

/** Saldo berlian pemain saat ini (aman untuk simpanan lama yang belum punya field `diamonds`). */
export const diamondsOf = (state: Pick<GameState, 'diamonds'>): number => Math.max(0, Math.floor(state.diamonds ?? 0));

/** Tambah berlian ke akun pemain. */
export function addDiamonds(state: GameState, amount: number): void {
  if (amount <= 0) return;
  state.diamonds = diamondsOf(state) + Math.floor(amount);
}

/** Hitung hadiah berlian untuk tiap misi utama berdasarkan bobot XP/kasnya (3 sampai 25 💎). */
export function missionDiamonds(def: { cash: number; xp: number }): number {
  if (def.xp >= 140 || def.cash >= 5_000_000) return 25;
  if (def.xp >= 90 || def.cash >= 3_000_000) return 18;
  if (def.xp >= 60 || def.cash >= 2_000_000) return 12;
  if (def.xp >= 40 || def.cash >= 1_000_000) return 8;
  if (def.xp >= 25 || def.cash >= 500_000) return 5;
  return 3;
}

/** Nominal kas aktual untuk item penukaran uang di Toko Berlian (mengikuti inflasi). */
export function diamondCashAmount(state: GameState, item: DiamondShopItem): number {
  if (!item.baseCash) return 0;
  return Math.round((item.baseCash * inflationFactor(state.clock.elapsedDays)) / 100_000) * 100_000;
}

/** Tukar Berlian (💎) di Toko Berlian — deterministik & aman terhadap replay server. */
export function redeemDiamond(state: GameState, ctx: Ctx, itemId: DiamondShopItemId): CommandResult {
  const item = DIAMOND_SHOP_BY_ID[itemId];
  if (!item) return fail('err.bad_item');
  if (diamondsOf(state) < item.cost) return fail('err.no_diamonds');

  if (item.baseCash) {
    const amount = diamondCashAmount(state, item);
    state.diamonds = diamondsOf(state) - item.cost;
    book(state, { kind: 'income', category: 'lainnya', amount, note: `berlian_${item.id}` });
    addJournal(state, { kind: 'keuangan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'rush_projects') {
    if (state.projects.length === 0) return fail('err.no_projects');
    state.diamonds = diamondsOf(state) - item.cost;
    rushAllProjects(state, ctx);
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'vip_prospects') {
    const reserved = new Set(state.prospects.map((p) => p.roomId));
    const vacant = allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id));
    if (vacant.length === 0) return fail('err.no_vacant_room');
    state.diamonds = diamondsOf(state) - item.cost;
    const count = Math.min(2, vacant.length);
    for (let i = 0; i < count; i++) {
      const room = vacant[i]!;
      const profile = generateProfile(ctx.rng, state, { karyawan: 1.8, freelancer: 1.3 });
      // Pastikan cocok dengan tipe kamar (putra/putri) dan punya anggaran serta keandalan bayar prima.
      if (room.type === 'putra') profile.gender = 'L';
      else if (room.type === 'putri') profile.gender = 'P';
      profile.payReliability = clamp(Math.max(profile.payReliability, 0.82), 0.82, 1);
      const minBudget = Math.ceil((room.rent / Math.max(0.8, inflationFactor(state.clock.elapsedDays))) / 10_000) * 10_000;
      if (profile.budget < minBudget) profile.budget = minBudget;
      const budget = prospectBudget(state, profile);
      const offer = prospectOffer(room.rent, Math.max(budget, room.rent));
      const id = nextId(state, 'pro');
      if (!roomFits(room, profile.gender)) continue;
      state.prospects.push({
        id,
        profile,
        roomId: room.id,
        offer,
        expires: addDays(state.clock.date, 14),
        source: 'vip_berlian',
      });
      pushMessage(state, ctx, {
        from: profile.name,
        kind: 'prospect',
        textKey: 'msg.prospect.ok',
        params: {
          name: profile.name,
          bu: playerTitle(state),
          sorry: REGION_BY_ID[profile.region].sorry,
          room: room.name,
          offer,
          rent: room.rent,
          occupation: `occupation.${OCCUPATION_BY_ID[profile.occupation].id}`,
        },
        ref: { type: 'prospect', id },
      });
    }
    addJournal(state, { kind: 'penghuni', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'sparkle_kost') {
    state.diamonds = diamondsOf(state) - item.cost;
    for (const r of allRooms(state)) {
      r.cleanliness = 100;
      r.condition = 100;
    }
    state.reputation = clamp(state.reputation + 5, 0, 100);
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'builder_slot') {
    const cur = state.world.extraBuilderSlots ?? 0;
    if (cur >= MAX_EXTRA_BUILDER_SLOTS) return fail('err.maxed');
    state.diamonds = diamondsOf(state) - item.cost;
    state.world.extraBuilderSlots = cur + 1;
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  return fail('err.bad_item');
}
