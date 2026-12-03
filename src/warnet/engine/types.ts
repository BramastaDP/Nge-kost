export type CustomerKind = 'pelajar' | 'mahasiswa' | 'gamer' | 'bocil';
export type PackageId = 'jam' | 'begadang' | 'pelajar';
export type ItemId = 'mie' | 'esteh' | 'kopi' | 'gorengan';
export type GearKey = 'monitor' | 'pc' | 'input' | 'chair' | 'desk';
export type FacilityId = 'ac' | 'cctv' | 'genset';

export interface Station {
  id: string;
  vip: boolean;
  condition: number;   // 0-100
  cleanliness: number; // 0-100
  status: 'kosong' | 'dipakai' | 'rusak';
  customerId: string | null;
}

export interface Customer {
  id: string;
  name: string;
  kind: CustomerKind;
  game: string;
  state: 'antre' | 'main';
  stationId: string | null;
  pkg: PackageId;
  hoursLeft: number;
  hoursPlayed: number;
  waited: number;
  patience: number;
  satisfaction: number;
  rate: number;        // tarif per jam yang berlaku untuk sesi ini
  prepaid: number;     // sudah dibayar di muka (paket)
  orders: number;
  tournament?: boolean;
  regular?: boolean;
}

export interface Order { id: string; stationId: string; customerId: string; item: ItemId; age: number }

export type OpPerk = 'masak' | 'lan' | 'begadang';
export interface Op { id: string; name: string; level: number; shift: 'pagi' | 'malam'; wage: number; stamina: number; perks: OpPerk[] }

export interface Review { day: number; name: string; stars: number; text: string }

export interface Incident { id: string; type: 'kabur' | 'casing'; stationId: string; amount: number; age: number }

export type GameEvent =
  | { type: 'razia'; count: number }
  | { type: 'matilampu' }
  | { type: 'misc'; id: string };

export interface Loan { id: string; principal: number; remaining: number; daily: number; day: number }
export interface DayReport { cicilan?: number; day: number; billing: number; kantin: number; listrik: number; wifi: number; gaji: number; lain: number; profit: number; customers: number }

export interface Mission { id: string; kind: string; target: number; reward: number; claimed: boolean }

export interface Fx { k: 'coin' | 'star' | 'clean' | 'fix' | 'warn' | 'tip'; stationId?: string; text: string }
export interface Regular { name: string; kind: CustomerKind; game: string; visits: number }
export type SeasonId = 'libur' | 'ujian' | 'rilis' | 'saingan' | 'viral';
export interface Weekly { kind: string; target: number; reward: number; claimed: boolean; startDay: number }

export interface Counters {
  served: number; begadang: number; mie: number; cleaned: number; orders: number; billing: number;
}

export interface WarnetState {
  v: 1;
  rng: number;
  juragan: string;
  name: string;
  day: number;          // mulai 1
  hour: number;         // 0-23
  cash: number;
  rating: number;       // 1-5
  reviewCount: number;
  xp: number;
  tariff: number;
  vipTariff: number;
  promos: { begadang: boolean; pelajar: boolean; happy: boolean };
  gear: Record<GearKey, number>;
  wifi: number;         // 1-3
  facilities: FacilityId[];
  decor: string[];
  floor2: boolean;
  stations: Station[];
  customers: Customer[];
  orders: Order[];
  incidents: Incident[];
  stock: Record<ItemId, number>;
  autoAntar: boolean;
  ops: Op[];
  candidates: Op[];
  reviews: Review[];
  reviewStats: { puas: number; biasa: number; komplain: number };
  today: { billing: number; kantin: number; customers: number; razia: number; lain: number; occupiedHours: number };
  counters: Counters;
  missions: Mission[];
  chestClaimed: boolean;
  achievements: string[];   // id yang sudah diklaim
  stats: { totalCuan: number; mie: number; pelanggan: number; raziaLolos: number; begadang: number; trofi: number; pergi: number };
  pendingEvent: GameEvent | null;
  lastReport: DayReport | null;
  reports: DayReport[];
  lockUntil: number;    // jam absolut (day*24+hour) sampai pintu terkunci
  tournament: { day: number; game: string } | null;
  lastTournamentDay: number;
  lastRaziaDay: number;
  nextId: number;
  log: string[];
  /** Petunjuk kecepatan dari UI: dipakai untuk batas waktu pesanan. */
  speed: number;
  cleanCd: number;
  regulars: Regular[];
  season: { id: SeasonId; until: number } | null;
  news: string | null;
  weekly: Weekly | null;
  wk: { served: number; billing: number; mie: number; orders: number };
  titles: string[];
  /** Efek sesaat untuk UI (angka melayang); tidak disimpan. */
  fx: Fx[];
  evLast: Record<string, number>;
  loans: Loan[];
  /** Rekaman untuk verifikasi peringkat: benih, bonus awal, jumlah jam berjalan, dan aksi pemain per jam. */
  rp: { seed: string; bonus: number; n: number; entries: [number, unknown][]; broken: boolean };
  journal: { id: number; day: number; hour: number; text: string }[];
  journalRead: number;
  endingSeen: boolean;
}

export type Result = { ok: true } | { ok: false; err: string };
export const OK: Result = { ok: true };
export const fail = (err: string): Result => ({ ok: false, err });
