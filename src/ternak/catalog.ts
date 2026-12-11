import type { AnimalKind, GoodId, LevelDef, ProcessorId, UpgradeId, UpgradesState } from './types';

export interface GoodDef {
  id: GoodId;
  name: string;
  icon: string;
  price: number;
  size: number; // ruang gudang yang dipakai
  color: string;
}

export const GOODS: Record<GoodId, GoodDef> = {
  telur: { id: 'telur', name: 'Telur Kampung', icon: '🥚', price: 15, size: 1, color: '#fef3c7' },
  telur_bebek: { id: 'telur_bebek', name: 'Telur Bebek', icon: '🪺', price: 35, size: 1, color: '#cffafe' },
  susu: { id: 'susu', name: 'Susu Murni', icon: '🥛', price: 110, size: 2, color: '#f8fafc' },
  telur_asin: { id: 'telur_asin', name: 'Telur Asin', icon: '🧂', price: 65, size: 1, color: '#bae6fd' },
  tepung_telur: { id: 'tepung_telur', name: 'Adonan Kue', icon: '🥣', price: 135, size: 2, color: '#fde68a' },
  martabak: { id: 'martabak', name: 'Martabak Spesial', icon: '🥞', price: 320, size: 2, color: '#fdba74' },
  mentega: { id: 'mentega', name: 'Mentega Krim', icon: '🧈', price: 250, size: 2, color: '#fef08a' },
  keju: { id: 'keju', name: 'Keju Nusantara', icon: '🧀', price: 540, size: 3, color: '#fcd34d' },
  musang_kurung: { id: 'musang_kurung', name: 'Musang Kurung', icon: '🪤', price: 150, size: 3, color: '#fca5a5' },
};

export interface AnimalDef {
  kind: AnimalKind;
  name: string;
  icon: string;
  cost: number;
  product: GoodId;
  produceSec: number;
  speed: number;
  hungerRate: number; // per detik
}

export const ANIMALS: Record<AnimalKind, AnimalDef> = {
  ayam: { kind: 'ayam', name: 'Ayam Kampung', icon: '🐔', cost: 100, product: 'telur', produceSec: 7.5, speed: 12, hungerRate: 2.3 },
  bebek: { kind: 'bebek', name: 'Bebek Brebes', icon: '🦆', cost: 250, product: 'telur_bebek', produceSec: 9.0, speed: 10.5, hungerRate: 2.2 },
  sapi: { kind: 'sapi', name: 'Sapi Perah', icon: '🐄', cost: 850, product: 'susu', produceSec: 11.5, speed: 8.5, hungerRate: 2.0 },
};

export interface ProcessorDef {
  id: ProcessorId;
  name: string;
  shortName: string;
  icon: string;
  cost: number;
  input: GoodId;
  output: GoodId;
  duration: number;
  side: 'left' | 'right';
  slot: number; // 0..2 posisi vertikal di tepi padang rumput
  accent: string;
}

export const PROCESSOR_ORDER: ProcessorId[] = ['pengasin', 'adonan', 'martabak_house', 'pemisah_susu', 'pabrik_keju'];

export const PROCESSORS: Record<ProcessorId, ProcessorDef> = {
  pengasin: {
    id: 'pengasin',
    name: 'Pabrik Telur Asin',
    shortName: 'Telur Asin',
    icon: '🏺',
    cost: 150,
    input: 'telur',
    output: 'telur_asin',
    duration: 5.5,
    side: 'left',
    slot: 0,
    accent: '#0284c7',
  },
  adonan: {
    id: 'adonan',
    name: 'Dapur Adonan',
    shortName: 'Adonan',
    icon: '🥣',
    cost: 280,
    input: 'telur_bebek',
    output: 'tepung_telur',
    duration: 6.5,
    side: 'left',
    slot: 1,
    accent: '#d97706',
  },
  martabak_house: {
    id: 'martabak_house',
    name: 'Gerai Martabak',
    shortName: 'Martabak',
    icon: '🍳',
    cost: 520,
    input: 'tepung_telur',
    output: 'martabak',
    duration: 7.5,
    side: 'left',
    slot: 2,
    accent: '#ea580c',
  },
  pemisah_susu: {
    id: 'pemisah_susu',
    name: 'Pengolah Mentega',
    shortName: 'Mentega',
    icon: '🧈',
    cost: 420,
    input: 'susu',
    output: 'mentega',
    duration: 6.5,
    side: 'right',
    slot: 0,
    accent: '#ca8a04',
  },
  pabrik_keju: {
    id: 'pabrik_keju',
    name: 'Pabrik Keju',
    shortName: 'Keju',
    icon: '🧀',
    cost: 760,
    input: 'mentega',
    output: 'keju',
    duration: 8.5,
    side: 'right',
    slot: 1,
    accent: '#b45309',
  },
};

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  desc: string;
  maxLevel: number;
  costs: number[]; // biaya bintang untuk naik ke level berikutnya
  detail: (lv: number) => string;
}

export const DEFAULT_UPGRADES: UpgradesState = {
  sumur: 1,
  gudang: 1,
  kendaraan: 1,
  kucing: 0,
  anjing: 0,
  pabrik: 1,
};

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  sumur: {
    id: 'sumur',
    name: 'Sumur Air',
    icon: '🪣',
    desc: 'Menambah kapasitas air siram & mengisi otomatis di level tertinggi.',
    maxLevel: 4,
    costs: [35, 80, 160],
    detail: (lv) => (lv >= 4 ? '14 siram + isi otomatis' : `${4 + lv * 2} siram · Rp ${Math.max(8, 22 - lv * 4)}`),
  },
  gudang: {
    id: 'gudang',
    name: 'Lumbung Gudang',
    icon: '🏚️',
    desc: 'Memperbesar kapasitas penyimpanan telur, susu, dan olahan.',
    maxLevel: 4,
    costs: [40, 90, 175],
    detail: (lv) => `Kapasitas ${[10, 16, 24, 36][lv - 1] ?? 10} slot`,
  },
  kendaraan: {
    id: 'kendaraan',
    name: 'Kendaraan Pasar',
    icon: '🚚',
    desc: 'Gerobak → Pick-up L300 → Truk Engkel → Truk Box (lebih cepat & muat banyak).',
    maxLevel: 4,
    costs: [45, 95, 190],
    detail: (lv) => `${['Gerobak', 'Pick-up L300', 'Truk Engkel', 'Truk Box'][lv - 1] ?? 'Gerobak'} · ${[6, 10, 15, 22][lv - 1]} slot`,
  },
  kucing: {
    id: 'kucing',
    name: 'Kucing Oren',
    icon: '🐱',
    desc: 'Otomatis berlari memungut telur, susu, dan hasil panen yang jatuh!',
    maxLevel: 2,
    costs: [60, 140],
    detail: (lv) => (lv === 0 ? 'Belum aktif' : lv === 1 ? '1 Kucing Oren aktif' : '2 Kucing Oren gesit'),
  },
  anjing: {
    id: 'anjing',
    name: 'Anjing Penjaga',
    icon: '🐕',
    desc: 'Otomatis mencegat Musang & Babi Hutan agar ternak aman.',
    maxLevel: 2,
    costs: [75, 165],
    detail: (lv) => (lv === 0 ? 'Belum aktif' : lv === 1 ? '1 Anjing Penjaga' : '2 Anjing Penjaga sigap'),
  },
  pabrik: {
    id: 'pabrik',
    name: 'Mesin Olahan',
    icon: '⚙️',
    desc: 'Mempercepat semua pabrik olahan dan memperbesar kapasitas antrean.',
    maxLevel: 3,
    costs: [65, 155],
    detail: (lv) => `Kecepatan ${[100, 130, 165][lv - 1]}% · maks ${lv + 1} antrean`,
  },
};

export const UPGRADE_ORDER: UpgradeId[] = ['sumur', 'gudang', 'kendaraan', 'kucing', 'anjing', 'pabrik'];

/** 15 Level Kampanye Nge-Ternak Nusantara — progres bertahap dari ayam kampung hingga pabrik keju & martabak. */
export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'Pagi di Kampung',
    subtitle: 'Siram rumput & kumpulkan telur pertama!',
    startCoins: 120,
    startAnimals: ['ayam', 'ayam'],
    unlockedProcessors: [],
    unlockedAnimals: ['ayam'],
    goals: [{ kind: 'good', good: 'telur', target: 4 }],
    goldSec: 55,
    silverSec: 85,
    starsGold: 40,
    starsSilver: 25,
    starsBronze: 15,
    pests: [],
    tip: 'Ketuk tanah kosong untuk menumbuhkan rumput, lalu ketuk telur yang jatuh untuk masuk ke gudang!',
  },
  {
    id: 2,
    name: 'Pasar Pagi',
    subtitle: 'Kirim telur ke pasar dengan kendaraan!',
    startCoins: 110,
    startAnimals: ['ayam', 'ayam'],
    unlockedProcessors: [],
    unlockedAnimals: ['ayam'],
    goals: [
      { kind: 'good', good: 'telur', target: 6 },
      { kind: 'coins', target: 180 },
    ],
    goldSec: 75,
    silverSec: 110,
    starsGold: 50,
    starsSilver: 30,
    starsBronze: 18,
    pests: [],
    tip: 'Klik tombol "🚚 Jual" di kanan bawah agar hasil panen di gudang terjual menjadi koin!',
  },
  {
    id: 3,
    name: 'Awas Musang!',
    subtitle: 'Tap musang berkali-kali untuk mengurungnya!',
    startCoins: 140,
    startAnimals: ['ayam', 'ayam', 'ayam'],
    unlockedProcessors: [],
    unlockedAnimals: ['ayam'],
    goals: [
      { kind: 'good', good: 'telur', target: 8 },
      { kind: 'good', good: 'musang_kurung', target: 1 },
    ],
    goldSec: 85,
    silverSec: 125,
    starsGold: 60,
    starsSilver: 40,
    starsBronze: 22,
    pests: [
      { atSec: 18, kind: 'musang' },
      { atSec: 48, kind: 'musang' },
    ],
    tip: 'Saat Musang masuk, ketuk cepat 4× untuk mengurungnya di kerangkeng bambu lalu ketuk lagi untuk dijual!',
  },
  {
    id: 4,
    name: 'Telur Asin Brebes',
    subtitle: 'Bangun Pabrik Telur Asin & gandakan nilai jual!',
    startCoins: 240,
    startAnimals: ['ayam', 'ayam', 'ayam'],
    unlockedProcessors: ['pengasin'],
    unlockedAnimals: ['ayam'],
    goals: [
      { kind: 'good', good: 'telur_asin', target: 4 },
      { kind: 'coins', target: 300 },
    ],
    goldSec: 100,
    silverSec: 145,
    starsGold: 70,
    starsSilver: 45,
    starsBronze: 25,
    pests: [{ atSec: 32, kind: 'musang' }],
    tip: 'Klik bangunan Pabrik Telur Asin di sisi kiri untuk membangunnya, lalu klik lagi untuk mengolah telur!',
  },
  {
    id: 5,
    name: 'Bebek Sawah',
    subtitle: 'Ternak bebek menghasilkan telur bernilai tinggi.',
    startCoins: 300,
    startAnimals: ['ayam', 'bebek'],
    unlockedProcessors: ['pengasin'],
    unlockedAnimals: ['ayam', 'bebek'],
    goals: [
      { kind: 'good', good: 'telur_bebek', target: 6 },
      { kind: 'animal', animal: 'bebek', target: 3 },
    ],
    goldSec: 105,
    silverSec: 150,
    starsGold: 80,
    starsSilver: 50,
    starsBronze: 28,
    pests: [
      { atSec: 25, kind: 'musang' },
      { atSec: 65, kind: 'musang' },
    ],
  },
  {
    id: 6,
    name: 'Dapur Adonan',
    subtitle: 'Olah telur bebek menjadi adonan kue lembut.',
    startCoins: 360,
    startAnimals: ['bebek', 'bebek'],
    unlockedProcessors: ['pengasin', 'adonan'],
    unlockedAnimals: ['ayam', 'bebek'],
    goals: [
      { kind: 'good', good: 'tepung_telur', target: 4 },
      { kind: 'coins', target: 500 },
    ],
    goldSec: 115,
    silverSec: 165,
    starsGold: 90,
    starsSilver: 60,
    starsBronze: 32,
    pests: [
      { atSec: 28, kind: 'musang' },
      { atSec: 70, kind: 'musang' },
    ],
  },
  {
    id: 7,
    name: 'Martabak Spesial',
    subtitle: 'Rantai 2 tahap: Telur Bebek → Adonan → Martabak!',
    startCoins: 620,
    startAnimals: ['bebek', 'bebek', 'ayam'],
    unlockedProcessors: ['pengasin', 'adonan', 'martabak_house'],
    unlockedAnimals: ['ayam', 'bebek'],
    goals: [
      { kind: 'good', good: 'martabak', target: 3 },
      { kind: 'good', good: 'telur_asin', target: 3 },
    ],
    goldSec: 135,
    silverSec: 190,
    starsGold: 105,
    starsSilver: 70,
    starsBronze: 38,
    pests: [
      { atSec: 24, kind: 'musang' },
      { atSec: 62, kind: 'musang' },
      { atSec: 100, kind: 'musang' },
    ],
  },
  {
    id: 8,
    name: 'Sapi Perah Lereng',
    subtitle: 'Sapi mahal, tapi susunya sangat menguntungkan!',
    startCoins: 920,
    startAnimals: ['ayam', 'ayam', 'sapi'],
    unlockedProcessors: ['pengasin'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'susu', target: 5 },
      { kind: 'animal', animal: 'sapi', target: 2 },
    ],
    goldSec: 120,
    silverSec: 170,
    starsGold: 115,
    starsSilver: 75,
    starsBronze: 40,
    pests: [
      { atSec: 30, kind: 'musang' },
      { atSec: 75, kind: 'musang' },
    ],
  },
  {
    id: 9,
    name: 'Serbuan Babi Hutan!',
    subtitle: 'Babi hutan lebih kuat (6× tap untuk dikurung)!',
    startCoins: 540,
    startAnimals: ['ayam', 'ayam', 'bebek', 'sapi'],
    unlockedProcessors: ['pengasin', 'adonan'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'telur_asin', target: 5 },
      { kind: 'good', good: 'susu', target: 4 },
      { kind: 'good', good: 'musang_kurung', target: 2 },
    ],
    goldSec: 135,
    silverSec: 190,
    starsGold: 125,
    starsSilver: 85,
    starsBronze: 45,
    pests: [
      { atSec: 20, kind: 'babi' },
      { atSec: 55, kind: 'musang' },
      { atSec: 90, kind: 'babi' },
    ],
  },
  {
    id: 10,
    name: 'Krim & Mentega',
    subtitle: 'Bangun Pengolah Mentega di sisi kanan padang rumput!',
    startCoins: 700,
    startAnimals: ['sapi', 'sapi'],
    unlockedProcessors: ['pengasin', 'pemisah_susu'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'mentega', target: 4 },
      { kind: 'coins', target: 1100 },
    ],
    goldSec: 135,
    silverSec: 190,
    starsGold: 135,
    starsSilver: 90,
    starsBronze: 50,
    pests: [
      { atSec: 26, kind: 'musang' },
      { atSec: 68, kind: 'babi' },
    ],
  },
  {
    id: 11,
    name: 'Pesanan Hajatan',
    subtitle: 'Siapkan telur asin, martabak, dan mentega sekaligus.',
    startCoins: 850,
    startAnimals: ['ayam', 'bebek', 'bebek', 'sapi'],
    unlockedProcessors: ['pengasin', 'adonan', 'martabak_house', 'pemisah_susu'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'telur_asin', target: 4 },
      { kind: 'good', good: 'martabak', target: 3 },
      { kind: 'good', good: 'mentega', target: 3 },
    ],
    goldSec: 155,
    silverSec: 215,
    starsGold: 150,
    starsSilver: 100,
    starsBronze: 55,
    pests: [
      { atSec: 25, kind: 'musang' },
      { atSec: 65, kind: 'babi' },
      { atSec: 108, kind: 'musang' },
    ],
  },
  {
    id: 12,
    name: 'Pabrik Keju Nusantara',
    subtitle: 'Rantai premium: Susu → Mentega → Keju!',
    startCoins: 1150,
    startAnimals: ['sapi', 'sapi'],
    unlockedProcessors: ['pemisah_susu', 'pabrik_keju'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'keju', target: 3 },
      { kind: 'coins', target: 1600 },
    ],
    goldSec: 155,
    silverSec: 215,
    starsGold: 165,
    starsSilver: 110,
    starsBronze: 60,
    pests: [
      { atSec: 24, kind: 'babi' },
      { atSec: 72, kind: 'babi' },
      { atSec: 115, kind: 'musang' },
    ],
  },
  {
    id: 13,
    name: 'Panen Raya Desa',
    subtitle: 'Kejar target keju & martabak di tengah serbuan hama!',
    startCoins: 1200,
    startAnimals: ['bebek', 'bebek', 'sapi', 'sapi'],
    unlockedProcessors: ['adonan', 'martabak_house', 'pemisah_susu', 'pabrik_keju'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'keju', target: 4 },
      { kind: 'good', good: 'martabak', target: 4 },
    ],
    goldSec: 175,
    silverSec: 240,
    starsGold: 180,
    starsSilver: 120,
    starsBronze: 65,
    pests: [
      { atSec: 20, kind: 'musang' },
      { atSec: 52, kind: 'babi' },
      { atSec: 88, kind: 'musang' },
      { atSec: 126, kind: 'babi' },
    ],
  },
  {
    id: 14,
    name: 'Kandang Sultan',
    subtitle: 'Kembangkan peternakan besar penuh aneka ternak.',
    startCoins: 1300,
    startAnimals: ['ayam', 'ayam', 'bebek', 'sapi'],
    unlockedProcessors: ['pengasin', 'adonan', 'martabak_house', 'pemisah_susu', 'pabrik_keju'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'animal', animal: 'ayam', target: 5 },
      { kind: 'animal', animal: 'bebek', target: 3 },
      { kind: 'animal', animal: 'sapi', target: 2 },
      { kind: 'good', good: 'keju', target: 4 },
    ],
    goldSec: 185,
    silverSec: 250,
    starsGold: 200,
    starsSilver: 135,
    starsBronze: 75,
    pests: [
      { atSec: 22, kind: 'babi' },
      { atSec: 60, kind: 'musang' },
      { atSec: 98, kind: 'babi' },
      { atSec: 138, kind: 'babi' },
    ],
  },
  {
    id: 15,
    name: 'Raja Ternak Nusantara',
    subtitle: 'Tantangan puncak — kuasai semua rantai produksi!',
    startCoins: 1600,
    startAnimals: ['ayam', 'ayam', 'bebek', 'bebek', 'sapi', 'sapi'],
    unlockedProcessors: ['pengasin', 'adonan', 'martabak_house', 'pemisah_susu', 'pabrik_keju'],
    unlockedAnimals: ['ayam', 'bebek', 'sapi'],
    goals: [
      { kind: 'good', good: 'telur_asin', target: 6 },
      { kind: 'good', good: 'martabak', target: 5 },
      { kind: 'good', good: 'keju', target: 5 },
    ],
    goldSec: 210,
    silverSec: 280,
    starsGold: 260,
    starsSilver: 175,
    starsBronze: 95,
    pests: [
      { atSec: 18, kind: 'musang' },
      { atSec: 48, kind: 'babi' },
      { atSec: 80, kind: 'musang' },
      { atSec: 112, kind: 'babi' },
      { atSec: 148, kind: 'babi' },
    ],
  },
];

export const levelById = (id: number): LevelDef => LEVELS.find((l) => l.id === id) ?? LEVELS[0]!;
