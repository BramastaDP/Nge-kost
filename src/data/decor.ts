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
}

export const DECOR_ITEMS: DecorItem[] = [
  { id: 'poster_aturan', icon: '📜', cost: 150_000, appeal: 0, sat: 0 },
  { id: 'pot_tanaman', icon: '🪴', cost: 350_000, appeal: 1, sat: 0.7 },
  { id: 'lampu_taman', icon: '🏮', cost: 900_000, appeal: 1, sat: 0.3, security: 0.9 },
  { id: 'mural', icon: '🎨', cost: 1_500_000, appeal: 1.5, sat: 0.5 },
];

export const DECOR_BY_ID = Object.fromEntries(DECOR_ITEMS.map((d) => [d.id, d])) as Record<string, DecorItem>;

export interface Facade { id: string; wall: string; dark: string }
export const FACADES: Facade[] = [
  { id: 'mint', wall: '#b9e6da', dark: '#1f7a70' },
  { id: 'krem', wall: '#f0e2c0', dark: '#8a6a3a' },
  { id: 'biru', wall: '#bcd7ee', dark: '#2f5f8f' },
  { id: 'bata', wall: '#e3b4a0', dark: '#8a4a38' },
  { id: 'kuning', wall: '#f4e08a', dark: '#9a7a1a' },
];
export const FACADE_BY_ID = Object.fromEntries(FACADES.map((f) => [f.id, f])) as Record<string, Facade>;

export interface SignStyle { id: string; bg: string; border: string; title: string; sub: string }
export const SIGNS: SignStyle[] = [
  { id: 'klasik', bg: '#fff6d6', border: '#8a5a3c', title: '#3b9585', sub: '#e8794f' },
  { id: 'modern', bg: '#1f3a40', border: '#0f1f24', title: '#ffffff', sub: '#f4c95d' },
  { id: 'kayu', bg: '#c89a6a', border: '#5a3a24', title: '#3a2410', sub: '#fff1d0' },
];
export const SIGN_BY_ID = Object.fromEntries(SIGNS.map((s) => [s.id, s])) as Record<string, SignStyle>;

export const FACADE_COST = 700_000;
export const SIGN_COST = 300_000;
export const DEFAULT_DECOR = { owned: [] as string[], facade: 'mint', sign: 'klasik' };
