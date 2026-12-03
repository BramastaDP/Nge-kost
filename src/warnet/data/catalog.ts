import type { GearKey, ItemId, OpPerk } from '../engine/types';

export const START_CASH = 1_500_000;
export const START_STATIONS = 4;
export const MAX_REGULAR = 16;
export const MAX_OPS = 3;
export const MARKET_RATE = 5000;
export const TARIFF_STEP = 500;
export const TARIFF_MIN = 2000;
export const TARIFF_MAX = 12000;
export const VIP_RATE_DEFAULT = 15000;

export interface ItemDef { id: ItemId; name: string; price: number; cost: number; max: number; unlockLevel: number }
export const ITEMS: ItemDef[] = [
  { id: 'mie', name: 'Mi Telor Kornet', price: 12000, cost: 7500, max: 20, unlockLevel: 1 },
  { id: 'esteh', name: 'Es Teh Manis Jumbo', price: 5000, cost: 2000, max: 30, unlockLevel: 1 },
  { id: 'kopi', name: 'Kopi Saset Panas', price: 4000, cost: 1500, max: 20, unlockLevel: 1 },
  { id: 'gorengan', name: 'Gorengan Mix', price: 8000, cost: 4500, max: 20, unlockLevel: 5 },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<ItemId, ItemDef>;

export interface GearLevel { name: string; cost: number; rateBonus: number; comfort: number; note: string; ratingReq?: number }
/** Biaya = total untuk semua bilik reguler saat ada 4 bilik; naik sebanding jumlah bilik. */
export const GEAR: Record<GearKey, { title: string; levels: GearLevel[] }> = {
  monitor: { title: 'Monitor', levels: [
    { name: 'Monitor Tabung 15"', cost: 0, rateBonus: 0, comfort: 0, note: 'Bawaan' },
    { name: 'Monitor LCD 19"', cost: 180_000, rateBonus: 1000, comfort: 3, note: '+Rp 1.000/jam' },
    { name: 'Monitor LCD 24"', cost: 450_000, rateBonus: 2000, comfort: 6, note: '+Rp 2.000/jam • +10% nyaman' },
    { name: 'Monitor Lengkung 27"', cost: 1_100_000, rateBonus: 3500, comfort: 10, note: '+Rp 3.500/jam • +20% nyaman' },
  ] },
  pc: { title: 'Spek PC', levels: [
    { name: 'PC Standar', cost: 0, rateBonus: 0, comfort: 0, note: 'Bawaan' },
    { name: 'PC Gaming Menengah', cost: 600_000, rateBonus: 1000, comfort: 4, note: '+Rp 1.000/jam • lebih awet' },
    { name: 'PC Gaming Tinggi', cost: 1_400_000, rateBonus: 2000, comfort: 8, note: '+Rp 2.000/jam • gamer betah' },
  ] },
  input: { title: 'Keyboard & Mouse', levels: [
    { name: 'Keyboard Biasa', cost: 0, rateBonus: 0, comfort: 0, note: 'Bawaan' },
    { name: 'Keyboard Mechanical RGB', cost: 200_000, rateBonus: 500, comfort: 3, note: 'Tahan Banting Bocil +50%' },
    { name: 'Set Gaming Pro', cost: 520_000, rateBonus: 1000, comfort: 5, note: 'Tahan Banting +80%' },
  ] },
  chair: { title: 'Kursi', levels: [
    { name: 'Kursi Kayu', cost: 0, rateBonus: 0, comfort: 0, note: 'Bawaan' },
    { name: 'Kursi Busa Empuk', cost: 240_000, rateBonus: 0, comfort: 6, note: '+Betah begadang' },
    { name: 'Kursi Gaming', cost: 640_000, rateBonus: 500, comfort: 11, note: '+Betah • +Rp 500/jam' },
  ] },
  desk: { title: 'Meja', levels: [
    { name: 'Meja Kayu', cost: 0, rateBonus: 0, comfort: 0, note: 'Bawaan' },
    { name: 'Meja Laminasi', cost: 150_000, rateBonus: 0, comfort: 2, note: 'Lebih tahan kotor' },
    { name: 'Meja Gaming Luas', cost: 420_000, rateBonus: 0, comfort: 4, note: 'Kotor 25% lebih lambat' },
  ] },
};
export const GEAR_KEYS: GearKey[] = ['monitor', 'pc', 'input', 'chair', 'desk'];

export interface FacilityDef { id: string; name: string; cost: number; ratingReq: number; note: string }
export const FACILITIES: FacilityDef[] = [
  { id: 'cctv', name: 'CCTV 4 Kamera', cost: 350_000, ratingReq: 0, note: 'Pantau bocil kabur & orang usil' },
  { id: 'genset', name: 'Genset Cadangan', cost: 800_000, ratingReq: 0, note: 'Mati lampu tidak merugikan' },
  { id: 'ac', name: 'AC 1 PK Dingin', cost: 1_500_000, ratingReq: 4.5, note: '+8 nyaman • +10% pelanggan' },
];
export const WIFI_LEVELS = [
  { name: 'Wi-Fi Biasa', cost: 0, comfort: 0, daily: 25_000 },
  { name: 'Wi-Fi Kenceng', cost: 300_000, comfort: 4, daily: 38_000 },
  { name: 'Fiber Super Cepat', cost: 800_000, comfort: 8, daily: 55_000 },
];

export interface DecorDef { id: string; name: string; cost: number; note: string; attract?: number; comfort?: number; passive?: number }
export const DECOR: DecorDef[] = [
  { id: 'poster', name: 'Poster Game Klasik', cost: 85_000, note: '+3% Reputasi Ruangan', attract: 0.03 },
  { id: 'tanaman', name: 'Tanaman Hias', cost: 60_000, note: '+2 Nyaman', comfort: 2 },
  { id: 'dispenser', name: 'Dispenser Air Galon', cost: 180_000, note: '+8% Betah Begadang', comfort: 4 },
  { id: 'neon', name: 'Lampu Neon "Warnet"', cost: 260_000, note: '+5% Pelanggan baru', attract: 0.05 },
  { id: 'arcade', name: 'Mesin Dingdong Retro', cost: 450_000, note: '+Rp 45.000 / hari Pasif', passive: 45_000 },
  { id: 'sofa', name: 'Sofa Ruang Tunggu', cost: 700_000, note: 'Antrean lebih sabar (+1 jam)', comfort: 2 },
  { id: 'tv', name: 'TV LED Nobar', cost: 1_200_000, note: '+6% Pelanggan baru • +Rp 60.000 / hari', attract: 0.06, passive: 60_000 },
];

/** Usaha sampingan: modal sekali bayar, pemasukan pasif harian. */
export const SIDE_BUSINESS: DecorDef[] = [
  { id: 'pulsa', name: 'Konter Pulsa & Token', cost: 900_000, note: '+Rp 60.000 / hari', passive: 60_000 },
  { id: 'fotokopi', name: 'Jasa Print & Fotokopi', cost: 1_400_000, note: '+Rp 90.000 / hari', passive: 90_000 },
  { id: 'kopi', name: 'Kedai Kopi Depan Warnet', cost: 2_400_000, note: '+Rp 150.000 / hari', passive: 150_000 },
  { id: 'rental', name: 'Rental Konsol (PS)', cost: 4_500_000, note: '+Rp 260.000 / hari', passive: 260_000 },
];

export const EXPAND_BASE = 600_000;
export const FLOOR2_COST = 2_500_000;
export const FLOOR2_RATING = 4.8;
export const VIP_COSTS = [0, 0, 1_200_000, 2_000_000]; // #1,#2 ikut lantai 2
export const VIP_RATING = [0, 0, 4.8, 4.9];
export const VIP_SLOTS = 4;

export const PKG = {
  begadang: { name: 'Paket Begadang', price: 25_000, from: 22, to: 6 },
  pelajar: { name: 'Paket Pelajar', price: 12_000, hours: 3 },
  happy: { name: 'Happy Hour Pagi', from: 8, to: 11, discount: 0.25 },
};

export const OP_CANDIDATES: { name: string; wage: number; hire: number; perks: OpPerk[] }[] = [
  { name: 'Bang Ujang', wage: 45_000, hire: 250_000, perks: ['masak'] },
  { name: 'Mas Raka', wage: 50_000, hire: 300_000, perks: ['lan'] },
  { name: 'Bang Dedi', wage: 65_000, hire: 500_000, perks: ['begadang'] },
  { name: 'Mbak Sari', wage: 55_000, hire: 380_000, perks: ['masak', 'lan'] },
  { name: 'Kang Asep', wage: 60_000, hire: 450_000, perks: ['lan', 'begadang'] },
];
export const OP_PERK_TEXT: Record<OpPerk, string> = {
  masak: 'Masak Mi +30% Cepat', lan: 'Auto-Perbaiki Kabel LAN', begadang: 'Tahan Begadang 24 Jam',
};

export const GAMES = ['Point Blank', 'Mobile Legends', 'Valorant', 'Free Fire', 'Dota 2', 'PES 2021'];
export const NAMES: Record<string, string[]> = {
  pelajar: ['Siti', 'Dewi', 'Rina', 'Andi', 'Nabila'].map((n) => `${n}_SMA`),
  mahasiswa: ['Siti_Skripsi', 'Doni_Tugas', 'Maya_Kuliah', 'Fajar_Skripsi', 'Lisa_Desain'],
  gamer: ['Budi_ProPlayer', 'Pro_Aldi', 'Kevin_Rank', 'Reza_Sultan', 'Yoga_Push'],
  bocil: ['Rian_Bocil', 'Dika_Gaming', 'Bayu_Cilik', 'Zidan_Noob', 'Fikri_Kecil'],
};

export const LEVEL_XP = (level: number): number => Math.round(500 * (level - 1) ** 2);
export const levelOf = (xp: number): number => 1 + Math.floor(Math.sqrt(xp / 500));

export interface MissionTemplate { kind: string; text: string; base: number; scale: (stations: number) => number; reward: number }
export const MISSION_TEMPLATES: MissionTemplate[] = [
  { kind: 'serve', text: 'Layani {n} pelanggan', base: 8, scale: (s) => Math.round(s * 2.5), reward: 100_000 },
  { kind: 'begadang', text: 'Layani {n} anak Paket Begadang', base: 3, scale: (s) => Math.min(10, Math.round(s * 1.2)), reward: 150_000 },
  { kind: 'mie', text: 'Jual {n} porsi Mi Telor Kornet', base: 4, scale: (s) => Math.min(15, Math.round(s * 1.5)), reward: 100_000 },
  { kind: 'cleaned', text: 'Bersihkan {n} bilik kotor', base: 4, scale: (s) => Math.min(8, s), reward: 80_000 },
  { kind: 'orders', text: 'Antar {n} pesanan kantin', base: 5, scale: (s) => Math.min(14, s * 2), reward: 90_000 },
  { kind: 'billing', text: 'Raih billing Rp {n}', base: 150_000, scale: (s) => s * 55_000, reward: 120_000 },
];

export interface AchievementDef { id: string; name: string; text: string; reward: number; check: (v: { totalCuan: number; pelanggan: number; mie: number; raziaLolos: number; begadang: number; rating: number; stations: number; trofi: number }) => number /* progres 0..1 */ }
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'pel50', name: 'Mulai Ramai', text: 'Layani 50 pelanggan', reward: 100_000, check: (v) => v.pelanggan / 50 },
  { id: 'pel300', name: 'Langganan Setia', text: 'Layani 300 pelanggan', reward: 400_000, check: (v) => v.pelanggan / 300 },
  { id: 'mie100', name: 'Raja Indomie', text: 'Jual 100 porsi mi', reward: 300_000, check: (v) => v.mie / 100 },
  { id: 'malam30', name: 'Jagoan Begadang', text: 'Layani 30 Paket Begadang', reward: 250_000, check: (v) => v.begadang / 30 },
  { id: 'bintang45', name: 'Warnet Bintang 4.5', text: 'Capai reputasi 4,5★', reward: 500_000, check: (v) => (v.rating >= 4.45 ? 1 : v.rating / 4.45) },
  { id: 'razia3', name: 'Licin Kayak Belut', text: 'Lolos razia 3 kali', reward: 300_000, check: (v) => v.raziaLolos / 3 },
  { id: 'bilik8', name: 'Warnet Besar', text: 'Punya 8 bilik', reward: 350_000, check: (v) => v.stations / 8 },
  { id: 'cuan5jt', name: 'Cuan Lancar', text: 'Total cuan Rp 5 juta', reward: 400_000, check: (v) => v.totalCuan / 5_000_000 },
  { id: 'trofi1', name: 'Tuan Rumah Turnamen', text: 'Gelar 1 turnamen', reward: 300_000, check: (v) => v.trofi / 1 },
];

/** Syarat PC (level `pc`) untuk tiap game; PC di bawahnya membuat gamer kecewa. */
export const GAME_REQ: Record<string, number> = { 'Point Blank': 1, 'Mobile Legends': 1, 'Free Fire': 1, 'Valorant': 2, 'Dota 2': 2, 'PES 2021': 2 };

export interface SeasonDef { id: string; name: string; news: string; days: [number, number]; chance: number }
export const SEASONS: SeasonDef[] = [
  { id: 'libur', name: 'Libur Sekolah', news: 'Libur sekolah! Banyak pelajar mampir main.', days: [3, 5], chance: 0.3 },
  { id: 'ujian', name: 'Musim Ujian', news: 'Musim ujian, pelanggan berkurang. Mahasiswa butuh Wi-Fi kencang.', days: [2, 4], chance: 0.25 },
  { id: 'rilis', name: 'Game Baru Rilis', news: 'Game baru rilis! Gamer berburu PC bertenaga.', days: [3, 4], chance: 0.25 },
  { id: 'saingan', name: 'Saingan Promo', news: 'Warnet saingan buka dan banting harga. Pelanggan sedikit berkurang.', days: [2, 4], chance: 0.15 },
  { id: 'viral', name: 'Viral di Medsos', news: 'Warnetmu viral di medsos! Pelanggan membludak.', days: [1, 1], chance: 0.05 },
];

export interface WeeklyTemplate { kind: string; text: string; base: number; reward: number }
export const WEEKLY_TEMPLATES: WeeklyTemplate[] = [
  { kind: 'served', text: 'Layani {n} pelanggan dalam seminggu', base: 60, reward: 600_000 },
  { kind: 'billing', text: 'Raih billing Rp {n} dalam seminggu', base: 2_500_000, reward: 700_000 },
  { kind: 'mie', text: 'Jual {n} porsi Mi Telor Kornet dalam seminggu', base: 45, reward: 500_000 },
  { kind: 'orders', text: 'Antar {n} pesanan kantin dalam seminggu', base: 80, reward: 550_000 },
];

export interface TitleDef { id: string; name: string; reward: number; needs: { text: string; ok: (v: { stations: number; rating: number; ops: number; cuan: number; trofi: number; floor2: boolean }) => boolean }[] }
export const TITLES: TitleDef[] = [
  { id: 'kecamatan', name: 'Warnet Kecamatan', reward: 500_000, needs: [
    { text: '8 bilik PC', ok: (v) => v.stations >= 8 }, { text: 'Reputasi 4,0★', ok: (v) => v.rating >= 3.95 } ] },
  { id: 'kota', name: 'Warnet Kota', reward: 1_500_000, needs: [
    { text: '12 bilik PC', ok: (v) => v.stations >= 12 }, { text: 'Reputasi 4,5★', ok: (v) => v.rating >= 4.45 }, { text: '2 OP bekerja', ok: (v) => v.ops >= 2 } ] },
  { id: 'legenda', name: 'Warnet Legendaris', reward: 5_000_000, needs: [
    { text: 'Reputasi 4,9★', ok: (v) => v.rating >= 4.85 }, { text: 'Total cuan Rp 50 juta', ok: (v) => v.cuan >= 50_000_000 }, { text: '3 turnamen digelar', ok: (v) => v.trofi >= 3 }, { text: 'Lantai 2 VIP', ok: (v) => v.floor2 } ] },
];
