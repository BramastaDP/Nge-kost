import { OCCUPATION_BY_ID } from '../data/people';
import { DEFAULT_RULES } from '../data/rules';
import { ECONOMY, inflationFactor } from '../data/economy';
import { initialRivals } from '../data/rivals';
import { DEFAULT_DECOR } from '../data/decor';
import type { Migration } from './index';

type Obj = Record<string, unknown>;

/** v1 → v2 (M2): kepribadian, kebiasaan, jadwal, kesehatan, listrik per kamar. */
export const v1to2: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  const defaults = (occupation: string): Obj => ({
    traits: [],
    patience: 60,
    compliance: 60,
    sociability: 50,
    habits: [],
    schedule: OCCUPATION_BY_ID[occupation as keyof typeof OCCUPATION_BY_ID]?.schedules[0]?.[0] ?? 'kantor',
    kwhBase: 3.2,
  });

  for (const t of Object.values((state.tenants ?? {}) as Record<string, Obj>)) {
    Object.assign(t, {
      ...defaults(String(t.occupation)),
      revealedHabits: [],
      stress: 30,
      health: 100,
      sickUntil: null,
      pendingIncome: null,
      noiseHeard: 0,
      record: { onTime: 0, late: 0, violations: 0, complaints: 0 },
      ...t,
    });
  }
  for (const p of (state.prospects ?? []) as Obj[]) {
    const profile = p.profile as Obj;
    Object.assign(profile, { ...defaults(String(profile.occupation)), ...profile });
  }
  for (const prop of (state.properties ?? []) as Obj[]) {
    const rooms = (prop.rooms ?? []) as { floor: number; id: string; neighbors?: string[]; kwhMonth?: number; kwhLast?: number }[];
    const byFloor = new Map<number, typeof rooms>();
    for (const r of rooms) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), r]);
    for (const r of rooms) {
      const row = byFloor.get(r.floor) ?? [];
      const i = row.indexOf(r);
      const n = new Set<string>();
      if (row[i - 1]) n.add(row[i - 1]!.id);
      if (row[i + 1]) n.add(row[i + 1]!.id);
      for (const df of [-1, 1]) {
        const other = byFloor.get(r.floor + df)?.[i];
        if (other) n.add(other.id);
      }
      r.neighbors ??= [...n];
      r.kwhMonth ??= 0;
      r.kwhLast ??= 0;
    }
  }
  return state;
};

/** v2 → v3 (M3): status sistem kejadian. */
export const v2to3: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.events ??= { cooldowns: {}, seen: {}, flags: {}, queue: [], pending: [], promises: [], history: [] };
  return state;
};

/** v3 → v4 (M4): aturan kost, iklan, ulasan, kenaikan sewa, pelanggaran. */
export const v3to4: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.rules ??= { ...DEFAULT_RULES };
  state.campaigns ??= [];
  state.reviews ??= [];
  for (const t of Object.values((state.tenants ?? {}) as Record<string, Obj>)) {
    t.rentNotice ??= null;
    t.lastRaiseDay ??= -9999;
    t.openViolations ??= [];
  }
  return state;
};

/** v4 → v5 (M5): graf hubungan antar penghuni dan acara bersama. Hubungan dibentuk ulang oleh sistem sosial. */
export const v4to5: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.relations ??= {};
  state.community ??= { lastHeld: {} };
  return state;
};

/** v5 → v6 (M6): air per kamar, renovasi, fasilitas bersama, karyawan. */
export const v5to6: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.staff ??= [];
  state.staffCandidates ??= [];
  for (const prop of (state.properties ?? []) as Obj[]) {
    prop.common ??= [];
    for (const r of (prop.rooms ?? []) as Obj[]) {
      r.waterMonth ??= 0;
      r.waterLast ??= 0;
      r.renovation ??= null;
    }
  }
  return state;
};

/** v6 → v7 (M7): pasar dinamis, kost saingan, pinjaman, aset lahan. */
export const v6to7: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  const elapsed = Number(((state.clock ?? {}) as Obj).elapsedDays ?? 0);
  state.market ??= { rentIndex: 1, demandIndex: 1, regime: 'normal', regimeUntilDay: elapsed + 120, history: [] };
  state.rivals ??= initialRivals(ECONOMY.marketRent * inflationFactor(elapsed));
  state.loans ??= [];
  state.credit ??= 50;
  state.holdings ??= [];
  return state;
};

/** v7 → v8 (M8 awal): level/XP, misi, warung, hias kost. XP awal dari lama bermain agar save lama tidak mulai dari nol. */
export const v7to8: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  const elapsed = Number(((state.clock ?? {}) as Obj).elapsedDays ?? 0);
  state.progress ??= { xp: Math.min(600, Math.round(elapsed / 30) * 45) };
  state.stats ??= {};
  state.missions ??= { claimed: [] };
  state.warung ??= { level: 0, lastProfit: 0 };
  state.decor ??= { ...DEFAULT_DECOR, owned: [] };
  return state;
};

/** v8 → v9 (M8 lengkap): buku catatan, medali pencapaian, cerita jangka panjang, warisan. */
export const v8to9: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.journal ??= { entries: [] };
  state.achievements ??= { unlocked: {} };
  state.stories ??= { completed: {} };
  state.legacy ??= { generation: 1, perks: [], retired: false, record: null };
  return state;
};

/** v9 → v10 (M9): dahulu menambah skenario tantangan (fitur sudah dihapus; kolomnya dibuang di `migrate`). */
export const v9to10: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  return state;
};

/** v10 → v11 (v1.1): stok operasional, kawasan utara, misi bulanan, pelatihan & THR karyawan. */
export const v10to11: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.world ??= { unlockedNorth: false };
  state.supplies ??= { token: 100, galon: 100, gas: 100, warned: { token: false, galon: false, gas: false } };
  const missions = (state.missions ?? { claimed: [] }) as Obj;
  missions.monthly ??= null;
  state.missions = missions;
  for (const s of (state.staff ?? []) as Obj[]) {
    s.lastTrainedDay ??= -999;
    s.lastThrYear ??= 0;
  }
  return state;
};

/** v11 → v12 (v1.2): pilihan kota awal. */
export const v11to12: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  const meta = (state.meta ?? {}) as Obj;
  meta.cityId ??= 'bandung';
  state.meta = meta;
  const prop = ((state.properties ?? []) as Obj[])[0];
  if (prop && prop.city === 'Kota Contoh') prop.city = 'Bandung';
  return state;
};

/** v12 → v13: kost cabang di kota lain. */
export const v12to13: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.branches ??= [];
  return state;
};

/** v13 → v14: ringkasan harian, jenjang karier, dan cabang yang lebih dalam (manajer, renovasi). */
export const v13to14: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.digest ??= [];
  state.career ??= { tier: 0, reached: {} };
  for (const b of (state.branches ?? []) as Obj[]) { b.manager ??= false; b.level ??= 0; }
  return state;
};

/** v14 → v15: proyek pembangunan oleh tukang dan misi mingguan. */
export const v14to15: Migration = (raw) => {
  const state = structuredClone(raw) as Obj;
  state.projects ??= [];
  const missions = (state.missions ?? { claimed: [], monthly: null }) as Obj;
  missions.weekly ??= null;
  state.missions = missions;
  return state;
};
