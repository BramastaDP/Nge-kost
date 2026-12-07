import type { GameDate } from './calendar';
import type { EventsState } from './events/types';
import type { RngState } from './rng';

export type Difficulty = 'mudah' | 'normal' | 'sulit';
export type GameMode = 'cerita' | 'bebas';
export type CityId = 'bandung' | 'yogyakarta' | 'jakarta' | 'surabaya';
export type RoomType = 'putra' | 'putri' | 'campur';
export type Gender = 'L' | 'P';
export type PlayerGender = 'ibu' | 'bapak';
export type RegionId =
  | 'jawa' | 'sunda' | 'batak' | 'minang' | 'betawi'
  | 'bugis' | 'manado' | 'bali' | 'papua' | 'madura';
export type OccupationId =
  | 'mahasiswa' | 'karyawan' | 'pekerja_pabrik' | 'freelancer'
  | 'ojol' | 'guru_honorer' | 'perawat';
export type Religion = 'islam' | 'kristen' | 'katolik' | 'hindu' | 'buddha' | 'konghucu';
export type LeaveReason =
  | 'lulus' | 'pindah_kerja' | 'menikah' | 'pulang_kampung'
  | 'tidak_betah' | 'diusir' | 'kabur' | 'pindah_saingan';

export type TraitId =
  | 'rapi' | 'jorok' | 'pendiam' | 'ramah' | 'tukang_ghibah'
  | 'hemat' | 'boros' | 'pemarah' | 'religius' | 'nokturnal';
export type HabitId =
  | 'bangun_siang' | 'masak_di_kamar' | 'bawa_tamu' | 'kucing_diam_diam'
  | 'merokok' | 'main_gitar_malam' | 'kerja_online' | 'musik_keras';
export type ScheduleId =
  | 'kuliah_pagi' | 'kuliah_siang' | 'kantor' | 'shift_pagi' | 'shift_malam'
  | 'ojol' | 'wfh' | 'guru' | 'nokturnal';
/** Keberadaan penghuni di satu bagian hari. */
export type SlotStatus = 'home' | 'out' | 'sleep';
/** 0 pagi (05-11), 1 siang (11-15), 2 sore (15-19), 3 malam (19-05). */
export type DaySlot = 0 | 1 | 2 | 3;

export interface Room {
  id: string;
  name: string;
  floor: number;
  sizeM2: number;
  type: RoomType;
  rent: number; // Rupiah per bulan (harga pasang)
  cleanliness: number; // 0-100
  condition: number; // 0-100
  bathroom: 'dalam' | 'luar';
  facilities: string[];
  tenantId: string | null;
  /** Kamar bersebelahan (selantai) dan atas/bawah; dipakai untuk kebisingan. */
  neighbors: string[];
  kwhMonth: number; // pemakaian listrik bulan berjalan
  kwhLast: number; // bulan lalu
  waterMonth: number; // pemakaian air (m³) bulan berjalan
  waterLast: number; // bulan lalu
  /** Renovasi yang sedang berjalan; kamar tidak bisa disewakan sampai selesai. */
  renovation: { id: string; untilDay: number } | null;
  /** Sudah dicat ulang (1× per kamar agar tidak bisa di-spam terus-menerus). */
  painted?: boolean;
  /** Tema kamar (wallpaper/sprei) dari `ROOM_THEMES`; kosong = polos. */
  theme?: string;
}

export interface Property {
  id: string;
  name: string;
  city: string;
  district: string;
  ageYears: number;
  rooms: Room[];
  /** Fasilitas bersama yang sudah dibangun (id dari `data/common.ts`). */
  common: string[];
  /** Level fasilitas bersama (kosong = level 1). */
  commonLevel?: Record<string, number>;
  /** Tingkat bangunan (0 sederhana, 1 nyaman, 2 premium); kosong = 0. */
  tier?: number;
}

export interface Memory {
  date: GameDate;
  kind: string;
  weight: number; // + baik, - buruk
}

/** Sifat tetap seorang calon/penghuni. */
export interface TenantProfile {
  name: string;
  gender: Gender;
  age: number;
  region: RegionId;
  religion: Religion;
  occupation: OccupationId;
  monthlyIncome: number;
  budget: number; // maksimal sewa yang mau dibayar
  payReliability: number; // 0-1
  plannedStayMonths: number;
  traits: TraitId[];
  patience: number; // 0-100
  compliance: number; // 0-100, kepatuhan aturan
  sociability: number; // 0-100
  habits: HabitId[];
  schedule: ScheduleId;
  kwhBase: number; // kWh/hari rata-rata
}

export interface Tenant extends TenantProfile {
  id: string;
  roomId: string | null;
  rent: number; // sewa yang disepakati
  deposit: number;
  cash: number;
  incomeDay: number; // tanggal uang masuk
  dueDay: number; // tanggal jatuh tempo sewa (1-28)
  satisfaction: number; // 0-100
  moveIn: GameDate;
  leaveOn: GameDate | null;
  leaveReason: LeaveReason | null;
  status: 'tinggal' | 'pamit' | 'pindah';
  memories: Memory[];
  /** Kebiasaan tersembunyi yang sudah ketahuan. */
  revealedHabits: HabitId[];
  stress: number; // 0-100
  health: number; // 0-100
  sickUntil: GameDate | null;
  /** Uang masuk yang telat (kiriman ortu / gaji belum cair). */
  pendingIncome: { amount: number; on: GameDate } | null;
  noiseHeard: number; // 0-100, kebisingan dari tetangga (dihaluskan)
  record: { onTime: number; late: number; violations: number; complaints: number };
  /** Pemberitahuan kenaikan sewa: berlaku pada tanggal `on`. */
  rentNotice: { rent: number; on: GameDate } | null;
  /** Hari berjalan saat sewa terakhir dinaikkan (atau saat masuk). */
  lastRaiseDay: number;
  /** Pelanggaran aturan yang belum ditegur: id aturan. */
  openViolations: RuleId[];
  /** Hari berjalan batas perlindungan Surat Kontrak Emas (penghuni sangat betah & patuh bayar). */
  goldenLeaseUntilDay?: number;
}

export interface Invoice {
  id: string;
  tenantId: string;
  roomId: string;
  period: string; // YYYY-MM
  amount: number;
  paid: number;
  due: GameDate;
  payOn: GameDate; // kapan penghuni berencana bayar
  status: 'open' | 'paid' | 'hapus';
  notified: boolean;
  /** Berapa kali ditunda pemain (dibatasi). */
  deferrals?: number;
  /** Sudah diberi keringanan (hanya sekali). */
  relieved?: boolean;
  /** Hari berjalan terakhir pemain bernegosiasi (jeda antar-negosiasi). */
  lastNegotiationDay?: number;
}

export type ReliabilityHint = 'baik' | 'sedang' | 'ragu';

/** Hasil menyaring calon penghuni (tanya-tanya, minta KTP dan referensi). */
export interface ProspectScreen {
  traits: TraitId[];
  habits: HabitId[];
  reliability: ReliabilityHint;
}

export interface Prospect {
  id: string;
  profile: TenantProfile;
  roomId: string;
  offer: number;
  expires: GameDate;
  /** Saluran pemasaran yang mendatangkannya (kosong = datang sendiri). */
  source?: string;
  screened?: ProspectScreen;
}

export type RuleId = 'tamu' | 'jam_malam' | 'rokok' | 'hewan' | 'masak';
export type RuleSet = Record<RuleId, string>;

export interface Campaign {
  id: string;
  channel: string;
  /** Hari berjalan saat berakhir. */
  untilDay: number;
}

/** Hubungan dua penghuni. Kunci = `idA|idB` (id terurut). */
export interface Relation {
  a: string;
  b: string;
  /** -100 musuh bebuyutan … +100 sahabat. */
  affinity: number;
}

export interface Community {
  /** Hari berjalan saat tiap acara bersama terakhir diadakan. */
  lastHeld: Record<string, number>;
}

export type MarketRegime = 'normal' | 'boom' | 'resesi';

/** Kondisi pasar kost di kawasan: bergerak pelan dan berganti rezim. */
export interface Market {
  /** Pengali harga sewa pasar (≈1). */
  rentIndex: number;
  /** Pengali minat mencari kost (≈1). */
  demandIndex: number;
  regime: MarketRegime;
  regimeUntilDay: number;
  history: { period: string; rentIndex: number; regime: MarketRegime }[];
}

export type RivalStrategy = 'murah' | 'seimbang' | 'mewah';

export interface Rival {
  id: string;
  name: string;
  owner: string;
  rooms: number;
  strategy: RivalStrategy;
  /** 0-100: kamar, fasilitas, perawatan. */
  quality: number;
  /** Rata-rata sewa per kamar (Rupiah). */
  rent: number;
  reputation: number;
  /** 0-1. */
  occupancy: number;
  promoUntilDay: number;
}

export type LoanKind = 'bank' | 'koperasi' | 'pinjol';

export interface Loan {
  id: string;
  kind: LoanKind;
  principal: number;
  /** Sisa pokok. */
  remaining: number;
  /** Bunga per bulan (pecahan). */
  rate: number;
  termMonths: number;
  monthsLeft: number;
  installment: number;
  startDay: number;
  /** Cicilan berturut-turut yang terlewat. */
  missed: number;
}

export type BuildingKind = 'kontrakan' | 'cabang' | 'laundry' | 'minimarket' | 'kafe' | 'angkringan' | 'burjo' | 'fotokopi' | 'rental_motor' | 'homestay';

/** Lahan milik pemain di peta, dengan bangunan bila sudah dibangun. */
/** Pesaing usaha kavling (lihat systems/competition.ts). */
export interface BizRival {
  id: string;
  name: string;
  /** Kekuatan dasar 20-60. */
  strength: number;
  sinceDay: number;
  promoUntilDay?: number;
}

export interface Holding {
  id: string;
  lotId: string;
  boughtDay: number;
  paid: number;
  building: BuildingKind | null;
  builtDay: number | null;
  /** Tingkat bangunan kavling (1–3). Kosong = 1. */
  level?: number;
  /** Stok/kesiapan operasional usaha kavling (0–100; kosong = 100). */
  stock?: number;
  /** Pendapatan bersih bulan lalu (Rupiah). */
  lastIncome: number;
  /** Pesaing di sekitar usaha ini (maks. 3). */
  rivals?: BizRival[];
  /** Promo usaha berjalan sampai hari ke-N. */
  promoUntilDay?: number;
}

/** Cuplikan keadaan kost pada satu hari. */
export interface DigestDay {
  day: number;
  cash: number;
  netWorth: number;
  occupied: number;
  rooms: number;
  reputation: number;
  satisfaction: number;
}

/** Kost cabang di kota lain (dihitung abstrak: pendapatan bulanan bersih, tanpa penghuni terpisah). */
export interface Branch {
  cityId: CityId;
  openedDay: number;
  /** Manajer cabang (digaji tiap bulan); tanpa manajer cabang hanya berjalan 60%. */
  manager?: boolean;
  /** Tingkat renovasi 0-3 (menambah pendapatan). */
  level?: number;
  /** Modal yang dibayar saat membuka (Rupiah, sebelum inflasi nilai buku). */
  paid: number;
  /** Harga dasar kota saat dibuka (tanpa inflasi); dasar nilai buku & biaya renovasi. Kosong = harga lama. */
  base?: number;
  /** Pendapatan bersih bulan lalu (Rupiah). */
  lastIncome: number;
  /** Operasional pondok: kamar, penghuni, dan calon penghuni sungguhan (dibuat otomatis pada hari pertama cabang berjalan). */
  ops?: BranchOps;
}

export type BranchRoomKind = 'bilik' | 'ac' | 'paviliun';

export interface BranchRoom {
  id: string;
  name: string;
  kind: BranchRoomKind;
  /** Harga sewa per bulan yang dipasang pemain. */
  rent: number;
  /** Kebersihan 0-100. */
  cleanliness: number;
  tenantId: string | null;
}

export interface BranchTenant {
  id: string;
  name: string;
  gender: Gender;
  occupation: OccupationId;
  roomId: string;
  /** Batas sewa yang sanggup dibayar. */
  budget: number;
  sinceDay: number;
  /** Lama tinggal yang direncanakan (bulan). */
  stayMonths: number;
  /** Kepuasan 0-100. */
  mood: number;
  /** Jumlah bulan menunggak berturut-turut. */
  arrears: number;
  /** Tahap cerita penghuni (0 = belum ada, 1 = tengah jalan, 2 = menjelang akhir). */
  arc?: number;
}

export interface BranchProspect {
  id: string;
  name: string;
  gender: Gender;
  occupation: OccupationId;
  budget: number;
  /** Jenis kamar yang dicari (kosong = bebas). */
  wants?: BranchRoomKind;
  /** Rencana lama tinggal (bulan) bila diterima. */
  stayMonths: number;
  expiresDay: number;
}

export interface BranchOps {
  rooms: BranchRoom[];
  tenants: BranchTenant[];
  prospects: BranchProspect[];
  /** Reputasi pondok 0-100. */
  reputation: number;
  seq: number;
  /** Hari terakhir tiap kegiatan pondok dilakukan (untuk jeda). */
  activityDay?: Record<string, number>;
  /** Laporan bulan lalu. */
  report?: { revenue: number; cost: number; occupied: number; moveIns: number; moveOuts: number };
  /** Mantan penghuni yang berkesan (lulus/pindah kerja); kadang mampir menjenguk pondok. */
  alumni?: { name: string; why: 'lulus' | 'kerja'; leftDay: number }[];
  /** Bulan berturut-turut pondok 'teladan' (terisi ≥ 7 dan kepuasan rata-rata ≥ 60). */
  streak?: number;
  /** Hitung masuk/keluar bulan berjalan. */
  moveIns?: number;
  moveOuts?: number;
}

export interface WarungState {
  /** 0 = belum dibangun. */
  level: number;
  /** Laba bersih bulan lalu. */
  lastProfit: number;
  /** Stok barang dagangan warung (0–100; kosong = 100). */
  stock?: number;
}

export type AutomationKey = 'autoSupply' | 'autoWarung' | 'autoBusinesses' | 'autoCare' | 'autoCollect';

export interface AutomationState {
  /** Auto isi ulang Token, Galon, dan Gas saat stok < 25%. */
  autoSupply?: boolean;
  /** Auto restok dagangan Warung Kost saat stok < 30%. */
  autoWarung?: boolean;
  /** Auto restok & jaga operasional semua usaha kavling (laundry, minimarket, kafe, kontrakan, cabang) saat < 30%. */
  autoBusinesses?: boolean;
  /** Auto rawat & perbaiki kamar saat kebersihan/kondisi < 50%. */
  autoCare?: boolean;
  /** Auto tagih sewa otomatis begitu tagihan jatuh tempo. */
  autoCollect?: boolean;
}

export interface DecorPreset {
  name: string;
  facade: string;
  sign: string;
  roomTheme?: string;
}

export interface DecorState {
  owned: string[];
  facade: string;
  sign: string;
  /** Warna cat dinding yang sudah pernah dibeli (ganti kembali gratis). */
  ownedFacades?: string[];
  /** Gaya papan nama yang sudah pernah dibeli (ganti kembali gratis). */
  ownedSigns?: string[];
  /** Tema kamar yang sudah pernah dibeli (pasang kembali gratis di kamar mana saja). */
  ownedThemes?: string[];
  /** Lencana eksklusif Juragan Sultan dari Toko Berlian. */
  supporterBadge?: boolean;
  /** Bingkai & nama berkilau emas di HUD, profil, dan papan peringkat. */
  goldenFrame?: boolean;
  /** Slot simpanan preset tema kost terbuka (maks. 3 slot). */
  presetsUnlocked?: boolean;
  /** Preset tema tersimpan (cat + papan nama + tema kamar). */
  presets?: (DecorPreset | null)[];
}

export type JournalKind = 'penghuni' | 'keuangan' | 'bangunan' | 'cerita' | 'prestasi';

export interface JournalEntry {
  id: string;
  date: GameDate;
  kind: JournalKind;
  textKey: string;
  params: Record<string, string | number>;
}

export interface JournalState {
  entries: JournalEntry[];
}

export interface AchievementsState {
  /** achievementId -> tanggal terbuka. */
  unlocked: Record<string, GameDate>;
}

export interface StoryCompletion {
  ending: string;
  date: GameDate;
}

export interface StoriesState {
  completed: Record<string, StoryCompletion>;
}

export type JuraganStyleId = 'perintis' | 'pelindung_anak_kost' | 'juragan_tegas' | 'pebisnis_ulung' | 'juragan_rakyat';

/** Proyek pembangunan yang dikerjakan tukang: kamar atau lantai baru jadi setelah `untilDay`. */
export interface ConstructionProject {
  id: string;
  kind: 'room' | 'floor';
  /** Lantai kamar (kind room) atau nomor lantai baru (kind floor). */
  floor: number;
  bathroom: 'luar' | 'dalam';
  startDay: number;
  untilDay: number;
}

/** Misi musiman: berlaku selama satu musim (mis. tahun ajaran baru); kemajuan dihitung dari penghitung tindakan sejak mulai. */
export interface SeasonalMission {
  key: string;
  season: string;
  stat: string;
  goal: number;
  baseline: number;
  cash: number;
  xp: number;
  claimed: boolean;
}

export type StaffRole = 'kebersihan' | 'tukang' | 'satpam' | 'pengelola';

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  /** 0,6 – 1,4: kecakapan, mengalikan efek perannya. */
  skill: number;
  /** Gaji bulanan yang disepakati. */
  wage: number;
  hiredDay: number;
  /** 0-100; di bawah 25 ia berpikir untuk berhenti. */
  loyalty: number;
  /** Hari berjalan terakhir dilatih. */
  lastTrainedDay?: number;
  /** Tahun terakhir menerima (atau melewatkan) THR. */
  lastThrYear?: number;
}

export type SupplyKind = 'token' | 'galon' | 'gas';

export interface SuppliesState {
  token: number;
  galon: number;
  gas: number;
  warned: Record<SupplyKind, boolean>;
}

export type LandmarkProjectId = 'bioskop' | 'jembatan' | 'embung' | 'taman' | 'futsal' | 'yayasan' | 'klinik' | 'menara';

export interface WorldState {
  unlockedNorth: boolean;
  /** Proyek landmark kota yang sudah diakuisisi / direvitalisasi pemain. */
  landmarks?: Partial<Record<LandmarkProjectId, boolean>>;
  /** Hari terakhir pemain mengambil momen acak kota di peta (maks. 1× per hari permainan). */
  lastMomentDay?: number;
  /** Hari terakhir pemain menyumbang Dana Kampung (jeda antar sumbangan). */
  lastDonateDay?: number;
  /** Hari permainan sampai hujan abu Merapi reda (tampilan peta Yogyakarta). */
  abuUntilDay?: number;
  /** Reputasi lingkungan (kepercayaan warga RT) 0-100. */
  rtRep?: number;
  /** Tahun terakhir hadiah festival kota diambil, per festival. */
  festivalClaims?: Record<string, number>;
  /** Slot proyek tukang permanen tambahan dari Toko Berlian (maks. 2). */
  extraBuilderSlots?: number;
  /** Kacamata Detektif permanen: calon penghuni otomatis tersaring penuh saat datang. */
  autoScreen?: boolean;
  /** Asisten Pintar permanen: auto-supply (<35%) & auto-rawat (<65%) dengan diskon operasional 15%. */
  smartAssist?: boolean;
}

export type MonthlyMissionKind = 'profit' | 'avg_sat' | 'clean_rooms' | 'care_actions' | 'occupancy';

export interface LigaRival { name: string; /** Pertumbuhan akhir musim (pecahan, mis. 0,12 = +12%). */ finalGain: number }

export interface LigaSeasonResult { season: number; rank: number; gain: number; reward: number }

/** Liga Juragan: musim 90 hari. Peringkat berdasarkan pertumbuhan kekayaan bersih (persen) dibanding juragan lain. */
export interface LigaState {
  season: number;
  startDay: number;
  startNW: number;
  rivals: LigaRival[];
  history: LigaSeasonResult[];
}

/** Seri misi bercerita: rantai langkah yang dikerjakan berurutan. */
export interface SeriesState {
  /** Indeks seri yang sedang berjalan (0-based); sama dengan jumlah seri bila semua selesai. */
  index: number;
  /** Langkah yang sedang dikerjakan di seri ini. */
  step: number;
  /** Nilai penghitung tindakan saat langkah ini dimulai. */
  baseline: number;
  /** Jumlah seri yang sudah tuntas. */
  done: number;
}

export interface DailyMissionItem {
  id: string;
  /** Penghitung tindakan (state.stats) yang dipantau. */
  stat: string;
  goal: number;
  baseline: number;
  cash: number;
  xp: number;
  claimed: boolean;
}

/** Tiga misi kecil yang berganti tiap hari permainan; menyelesaikan ketiganya memberi bonus. */
export interface DailyMissions {
  day: number;
  items: DailyMissionItem[];
  bonusClaimed: boolean;
}

export interface MonthlyMission {
  period: string;
  kind: MonthlyMissionKind;
  goal: number;
  baseline: number;
  cash: number;
  xp: number;
  claimed: boolean;
}

export interface StaffCandidate {
  id: string;
  name: string;
  role: StaffRole;
  skill: number;
  wage: number;
}

export interface Review {
  date: GameDate;
  name: string;
  stars: number; // 1-5
  /** Kunci i18n teks ulasan. */
  textKey: string;
}

export interface Message {
  id: string;
  date: GameDate;
  from: string;
  kind: 'info' | 'prospect' | 'tenant' | 'bill' | 'event';
  textKey: string;
  params: Record<string, string | number>;
  read: boolean;
  ref?: { type: 'prospect' | 'invoice' | 'tenant' | 'event'; id: string };
}

export interface LedgerEntry {
  date: GameDate;
  period: string;
  kind: 'income' | 'expense';
  category: string;
  amount: number;
  note?: string;
}

export interface MonthlyReport {
  period: string;
  income: Record<string, number>;
  expense: Record<string, number>;
  totalIncome: number;
  totalExpense: number;
  net: number;
  occupancyPct: number;
  cashEnd: number;
}

/** Rekaman untuk verifikasi skor oleh server; ikut tersimpan di save agar tetap sah setelah dimuat ulang. */
export interface ReplayData {
  /** Sidik jari mesin saat rekaman dibuat (ENGINE_REV). */
  rev?: string;
  options: unknown;
  actions: { day: number; cmd: unknown }[];
}

export interface GameState {
  version: number;
  /** Harga kamar ikut naik otomatis setelah upgrade (kosong/true = aktif). */
  autoRent?: boolean;
  /** Pengaturan otomasi usaha & operasional harian juragan. */
  automation?: AutomationState;
  meta: {
    seed: string;
    difficulty: Difficulty;
    mode: GameMode;
    cityId: CityId;
    startDate: GameDate;
  };
  rng: RngState;
  clock: { date: GameDate; elapsedDays: number };
  player: { name: string; gender: PlayerGender };
  finance: {
    cash: number;
    ledger: LedgerEntry[];
    reports: MonthlyReport[];
    accum: { occupiedRoomDays: number; roomDays: number };
    /** Total modal yang ditanam di kost (kamar, lantai, perabot, fasilitas, warung); sebagian dihitung sebagai aset kekayaan. Kosong = 0. */
    capex?: number;
  };
  properties: Property[];
  tenants: Record<string, Tenant>;
  invoices: Invoice[];
  prospects: Prospect[];
  inbox: Message[];
  reputation: number; // 0-100
  rules: RuleSet;
  campaigns: Campaign[];
  /** Pendaftaran ditutup: tak ada calon baru datang (mis. kamar sudah penuh). Kosong/false = dibuka. */
  registrationClosed?: boolean;
  reviews: Review[];
  relations: Record<string, Relation>;
  community: Community;
  staff: Staff[];
  staffCandidates: StaffCandidate[];
  market: Market;
  rivals: Rival[];
  loans: Loan[];
  /** Skor kredit 0-100. */
  credit: number;
  holdings: Holding[];
  /** Kost cabang di kota lain yang sudah dibuka. */
  branches: Branch[];
  /** Rekam harian ringkas (maks. 120 hari) untuk ringkasan mingguan. */
  digest: DigestDay[];
  /** Jenjang karier juragan menuju tujuan akhir permainan. */
  career: { tier: number; reached: Record<string, number> };
  progress: { xp: number };
  /** Penghitung tindakan pemain untuk misi. */
  stats: Record<string, number>;
  liga?: LigaState | null;
  missions: { claimed: string[]; monthly: MonthlyMission | null; weekly: MonthlyMission | null; seasonal?: SeasonalMission | null; daily?: DailyMissions | null; series?: SeriesState | null; challengesClaimed?: string[] };
  /** Proyek pembangunan yang sedang berjalan (maks. sebanyak kapasitas tukang). */
  projects: ConstructionProject[];
  supplies: SuppliesState;
  world: WorldState;
  warung: WarungState;
  decor: DecorState;
  journal: JournalState;
  achievements: AchievementsState;
  stories: StoriesState;
  events: EventsState;
  counters: { nextId: number };
  /** Saldo Berlian (💎) yang diperoleh dari misi dan bisa ditukar di Toko Berlian. */
  diamonds?: number;
  /** Rekaman replay (opsional); null/absen = skor tidak bisa diverifikasi. */
  replay?: ReplayData | null;
}
