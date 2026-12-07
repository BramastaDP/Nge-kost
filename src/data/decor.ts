export interface DecorItem {
  id: string;
  icon: string;
  cost: number;
  /** Menambah daya tarik kost (reputasi dan peringkat). */
  appeal: number;
  /** Kepuasan penghuni (dijumlahkan). */
  sat: number;
  prospect?: number;
  security?: number;
  /** Hanya bisa dibuka lewat Toko Berlian (💎), tidak bisa dibeli dengan uang biasa. */
  exclusive?: boolean;
}

export const DECOR_ITEMS: DecorItem[] = [
  { id: 'poster_aturan', icon: '📜', cost: 150_000, appeal: 0, sat: 0 },
  { id: 'pot_tanaman', icon: '🪴', cost: 350_000, appeal: 1, sat: 0.7 },
  { id: 'lampu_taman', icon: '🏮', cost: 900_000, appeal: 1, sat: 0.3, security: 0.9 },
  { id: 'mural', icon: '🎨', cost: 1_500_000, appeal: 1.5, sat: 0.5 },
  { id: 'bonsai', icon: '🌳', cost: 1_200_000, appeal: 1.2, sat: 0.6 },
  { id: 'taman_vertikal', icon: '🌿', cost: 3_500_000, appeal: 2.2, sat: 0.9 },
  { id: 'gazebo', icon: '🛖', cost: 4_500_000, appeal: 2.6, sat: 1.2 },
  { id: 'gapura_batik', icon: '⛩️', cost: 8_000_000, appeal: 3.2, sat: 0.8, prospect: 1.03 },
  { id: 'air_mancur_sultan', icon: '⛲', cost: 0, appeal: 4.5, sat: 1.4, prospect: 1.07, exclusive: true },
  { id: 'patung_juragan', icon: '🗽', cost: 0, appeal: 5.5, sat: 1.5, prospect: 1.1, exclusive: true },
  { id: 'kucing_oren', icon: '🐈', cost: 0, appeal: 4.0, sat: 1.5, prospect: 1.06, exclusive: true },
  { id: 'kolam_koi', icon: '🐟', cost: 0, appeal: 4.5, sat: 1.6, prospect: 1.07, exclusive: true },
  { id: 'vespa_klasik', icon: '🛵', cost: 0, appeal: 3.5, sat: 1.0, prospect: 1.05, exclusive: true },
  { id: 'mobil_sport', icon: '🏎️', cost: 0, appeal: 6.0, sat: 1.2, prospect: 1.1, exclusive: true },
  { id: 'rooftop_taman', icon: '🌿', cost: 0, appeal: 5.0, sat: 1.8, prospect: 1.08, exclusive: true },
  { id: 'helipad_sultan', icon: '🚁', cost: 0, appeal: 7.0, sat: 1.5, prospect: 1.12, exclusive: true },
  { id: 'lampu_gantung', icon: '✨', cost: 0, appeal: 3.5, sat: 1.5, prospect: 1.06, security: 0.9, exclusive: true },
];

export const DECOR_BY_ID = Object.fromEntries(DECOR_ITEMS.map((d) => [d.id, d])) as Record<string, DecorItem>;

export interface Facade { id: string; wall: string; dark: string; /** Motif dinding: garis vertikal, bata ekspos, atau papan kayu. */ pattern?: 'garis' | 'bata' | 'kayu'; exclusive?: boolean }
export const FACADES: Facade[] = [
  { id: 'mint', wall: '#b9e6da', dark: '#1f7a70' },
  { id: 'krem', wall: '#f0e2c0', dark: '#8a6a3a' },
  { id: 'biru', wall: '#bcd7ee', dark: '#2f5f8f' },
  { id: 'bata', wall: '#e3b4a0', dark: '#8a4a38' },
  { id: 'kuning', wall: '#f4e08a', dark: '#9a7a1a' },
  { id: 'sage', wall: '#c1d0b5', dark: '#526e48' },
  { id: 'monokrom', wall: '#d6d9dc', dark: '#495057' },
  { id: 'terracotta', wall: '#d48c68', dark: '#6e3b23' },
  { id: 'lavender', wall: '#dcd3e8', dark: '#5e4b78' },
  { id: 'garis_biru', wall: '#e4eef7', dark: '#2f5f8f', pattern: 'garis' },
  { id: 'bata_ekspos', wall: '#c9805f', dark: '#6e3b23', pattern: 'bata' },
  { id: 'kayu_hangat', wall: '#d9b88f', dark: '#6b4a2b', pattern: 'kayu' },
  { id: 'toska', wall: '#b8ece6', dark: '#0f766e' },
  { id: 'peach', wall: '#f8d9c4', dark: '#b45f3b' },
  { id: 'abu_modern', wall: '#c9ced3', dark: '#343a40' },
  { id: 'zaitun', wall: '#cdd5a8', dark: '#5b6b2c' },
  { id: 'marmer', wall: '#f5f2eb', dark: '#b8964c', exclusive: true },
  { id: 'cyber', wall: '#243447', dark: '#06b6d4', exclusive: true },
  { id: 'sultan', wall: '#f5df9c', dark: '#a16207', pattern: 'garis', exclusive: true },
];
export const FACADE_BY_ID = Object.fromEntries(FACADES.map((f) => [f.id, f])) as Record<string, Facade>;

export interface SignStyle { id: string; bg: string; border: string; title: string; sub: string; glow?: string; exclusive?: boolean }
export const SIGNS: SignStyle[] = [
  { id: 'klasik', bg: '#fff6d6', border: '#8a5a3c', title: '#3b9585', sub: '#e8794f' },
  { id: 'modern', bg: '#1f3a40', border: '#0f1f24', title: '#ffffff', sub: '#f4c95d' },
  { id: 'kayu', bg: '#c89a6a', border: '#5a3a24', title: '#3a2410', sub: '#fff1d0' },
  { id: 'neon', bg: '#111827', border: '#06b6d4', title: '#22d3ee', sub: '#f472b6', glow: 'rgba(6,182,212,0.45)' },
  { id: 'akrilik', bg: '#f8fafc', border: '#0284c7', title: '#0369a1', sub: '#0891b2' },
  { id: 'emas_elite', bg: '#1c1917', border: '#eab308', title: '#fef08a', sub: '#ca8a04', glow: 'rgba(234,179,8,0.4)' },
  { id: 'neon_sultan', bg: '#090d16', border: '#facc15', title: '#fde047', sub: '#38bdf8', glow: 'rgba(250,204,21,0.65)', exclusive: true },
  { id: 'marmer_emas', bg: '#fdfbf5', border: '#ca8a04', title: '#854d0e', sub: '#a16207', glow: 'rgba(202,138,4,0.35)', exclusive: true },
];
export const SIGN_BY_ID = Object.fromEntries(SIGNS.map((s) => [s.id, s])) as Record<string, SignStyle>;

export const FACADE_COST = 700_000;
export const SIGN_COST = 300_000;
export const RENAME_KOST_COST = 50_000;
export const DEFAULT_DECOR = { owned: [] as string[], facade: 'mint', sign: 'klasik' };

/** Tingkat bangunan: tampilan luar naik kelas dan membawa efek kecil pada daya tarik dan kepuasan. */
export interface BuildingTier { id: 'sederhana' | 'nyaman' | 'premium'; cost: number; level: number; appeal: number; prospect: number; sat: number }
export const BUILDING_TIERS: BuildingTier[] = [
  { id: 'sederhana', cost: 0, level: 1, appeal: 0, prospect: 1, sat: 0 },
  { id: 'nyaman', cost: 18_000_000, level: 5, appeal: 1, prospect: 1.05, sat: 0.8 },
  { id: 'premium', cost: 45_000_000, level: 9, appeal: 2.5, prospect: 1.12, sat: 1.6 },
];

/** Tema kamar (wallpaper dan sprei): penghuni dengan sifat yang cocok lebih puas. */
export interface RoomTheme { id: string; wall: string; accent: string; likes: string[]; exclusive?: boolean }
export const ROOM_THEMES: RoomTheme[] = [
  { id: 'polos', wall: '#fbf7ee', accent: '#8ab6a9', likes: ['rapi', 'pendiam'] },
  { id: 'hangat', wall: '#f8e4cd', accent: '#e8794f', likes: ['ramah', 'boros'] },
  { id: 'laut', wall: '#e3eff8', accent: '#4d8eb8', likes: ['pendiam', 'hemat'] },
  { id: 'hijau', wall: '#e5f1df', accent: '#5aa469', likes: ['religius', 'rapi'] },
  { id: 'ungu', wall: '#ece4f4', accent: '#8e6bbf', likes: ['nokturnal', 'ramah'] },
  { id: 'japandi', wall: '#f2eadc', accent: '#9c6644', likes: ['rapi', 'pendiam', 'hemat', 'religius'], exclusive: true },
  { id: 'suite_hotel', wall: '#e6ecf5', accent: '#c59b27', likes: ['ramah', 'boros', 'rapi', 'nokturnal'], exclusive: true },
  { id: 'gaming_rgb', wall: '#201b3a', accent: '#a855f7', likes: ['nokturnal', 'boros', 'ramah', 'pendiam'], exclusive: true },
  { id: 'villa_bali', wall: '#f5ead6', accent: '#2d8a68', likes: ['ramah', 'rapi', 'hemat', 'religius'], exclusive: true },
  { id: 'loft_industrial', wall: '#dedad2', accent: '#b45309', likes: ['rapi', 'pendiam', 'nokturnal', 'boros'], exclusive: true },
];
export const ROOM_THEME_BY_ID = Object.fromEntries(ROOM_THEMES.map((t) => [t.id, t])) as Record<string, RoomTheme>;
export const ROOM_THEME_COST = 180_000;
export const tierOf = (n: number | undefined): BuildingTier => BUILDING_TIERS[Math.max(0, Math.min(BUILDING_TIERS.length - 1, n ?? 0))]!;
