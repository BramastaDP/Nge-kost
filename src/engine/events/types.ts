import type { SeasonId } from '../../data/calendar';
import type {
  Gender, HabitId, LeaveReason, OccupationId, RegionId, Religion, RoomType, RuleId, TraitId,
} from '../types';

export type EventCategory =
  | 'perbaikan' | 'alam' | 'sosial' | 'penghuni' | 'keamanan' | 'ekonomi' | 'musiman' | 'langka';

export const EVENT_CATEGORIES: EventCategory[] = [
  'perbaikan', 'alam', 'sosial', 'penghuni', 'keamanan', 'ekonomi', 'musiman', 'langka',
];

/** Syarat kondisi dunia. Semua yang diisi harus terpenuhi (AND). */
export interface WorldCond {
  months?: number[];
  season?: SeasonId | SeasonId[]; // salah satu cocok
  weekend?: boolean;
  minTenants?: number;
  maxTenants?: number;
  minOccupancy?: number; // 0..1
  maxOccupancy?: number;
  minVacant?: number;
  minCash?: number;
  maxCash?: number;
  minRep?: number;
  maxRep?: number;
  minDay?: number; // hari berjalan sejak mulai
  flag?: string; // bendera harus aktif
  noFlag?: string; // bendera tidak boleh aktif
  roomCondBelow?: number; // ada kamar dengan kondisi < nilai
  roomCleanBelow?: number; // ada kamar dengan kebersihan < nilai
  kostType?: RoomType;
  hasUnpaid?: boolean; // ada tagihan telat
  rule?: { id: RuleId; minLevel?: 0 | 1 | 2; maxLevel?: 0 | 1 | 2 };
  minRooms?: number;
  unlockedNorth?: boolean;
  lowSupply?: boolean;
  minStaff?: number;
  /** Minimum kamar terisi dengan kamar mandi luar (untuk kejadian antre/rebutan KM bersama). */
  minSharedBathroom?: number;
}

/** Syarat penghuni (subjek atau pihak lain). */
export interface TenantCond {
  trait?: TraitId;
  noTrait?: TraitId;
  habit?: HabitId;
  occupation?: OccupationId[];
  religion?: Religion[];
  region?: RegionId[];
  gender?: Gender;
  minSat?: number;
  maxSat?: number;
  minStress?: number;
  maxCash?: number;
  minLivedMonths?: number;
  maxLivedMonths?: number;
  minAge?: number;
  maxAge?: number;
  maxReliability?: number;
  minReliability?: number;
  sick?: boolean;
  overdue?: boolean; // punya tagihan telat
}

/** Syarat kamar. */
export interface RoomCond {
  condBelow?: number;
  cleanBelow?: number;
  occupied?: boolean;
  floor?: number;
  bathroom?: 'dalam' | 'luar';
  facility?: string;
}

export type Who = 'subject' | 'other' | 'all' | 'neighbors';

export type Effect =
  /** Uang kas kost (+ masuk / − keluar); otomatis dikali inflasi. */
  | { t: 'money'; v: number }
  | { t: 'rep'; v: number }
  | { t: 'sat'; to: Who; v: number }
  | { t: 'stress'; to: Who; v: number }
  /** Tambah memori ke penghuni; memengaruhi kedekatan jangka panjang. */
  | { t: 'bond'; to: Who; v: number; kind: string }
  /** Ubah kamar subjek ('subject') atau semua kamar ('all'). v>0 pada kondisi = perbaikan. */
  | { t: 'room'; to: 'subject' | 'all'; field: 'condition' | 'cleanliness'; v: number }
  | { t: 'tenantCash'; to: 'subject' | 'other'; v: number }
  | { t: 'sick'; to: Who; days: number }
  /** Penghuni subjek pamit (give notice). */
  | { t: 'leave'; to: 'subject' | 'other'; reason: LeaveReason }
  | { t: 'evict'; to: 'subject' | 'other' }
  /** Pasang bendera dunia selama `days` hari (-1 = permanen). */
  | { t: 'flag'; key: string; days: number }
  | { t: 'clearFlag'; key: string }
  /** Jadwalkan kejadian lanjutan (id harus bertanda `chain: true`). */
  | { t: 'chain'; id: string; days: number }
  /** Janji memperbaiki kamar subjek dalam `days` hari; ingkar = hubungan memburuk. */
  | { t: 'promise'; days: number }
  | { t: 'habit'; to: 'subject' | 'other'; habit: HabitId }
  /** Hubungan antar penghuni subjek dan pihak lain berubah (M5 membuatnya jadi graf). */
  | { t: 'rift'; v: number }
  /** Pindahkan penghuni ke kamar kosong yang cocok (diutamakan yang jauh dari pihak lain). Tak berbuat apa-apa bila tak ada. */
  | { t: 'relocate'; to: 'subject' | 'other' }
  /** Penghuni subjek melunasi tagihan sewa yang sudah jatuh tempo (uang masuk lewat tagihan, bukan uang baru). */
  | { t: 'settle'; to: 'subject' }
  /** Pinjaman nyata dari bank (mis. KUR): kas masuk sekarang, cicilan dipotong otomatis tiap bulan lewat sistem pinjaman. */
  | { t: 'loan'; v: number; months: number; rate: number };

export interface Outcome {
  /** Bobot peluang (default 1). */
  w?: number;
  /** Teks hasil yang ditampilkan ke pemain. */
  result: string;
  fx: Effect[];
}

export interface Choice {
  label: string;
  /** Biaya langsung (Rupiah, sebelum inflasi). Pilihan dimatikan bila kas tidak cukup. */
  cost?: number;
  outcomes: Outcome[];
}

export interface EventDef {
  id: string;
  cat: EventCategory;
  /** Bobot dasar (kira-kira 1–10). */
  weight: number;
  /** Hari minimum sebelum boleh muncul lagi (default 45). */
  cooldown?: number;
  /** Hanya sekali seumur permainan. */
  once?: boolean;
  /** Hanya dipicu lewat efek `chain`, tidak pernah muncul acak. */
  chain?: boolean;
  /** Berapa hari menunggu jawaban sebelum dianggap diabaikan (default 3). */
  expire?: number;
  world?: WorldCond;
  subject?: {
    tenant?: TenantCond | true;
    room?: RoomCond;
    other?: TenantCond | true;
    otherRoom?: RoomCond;
    neighbor?: boolean;
    /** Hubungan subjek dengan pihak lain harus berada di rentang ini (-100..100). Butuh `other` atau `neighbor`. */
    relation?: { min?: number; max?: number };
  };
  /** Pengali bobot bila syarat terpenuhi. */
  boost?: { world?: WorldCond; tenant?: TenantCond; mult: number }[];
  /** Pengirim pesan: 'subject' (default), 'other', 'system', atau nama tetap. */
  from?: 'subject' | 'other' | 'system' | string;
  /**
   * Teks pembuka. Placeholder: {name} {room} {other} {bu} {sorry} {kost}, dan {x|rp} untuk uang.
   */
  text: string;
  choices: Choice[];
  /** Akibat bila dibiarkan (tidak dijawab sampai kedaluwarsa). */
  ignore: Outcome;
}

/** Bentuk setelah didaftarkan: semua teks sudah jadi kunci i18n. */
export interface RegisteredEvent extends EventDef {
  textKey: string;
  choiceKeys: { label: string; outcomes: string[] }[];
  ignoreKey: string;
}

export interface PendingEvent {
  id: string;
  defId: string;
  subjectId?: string;
  otherId?: string;
  roomId?: string;
  expiresDay: number;
  msgId: string;
}

export interface QueuedEvent {
  defId: string;
  day: number;
  subjectId?: string;
  otherId?: string;
  roomId?: string;
}

export interface PromiseRec {
  id: string;
  tenantId: string;
  roomId: string;
  dueDay: number;
}

export interface EventsState {
  cooldowns: Record<string, number>; // defId -> hari berjalan saat boleh lagi
  seen: Record<string, number>; // defId -> berapa kali muncul
  flags: Record<string, number>; // key -> hari berjalan saat habis (-1 = permanen)
  queue: QueuedEvent[];
  pending: PendingEvent[];
  promises: PromiseRec[];
  history: { defId: string; day: number; choice: number; cat: EventCategory }[];
}

export const emptyEvents = (): EventsState => ({
  cooldowns: {}, seen: {}, flags: {}, queue: [], pending: [], promises: [], history: [],
});
