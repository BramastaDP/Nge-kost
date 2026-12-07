import { book, clamp, fail, OK, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { BizRival, BuildingKind, GameState, Holding } from '../engine/types';
import { BUILDING_BY_ID, LOT_MAX_LEVEL } from '../data/invest';
import { inflationFactor } from '../data/economy';
import { LOTS, lotCityId } from '../data/world';
import { rivalRateMult } from './cityEconomy';

/** Persaingan usaha kavling: pesaing membuka/menutup usaha di dekat milikmu sehingga kota terasa hidup. */
export const MAX_BIZ_RIVALS = 3;
export const BIZ_PROMO_DAYS = 30;
/** Usaha baru dibiarkan tenang dulu sebelum pesaing mulai berdatangan. */
const GRACE_DAYS = 45;

const RIVAL_NAMES: Record<BuildingKind, string[]> = {
  kontrakan: ['Kontrakan Pak Haji', 'Kontrakan Griya Asri', 'Rumah Sewa Bu Wati', 'Kontrakan Mekar Jaya'],
  laundry: ['Laundry Kilat Wangi', 'Laundry Bersih Kinclong', 'Laundry Koin 24 Jam', 'Laundry Mbak Dewi'],
  minimarket: ['Minimart Sinar Jaya', 'Warung Modern 24 Jam', 'Toko Berkah Mart', 'Mini Mart Sumber Rejeki'],
  kafe: ['Kafe Senja', 'Kopi Tetangga', 'Warkop Kekinian', 'Kedai Kopi Anak Kost'],
  cabang: ['Kost Pesaing Mewah', 'Kost Eksklusif Putri', 'Kost Murah Dekat Kampus', 'Residence Pak Rudi'],
  angkringan: ['Angkringan Kopi Joss', 'Angkringan Lik Min', 'Angkringan Tugu Lesehan', 'Angkringan Mbah Ngatiyem'],
  burjo: ['Burjo Kuningan', 'Warung Burjo Mas Ujang', 'Burjo Mahasiswa 24 Jam', 'Burjo Sederhana'],
  fotokopi: ['Fotokopi Skripsi Kilat', 'Print & Jilid Mahasiswa', 'ATK Pogung Jaya', 'Fotokopi Berkah'],
  rental_motor: ['Rental Motor Malioboro', 'Sewa Motor Jogja Murah', 'Rental Sepeda & Motor Kota', 'Sewa Motor Pak Slamet'],
  homestay: ['Homestay Joglo Asri', 'Guesthouse Prawirotaman', 'Penginapan Kaliurang', 'Villa Mini Sleman'],
};

const levelOf = (h: Pick<Holding, 'level'>): number => Math.max(1, Math.min(LOT_MAX_LEVEL, h.level ?? 1));
const stockOf = (h: Pick<Holding, 'stock'>): number => (h.stock === undefined ? 100 : clamp(h.stock, 0, 100));
const roundK = (n: number): number => Math.round(n / 1000) * 1000;

export const promoActive = (state: GameState, h: Pick<Holding, 'promoUntilDay'>): boolean => (h.promoUntilDay ?? 0) > state.clock.elapsedDays;

/** Kekuatan usahamu: tingkat bangunan, stok terjaga, reputasi kost, dan promo yang sedang berjalan. */
export function playerStrength(state: GameState, h: Holding): number {
  const st = stockOf(h);
  const stockBonus = st >= 60 ? 8 : st <= 0 ? -12 : st < 30 ? -5 : 0;
  return Math.max(10, 36 + 12 * (levelOf(h) - 1) + stockBonus + state.reputation / 10 + (promoActive(state, h) ? 15 : 0));
}

export const rivalPower = (state: GameState, r: BizRival): number => r.strength * ((r.promoUntilDay ?? 0) > state.clock.elapsedDays ? 1.25 : 1);

export interface Competition {
  rivals: BizRival[];
  playerPower: number;
  rivalTotal: number;
  /** Pangsa pasarmu (0-1); 1 = tanpa pesaing. */
  share: number;
  /** Pengali pendapatan akibat persaingan (0,6-1). */
  mult: number;
}

export function bizCompetition(state: GameState, h: Holding): Competition {
  const rivals = h.rivals ?? [];
  const playerPower = playerStrength(state, h);
  const rivalTotal = rivals.reduce((a, r) => a + rivalPower(state, r), 0);
  const share = rivals.length === 0 ? 1 : playerPower / (playerPower + rivalTotal);
  return { rivals, playerPower, rivalTotal, share, mult: clamp(0.6 + 0.4 * share, 0.6, 1) };
}

/** Biaya promo sebulan: sekitar 40% pendapatan dasar bulanan usaha itu. */
export function bizPromoCost(state: GameState, h: Holding): number {
  if (!h.building) return 0;
  const def = BUILDING_BY_ID[h.building];
  const base = h.building === 'cabang' ? 3_000_000 : def.income;
  return Math.max(150_000, roundK(base * inflationFactor(state.clock.elapsedDays) * 0.4 * (1 + 0.45 * (levelOf(h) - 1))));
}

export function runBizPromo(state: GameState, lotId: string): CommandResult {
  const h = state.holdings.find((x) => x.lotId === lotId);
  if (!h || !h.building) return fail('err.bad_building');
  if (promoActive(state, h)) return fail('err.promo_active');
  const cost = bizPromoCost(state, h);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'biaya_investasi', amount: cost, note: `promo_${h.building}` });
  h.promoUntilDay = state.clock.elapsedDays + BIZ_PROMO_DAYS;
  return OK;
}

const lotName = (lotId: string): string => LOTS.find((l) => l.id === lotId)?.name ?? lotId;

/**
 * Peristiwa persaingan bulanan (deterministik lewat ctx.rng): pesaing baru buka (lebih sering saat usahamu untung dan
 * ekonomi boom), pesaing gencar promo, dan pesaing tutup (lebih sering saat resesi atau bila usahamu unggul).
 */
export function tickCompetition(state: GameState, ctx: Ctx): void {
  const day = state.clock.elapsedDays;
  for (const h of state.holdings) {
    if (!h.building || h.builtDay === null || day - h.builtDay < GRACE_DAYS) continue;
    const kind = h.building;
    const def = BUILDING_BY_ID[kind];
    const rivals = (h.rivals ??= []);
    const biz = `building.${kind}`;
    const where = lotName(h.lotId);

    // Pesaing yang ada: tutup atau gencar promo.
    for (const r of [...rivals]) {
      const comp = bizCompetition(state, h);
      const pClose = 0.05 + (state.market.regime === 'resesi' ? 0.08 : 0) + (comp.share > 0.6 ? 0.06 : 0);
      if (ctx.rng.chance(pClose)) {
        rivals.splice(rivals.indexOf(r), 1);
        pushMessage(state, ctx, { from: 'Kabar Usaha', kind: 'info', textKey: 'msg.biz_rival_close', params: { rival: r.name, biz, where } });
      } else if ((r.promoUntilDay ?? 0) <= day && ctx.rng.chance(0.1)) {
        r.promoUntilDay = day + BIZ_PROMO_DAYS;
        pushMessage(state, ctx, { from: 'Kabar Usaha', kind: 'info', textKey: 'msg.biz_rival_promo', params: { rival: r.name, biz, where } });
      }
    }

    // Pesaing baru: usaha yang untung menarik peniru.
    const profitable = h.lastIncome > (kind === 'cabang' ? 1_500_000 : def.income * 0.5) * inflationFactor(day) * 0.6;
    const pOpen = (0.09 + (profitable ? 0.07 : 0) + (state.market.regime === 'boom' ? 0.05 : 0) - (state.market.regime === 'resesi' ? 0.04 : 0)) * rivalRateMult(lotCityId(h.lotId), kind);
    if (rivals.length < MAX_BIZ_RIVALS && ctx.rng.chance(pOpen)) {
      const names = RIVAL_NAMES[kind].filter((n) => !rivals.some((r) => r.name === n));
      const name = names[ctx.rng.int(0, Math.max(0, names.length - 1))] ?? RIVAL_NAMES[kind][0]!;
      rivals.push({ id: `bz_${day}_${rivals.length}`, name, strength: ctx.rng.int(24, 58), sinceDay: day });
      pushMessage(state, ctx, { from: 'Kabar Usaha', kind: 'info', textKey: 'msg.biz_rival_open', params: { rival: name, biz, where } });
    }
  }
}
