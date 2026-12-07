import { addDays } from '../engine/calendar';
import { allRooms, clamp, fail, livingTenants, nextId, OK, playerTitle, pushMessage, type CommandResult, type Ctx } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { inflationFactor } from '../data/economy';
import { OCCUPATION_BY_ID, REGION_BY_ID } from '../data/people';
import { containsProfanity } from '../online/profanity';
import { hasDecor, hasFacade, hasRoomTheme, hasSign } from './decor';
import { addJournal } from './journal';
import { rushAllProjects } from './expansion';
import { fullScreenOf, generateProfile, prospectBudget, prospectOffer, roomFits } from './tenants';

export const WEEKLY_MISSION_DIAMONDS = 0.1;
export const MONTHLY_MISSION_DIAMONDS = 0.3;
export const SEASONAL_MISSION_DIAMONDS = 0.3;
export const LEVEL_UP_DIAMONDS = 0.2;
export const CITY_MOMENT_DIAMONDS = 0.1;
export const MAX_EXTRA_BUILDER_SLOTS = 2;

export interface SaweriaPackage {
  id: string;
  amount: number;
  diamonds: number;
  label: string;
  bonus?: string;
}

/** Paket apresiasi dukungan kreator via Saweria (100% single-source-of-truth klien & server webhook). */
export const SAWERIA_PACKAGES: readonly SaweriaPackage[] = [
  { id: 'santai', amount: 10_000, diamonds: 25, label: 'Paket Santai' },
  { id: 'populer', amount: 25_000, diamonds: 70, label: 'Paket Populer', bonus: 'Bonus +12%' },
  { id: 'sultan', amount: 50_000, diamonds: 150, label: 'Paket Sultan', bonus: 'Bonus +20%' },
  { id: 'juragan', amount: 100_000, diamonds: 330, label: 'Paket Juragan', bonus: 'Bonus +32%' },
];

/** Hitung jumlah 💎 apresiasi dari nominal Saweria (`amount_raw` dalam Rupiah). */
export function diamondsForSaweriaAmount(amountRaw: number): number {
  const amt = Math.max(0, Math.floor(Number(amountRaw) || 0));
  if (amt <= 0) return 0;
  let rem = amt;
  let total = 0;
  for (const pkg of [...SAWERIA_PACKAGES].sort((a, b) => b.amount - a.amount)) {
    if (rem >= pkg.amount) {
      const n = Math.floor(rem / pkg.amount);
      total += n * pkg.diamonds;
      rem -= n * pkg.amount;
    }
  }
  if (rem >= 5_000) {
    total += 10;
    rem -= 5_000;
  }
  if (rem > 0) {
    total += Math.floor(rem / 500);
  }
  return Math.max(1, total);
}

export type DiamondShopItemId =
  | 'facade_marmer'
  | 'facade_cyber'
  | 'facade_sultan'
  | 'sign_neon_sultan'
  | 'sign_marmer_emas'
  | 'theme_japandi'
  | 'theme_suite_hotel'
  | 'theme_gaming_rgb'
  | 'theme_villa_bali'
  | 'theme_loft_industrial'
  | 'decor_air_mancur'
  | 'decor_patung'
  | 'decor_kucing_oren'
  | 'decor_kolam_koi'
  | 'decor_vespa_klasik'
  | 'decor_mobil_sport'
  | 'decor_rooftop_taman'
  | 'decor_helipad_sultan'
  | 'decor_lampu_gantung'
  | 'sultan_badge'
  | 'golden_frame'
  | 'auto_screen'
  | 'smart_assist'
  | 'decor_presets'
  | 'builder_slot'
  | 'rush_projects'
  | 'vip_prospects'
  | 'sparkle_kost'
  | 'anti_sial_30d'
  | 'golden_lease'
  | 'rename_voucher';

export type DiamondCategory = 'eksklusif' | 'qol' | 'utilitas';

export interface RedeemDiamondOptions {
  tenantId?: string;
  kostName?: string;
  playerName?: string;
}

export interface DiamondShopItem {
  id: DiamondShopItemId;
  category: DiamondCategory;
  icon: string;
  name: string;
  cost: number;
  tag: string;
  desc: string;
  oneTime?: boolean;
}

/**
 * Katalog Toko Berlian 100% Eksklusif — seluruh item di sini TIDAK bisa dibeli dengan uang Rupiah biasa.
 * Tidak ada penukaran berlian ke kas tunai agar Peringkat Paling Kaya tetap adil (anti Pay-to-Win).
 */
export const DIAMOND_SHOP: readonly DiamondShopItem[] = [
  // ---- Kosmetik & Dekorasi Eksklusif ----
  {
    id: 'facade_marmer',
    category: 'eksklusif',
    icon: '🏛️',
    name: 'Cat Fasad Marmer Mewah',
    cost: 15,
    tag: 'Fasad Eksklusif',
    desc: 'Warna dinding marmer putih berbingkai emas — eksklusif Berlian, langsung terpasang & gratis gonta-ganti.',
    oneTime: true,
  },
  {
    id: 'facade_cyber',
    category: 'eksklusif',
    icon: '🌃',
    name: 'Cat Fasad Cyber Midnight',
    cost: 20,
    tag: 'Fasad Eksklusif',
    desc: 'Tampilan dinding biru malam modern beraksen neon cyan — mencolok di peta kota & kunjungan teman.',
    oneTime: true,
  },
  {
    id: 'facade_sultan',
    category: 'eksklusif',
    icon: '✨',
    name: 'Cat Fasad Emas Sultan',
    cost: 25,
    tag: 'Fasad Sultan',
    desc: 'Fasad bergaris elegan bernuansa emas kerajaan — simbol kost termewah di Jakarta.',
    oneTime: true,
  },
  {
    id: 'sign_neon_sultan',
    category: 'eksklusif',
    icon: '⚡',
    name: 'Papan Nama Neon Sultan',
    cost: 18,
    tag: 'Papan Eksklusif',
    desc: 'Papan nama hitam menyala dengan pendar neon emas & biru elektrik.',
    oneTime: true,
  },
  {
    id: 'sign_marmer_emas',
    category: 'eksklusif',
    icon: '👑',
    name: 'Papan Nama Marmer Emas',
    cost: 22,
    tag: 'Papan Sultan',
    desc: 'Papan nama marmer klasik berbingkai emas megah yang langsung mengangkat pamor kost.',
    oneTime: true,
  },
  {
    id: 'theme_japandi',
    category: 'eksklusif',
    icon: '🎋',
    name: 'Tema Kamar Japandi Estetik',
    cost: 15,
    tag: 'Tema Kamar',
    desc: 'Desain kamar kayu hangat minimalis — gratis dipasang di semua kamar & disukai banyak tipe penghuni.',
    oneTime: true,
  },
  {
    id: 'theme_suite_hotel',
    category: 'eksklusif',
    icon: '🛎️',
    name: 'Tema Kamar Suite Hotel VIP',
    cost: 25,
    tag: 'Tema VIP',
    desc: 'Wallpaper & sprei kelas hotel bintang lima — gratis dipasang di semua kamar kost.',
    oneTime: true,
  },
  {
    id: 'theme_gaming_rgb',
    category: 'eksklusif',
    icon: '🎮',
    name: 'Tema Kamar Gaming RGB',
    cost: 22,
    tag: 'Tema Spesial',
    desc: 'Nuansa neon ungu gelap favorit freelancer & penghuni nokturnal — gratis dipasang di semua kamar.',
    oneTime: true,
  },
  {
    id: 'theme_villa_bali',
    category: 'eksklusif',
    icon: '🌴',
    name: 'Tema Kamar Villa Bali Tropis',
    cost: 25,
    tag: 'Tema Spesial',
    desc: 'Suasana resor tropis kayu & hijau alami — disukai banyak profil penghuni kelas atas.',
    oneTime: true,
  },
  {
    id: 'theme_loft_industrial',
    category: 'eksklusif',
    icon: '🧱',
    name: 'Tema Kamar Loft Industrial',
    cost: 22,
    tag: 'Tema Spesial',
    desc: 'Gaya loft urban modern semen ekspos & aksen tembaga hangat — gratis pasang di semua kamar.',
    oneTime: true,
  },
  {
    id: 'decor_air_mancur',
    category: 'eksklusif',
    icon: '⛲',
    name: 'Air Mancur Halaman Sultan',
    cost: 30,
    tag: 'Dekor Eksklusif',
    desc: 'Air mancur mewah di depan kost (+4,5 daya tarik, +1,4 kepuasan, +7% calon penghuni).',
    oneTime: true,
  },
  {
    id: 'decor_patung',
    category: 'eksklusif',
    icon: '🗽',
    name: 'Patung Maskot Juragan Emas',
    cost: 40,
    tag: 'Dekor Legenda',
    desc: 'Monumen emas ikonik di pekarangan kost (+5,5 daya tarik, +1,5 kepuasan, +10% calon penghuni).',
    oneTime: true,
  },
  {
    id: 'decor_kucing_oren',
    category: 'eksklusif',
    icon: '🐈',
    name: 'Kucing Oren Juragan',
    cost: 35,
    tag: 'Maskot Hidup',
    desc: 'Kucing oren gemoy beranimasi yang santai di halaman kost — ikut tampil saat teman berkunjung!',
    oneTime: true,
  },
  {
    id: 'decor_kolam_koi',
    category: 'eksklusif',
    icon: '🐟',
    name: 'Kolam Ikan Koi Hidup',
    cost: 40,
    tag: 'Maskot Hidup',
    desc: 'Kolam batu alam dengan ikan koi berenang di halaman kost (+4,5 daya tarik, +1,6 kepuasan).',
    oneTime: true,
  },
  {
    id: 'decor_vespa_klasik',
    category: 'eksklusif',
    icon: '🛵',
    name: 'Vespa Klasik Juragan',
    cost: 30,
    tag: 'Kendaraan',
    desc: 'Skuter retro warna mint-krem terparkir manis di depan gerbang kost (+3,5 daya tarik, +5% calon).',
    oneTime: true,
  },
  {
    id: 'decor_mobil_sport',
    category: 'eksklusif',
    icon: '🏎️',
    name: 'Mobil Sport Juragan',
    cost: 45,
    tag: 'Kendaraan Sultan',
    desc: 'Mobil sport merah-emas gagah terparkir di depan kost — mencolok di Peta & kunjungan teman!',
    oneTime: true,
  },
  {
    id: 'decor_rooftop_taman',
    category: 'eksklusif',
    icon: '🌿',
    name: 'Taman Gantung Rooftop',
    cost: 40,
    tag: 'Atap Eksklusif',
    desc: 'Pergola hijau & tanaman tropis di puncak gedung kost (+5 daya tarik, +1,8 kepuasan).',
    oneTime: true,
  },
  {
    id: 'decor_helipad_sultan',
    category: 'eksklusif',
    icon: '🚁',
    name: 'Helipad Mini Sultan',
    cost: 60,
    tag: 'Atap Legenda',
    desc: 'Landasan helikopter mini berikon H di puncak gedung kost — simbol juragan paling ikonik!',
    oneTime: true,
  },
  {
    id: 'decor_lampu_gantung',
    category: 'eksklusif',
    icon: '✨',
    name: 'Lampu Gantung String Lights',
    cost: 28,
    tag: 'Suasana Malam',
    desc: 'Deretan lampu hangat bergelantungan di kost yang menyala syahdu saat malam (+3,5 daya tarik, lebih aman).',
    oneTime: true,
  },
  {
    id: 'sultan_badge',
    category: 'eksklusif',
    icon: '👑',
    name: 'Lencana Juragan Sultan',
    cost: 35,
    tag: 'Lencana Profil',
    desc: 'Tampilkan lencana eksklusif "👑 Sultan" di samping nama kostmu pada HUD & profil.',
    oneTime: true,
  },
  {
    id: 'golden_frame',
    category: 'eksklusif',
    icon: '🌟',
    name: 'Bingkai & Nama Berkilau Emas',
    cost: 30,
    tag: 'Status Sosial',
    desc: 'Bingkai emas berkilau untuk nama kost & profilmu di HUD, Papan Peringkat, serta kartu kunjungan teman.',
    oneTime: true,
  },
  // ---- Fitur Kenyamanan Permanen (QoL) ----
  {
    id: 'auto_screen',
    category: 'qol',
    icon: '🕶️',
    name: 'Kacamata Detektif (Auto-Screening)',
    cost: 25,
    tag: 'QoL Permanen',
    desc: 'Seluruh sifat, kebiasaan tersembunyi, & keandalan calon penghuni langsung terbongkar otomatis tanpa risiko tersinggung.',
    oneTime: true,
  },
  {
    id: 'smart_assist',
    category: 'qol',
    icon: '🤖',
    name: 'Asisten Pintar: Auto-Supply & Rawat',
    cost: 30,
    tag: 'QoL Permanen',
    desc: 'Otomatis isi stok (<35%) & rawat kamar (<65%) lebih cepat + diskon biaya isi ulang otomatis 15% (tetap bayar kas normal).',
    oneTime: true,
  },
  {
    id: 'decor_presets',
    category: 'qol',
    icon: '🎨',
    name: 'Slot Preset Tema Kost (3 Slot)',
    cost: 15,
    tag: 'QoL Permanen',
    desc: 'Simpan hingga 3 kombinasi Fasad + Papan Nama + Tema Kamar favorit, lalu ganti tampilan seluruh kost dalam 1 klik!',
    oneTime: true,
  },
  {
    id: 'builder_slot',
    category: 'qol',
    icon: '👷',
    name: '+1 Slot Proyek Tukang',
    cost: 20,
    tag: 'Permanen',
    desc: 'Tambah permanen kapasitas proyek pembangunan bersamaan (maks. +2 slot tambahan).',
  },
  // ---- Item Konsumabel Premium ----
  {
    id: 'rush_projects',
    category: 'utilitas',
    icon: '⚡',
    name: 'Percepat Semua Tukang',
    cost: 8,
    tag: 'Instan',
    desc: 'Selesaikan seluruh proyek bangun kamar & lantai yang sedang berjalan saat ini juga.',
  },
  {
    id: 'vip_prospects',
    category: 'utilitas',
    icon: '🌟',
    name: 'Iklan VIP Instan',
    cost: 10,
    tag: 'Calon Penghuni',
    desc: 'Datangkan hingga 2 calon penghuni berkualitas tinggi (andal bayar & anggaran mantap) ke kamar kosong.',
  },
  {
    id: 'sparkle_kost',
    category: 'utilitas',
    icon: '✨',
    name: 'Perawatan Total + Pamor',
    cost: 12,
    tag: 'Reputasi',
    desc: 'Seluruh kamar langsung bersih & kondisi 100%, ditambah +5 Reputasi kost.',
  },
  {
    id: 'anti_sial_30d',
    category: 'utilitas',
    icon: '🛡️',
    name: 'Asuransi Anti-Sial 30 Hari',
    cost: 10,
    tag: 'Perlindungan',
    desc: 'Lindungi kost selama 30 hari in-game dari kejadian kerusakan mendadak & gangguan keamanan (bisa ditumpuk maks. 90 hari).',
  },
  {
    id: 'golden_lease',
    category: 'utilitas',
    icon: '📜',
    name: 'Surat Kontrak Emas',
    cost: 12,
    tag: 'Penghuni Setia',
    desc: 'Ikat 1 penghuni pilihan jadi betah 6 bulan ke depan: tidak pamit mendadak, kepuasan melonjak, & keandalan bayar ≥95%.',
  },
  {
    id: 'rename_voucher',
    category: 'utilitas',
    icon: '🏷️',
    name: 'Voucher Ganti Nama Kost & Juragan',
    cost: 10,
    tag: 'Identitas',
    desc: 'Ubah nama kost dan/atau nama juragan kapan saja tanpa syarat level maupun potongan uang kas.',
  },
];

export const DIAMOND_SHOP_BY_ID = Object.fromEntries(DIAMOND_SHOP.map((x) => [x.id, x])) as Record<DiamondShopItemId, DiamondShopItem>;

/** Bulatkan nilai berlian ke presisi 0,1 💎 agar bebas galat floating-point. */
export const roundDiamonds = (n: number): number => Math.max(0, Math.round((Number(n) || 0) * 10) / 10);

/** Format angka berlian untuk UI: bilangan bulat tampil utuh ("25"), pecahan tampil 1 desimal ("0,1"). */
export function formatDiamonds(n: number): string {
  const v = roundDiamonds(n);
  return Number.isInteger(v)
    ? v.toLocaleString('id-ID')
    : v.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Saldo berlian pemain saat ini (presisi 0,1 💎; aman untuk simpanan lama yang belum punya field `diamonds`). */
export const diamondsOf = (state: Pick<GameState, 'diamonds'>): number => roundDiamonds(state.diamonds ?? 0);

/** Tambah berlian ke akun pemain (mendukung pecahan 0,1 💎). */
export function addDiamonds(state: GameState, amount: number): void {
  const add = roundDiamonds(amount);
  if (add <= 0) return;
  state.diamonds = roundDiamonds(diamondsOf(state) + add);
}

/** Hitung hadiah berlian untuk tiap misi utama berdasarkan bobot XP/kasnya (0,1 sampai 1 💎). */
export function missionDiamonds(def: { cash: number; xp: number }): number {
  if (def.xp >= 140 || def.cash >= 5_000_000) return 1;
  if (def.xp >= 90 || def.cash >= 3_000_000) return 0.6;
  if (def.xp >= 60 || def.cash >= 2_000_000) return 0.4;
  if (def.xp >= 40 || def.cash >= 1_000_000) return 0.3;
  if (def.xp >= 25 || def.cash >= 500_000) return 0.2;
  return 0.1;
}

const DECOR_ITEM_MAP: Partial<Record<DiamondShopItemId, string>> = {
  decor_air_mancur: 'air_mancur_sultan',
  decor_patung: 'patung_juragan',
  decor_kucing_oren: 'kucing_oren',
  decor_kolam_koi: 'kolam_koi',
  decor_vespa_klasik: 'vespa_klasik',
  decor_mobil_sport: 'mobil_sport',
  decor_rooftop_taman: 'rooftop_taman',
  decor_helipad_sultan: 'helipad_sultan',
  decor_lampu_gantung: 'lampu_gantung',
};

/** Cek apakah item eksklusif satu-kali di Toko Berlian sudah dimiliki pemain. */
export function ownsDiamondItem(state: GameState, itemId: DiamondShopItemId): boolean {
  const decId = DECOR_ITEM_MAP[itemId];
  if (decId) return hasDecor(state, decId);
  switch (itemId) {
    case 'facade_marmer': return hasFacade(state, 'marmer');
    case 'facade_cyber': return hasFacade(state, 'cyber');
    case 'facade_sultan': return hasFacade(state, 'sultan');
    case 'sign_neon_sultan': return hasSign(state, 'neon_sultan');
    case 'sign_marmer_emas': return hasSign(state, 'marmer_emas');
    case 'theme_japandi': return hasRoomTheme(state, 'japandi');
    case 'theme_suite_hotel': return hasRoomTheme(state, 'suite_hotel');
    case 'theme_gaming_rgb': return hasRoomTheme(state, 'gaming_rgb');
    case 'theme_villa_bali': return hasRoomTheme(state, 'villa_bali');
    case 'theme_loft_industrial': return hasRoomTheme(state, 'loft_industrial');
    case 'sultan_badge': return !!state.decor.supporterBadge;
    case 'golden_frame': return !!state.decor.goldenFrame;
    case 'auto_screen': return !!state.world?.autoScreen;
    case 'smart_assist': return !!state.world?.smartAssist;
    case 'decor_presets': return !!state.decor.presetsUnlocked;
    default: return false;
  }
}

function unlockFacade(state: GameState, id: string): void {
  const prev = state.decor.facade;
  const list = (state.decor.ownedFacades ??= ['mint']);
  if (!list.includes(prev)) list.push(prev);
  if (!list.includes(id)) list.push(id);
  state.decor.facade = id;
}

function unlockSign(state: GameState, id: string): void {
  const prev = state.decor.sign;
  const list = (state.decor.ownedSigns ??= ['klasik']);
  if (!list.includes(prev)) list.push(prev);
  if (!list.includes(id)) list.push(id);
  state.decor.sign = id;
}

function unlockTheme(state: GameState, id: string): void {
  const list = (state.decor.ownedThemes ??= ['polos']);
  if (!list.includes(id)) list.push(id);
}

/** Tukar Berlian (💎) di Toko Berlian — 100% eksklusif, deterministik & aman terhadap replay server. */
export function redeemDiamond(
  state: GameState,
  ctx: Ctx,
  itemId: DiamondShopItemId,
  opts?: RedeemDiamondOptions,
): CommandResult {
  const item = DIAMOND_SHOP_BY_ID[itemId];
  if (!item) return fail('err.bad_item');
  if (item.oneTime && ownsDiamondItem(state, itemId)) return fail('err.already_has');
  if (diamondsOf(state) < item.cost) return fail('err.no_diamonds');

  if (itemId === 'facade_marmer' || itemId === 'facade_cyber' || itemId === 'facade_sultan') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    unlockFacade(state, itemId.slice('facade_'.length));
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'sign_neon_sultan' || itemId === 'sign_marmer_emas') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    unlockSign(state, itemId.slice('sign_'.length));
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (
    itemId === 'theme_japandi' ||
    itemId === 'theme_suite_hotel' ||
    itemId === 'theme_gaming_rgb' ||
    itemId === 'theme_villa_bali' ||
    itemId === 'theme_loft_industrial'
  ) {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    unlockTheme(state, itemId.slice('theme_'.length));
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  const decId = DECOR_ITEM_MAP[itemId];
  if (decId) {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    if (!state.decor.owned.includes(decId)) state.decor.owned.push(decId);
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'sultan_badge') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.decor.supporterBadge = true;
    addJournal(state, { kind: 'prestasi', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'golden_frame') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.decor.goldenFrame = true;
    addJournal(state, { kind: 'prestasi', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'auto_screen') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.world.autoScreen = true;
    for (const p of state.prospects) {
      p.screened = fullScreenOf(p.profile);
    }
    addJournal(state, { kind: 'prestasi', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'smart_assist') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.world.smartAssist = true;
    state.automation = { ...(state.automation ?? {}), autoSupply: true, autoCare: true };
    addJournal(state, { kind: 'prestasi', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'decor_presets') {
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.decor.presetsUnlocked = true;
    state.decor.presets ??= [null, null, null];
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'rush_projects') {
    if (state.projects.length === 0) return fail('err.no_projects');
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    rushAllProjects(state, ctx);
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'vip_prospects') {
    const reserved = new Set(state.prospects.map((p) => p.roomId));
    const vacant = allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id));
    if (vacant.length === 0) return fail('err.no_vacant_room');
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    const count = Math.min(2, vacant.length);
    for (let i = 0; i < count; i++) {
      const room = vacant[i]!;
      const profile = generateProfile(ctx.rng, state, { karyawan: 2.2, freelancer: 1.6, perawat: 1.3 }, room.rent);
      if (room.type === 'putra') profile.gender = 'L';
      else if (room.type === 'putri') profile.gender = 'P';
      profile.payReliability = clamp(Math.max(profile.payReliability, 0.82), 0.82, 1);
      const minIncome = Math.ceil((room.rent * 2.4) / 50_000) * 50_000;
      if (profile.monthlyIncome < minIncome) profile.monthlyIncome = minIncome;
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
        ...(state.world?.autoScreen ? { screened: fullScreenOf(profile) } : {}),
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
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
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
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.world.extraBuilderSlots = cur + 1;
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'anti_sial_30d') {
    const now = state.clock.elapsedDays;
    const curUntil = state.events.flags.anti_sial ?? 0;
    const base = curUntil > now ? curUntil : now;
    if (base - now >= 90) return fail('err.anti_sial_max');
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    state.events.flags.anti_sial = Math.min(now + 90, base + 30);
    addJournal(state, { kind: 'prestasi', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  if (itemId === 'golden_lease') {
    const active = livingTenants(state).filter((t) => t.status !== 'pindah');
    if (active.length === 0) return fail('err.no_tenant');
    const target = (opts?.tenantId ? active.find((t) => t.id === opts.tenantId) : null)
      ?? [...active].sort((a, b) => a.satisfaction - b.satisfaction)[0]!;
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    target.goldenLeaseUntilDay = Math.max(target.goldenLeaseUntilDay ?? 0, state.clock.elapsedDays) + 180;
    target.payReliability = Math.max(target.payReliability, 0.95);
    target.satisfaction = Math.max(target.satisfaction, 88);
    target.plannedStayMonths += 6;
    if (target.status === 'pamit' && target.leaveReason === 'tidak_betah') {
      target.status = 'tinggal';
      target.leaveOn = null;
      target.leaveReason = null;
    }
    addJournal(state, { kind: 'penghuni', textKey: 'journal.redeem_diamond', params: { item: `${item.name} (${target.name})`, cost: item.cost } });
    return OK;
  }

  if (itemId === 'rename_voucher') {
    const prop = state.properties[0];
    if (!prop) return fail('err.generic');
    const cleanKost = opts?.kostName?.trim() ?? '';
    const cleanPlayer = opts?.playerName?.trim() ?? '';
    if (!cleanKost && !cleanPlayer) return fail('err.name_length');
    if (cleanKost && (cleanKost.length < 3 || cleanKost.length > 30)) return fail('err.name_length');
    if (cleanPlayer && (cleanPlayer.length < 2 || cleanPlayer.length > 24)) return fail('err.name_length');
    if ((cleanKost && containsProfanity(cleanKost)) || (cleanPlayer && containsProfanity(cleanPlayer))) return fail('err.profanity');
    if ((!cleanKost || cleanKost === prop.name) && (!cleanPlayer || cleanPlayer === state.player.name)) return fail('err.already_has');
    state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
    if (cleanKost) prop.name = cleanKost;
    if (cleanPlayer) state.player.name = cleanPlayer;
    addJournal(state, { kind: 'bangunan', textKey: 'journal.redeem_diamond', params: { item: item.name, cost: item.cost } });
    return OK;
  }

  return fail('err.bad_item');
}
