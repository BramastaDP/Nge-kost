import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms } from '../src/engine/helpers';
import { basicBundle } from '../src/systems/facilities';
import { expectedProspectsPerDay, roomsForProspect } from '../src/systems/prospects';
import { priceMood, marketRentFor, satisfactionFactors } from '../src/systems/wellbeing';
import { game } from './helpers';

describe('paket perabot dasar dan harga sewa', () => {
  it('paket memuat semua peningkatan murah tanpa pengerjaan yang belum dimiliki dan total biayanya benar', () => {
    const g = game();
    const room = allRooms(g)[0]!;
    room.facilities = ['kasur'];
    const b = basicBundle(g, room);
    expect(b.ups.length).toBeGreaterThanOrEqual(2);
    expect(b.ups.every((u) => u.days === 0)).toBe(true);
    g.finance.cash = 50_000_000;
    const before = g.finance.cash;
    for (const u of b.ups) expect(applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: u.id }).ok, u.id).toBe(true);
    expect(before - g.finance.cash).toBe(b.total);
    expect(basicBundle(g, room).ups).toHaveLength(0);
  });

  it('priceMood sama dengan faktor harga di kepuasan penghuni', () => {
    expect(priceMood(1)).toBe(0);
    expect(priceMood(0.9)).toBeCloseTo(3);
    expect(priceMood(0.8)).toBeCloseTo(6);
    expect(priceMood(2)).toBe(-18);
    expect(priceMood(0.1)).toBe(10);
    const g = game();
    for (let i = 0; i < 20; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); }
    const t = Object.values(g.tenants).find((x) => x.roomId)!;
    const room = allRooms(g).find((r) => r.id === t.roomId)!;
    const ratio = t.rent / marketRentFor(g, room.sizeM2, room.bathroom === 'dalam', room.facilities);
    const f = satisfactionFactors(g, t).factors.find((x) => x.key === 'sat.price')!;
    expect(f.value).toBeCloseTo(priceMood(ratio, t.traits.includes('hemat')));
  });
});

describe('pendaftaran dan penempatan calon', () => {
  it('tutup pendaftaran menghentikan calon baru; perkiraan per hari 0 saat ditutup', () => {
    const g = game({ seed: 'reg-1' });
    expect(expectedProspectsPerDay(g)).toBeGreaterThan(0);
    expect(applyCommand(g, { type: 'set_registration', closed: true }).ok).toBe(true);
    expect(expectedProspectsPerDay(g)).toBe(0);
    g.prospects = [];
    for (let i = 0; i < 60; i++) advanceDay(g);
    expect(g.prospects).toHaveLength(0);
    applyCommand(g, { type: 'set_registration', closed: false });
    for (let i = 0; i < 60; i++) { advanceDay(g); if (g.prospects.length) break; }
    expect(g.prospects.length).toBeGreaterThan(0);
  });

  it('calon bisa ditempatkan di kamar kosong lain yang cocok; kamar tak cocok atau terisi ditolak', () => {
    const g = game({ seed: 'reg-2' });
    for (let i = 0; i < 40 && g.prospects.length === 0; i++) advanceDay(g);
    const p = g.prospects[0]!;
    const opts = roomsForProspect(g, p);
    expect(opts.some((r) => r.id === p.roomId)).toBe(true);
    const alt = opts.find((r) => r.id !== p.roomId);
    if (alt) {
      expect(applyCommand(g, { type: 'accept_prospect', id: p.id, roomId: alt.id }).ok).toBe(true);
      expect(alt.tenantId).not.toBeNull();
    } else {
      expect(applyCommand(g, { type: 'accept_prospect', id: p.id }).ok).toBe(true);
    }
    expect(applyCommand(g, { type: 'accept_prospect', id: 'tidak-ada' })).toMatchObject({ ok: false, error: 'err.prospect_gone' });
  });
});

import { MISSION_GO, MISSIONS } from '../src/systems/progress';
describe('misi: tombol pintas', () => {
  it('tiap misi punya entri pintas dan tujuannya layar yang dikenal', () => {
    const known = new Set(['calon', 'iklan', 'acara', 'toko', 'hias', 'karyawan', 'ringkasan', 'reputasi', 'penghuni', 'warung', 'peringkat', 'investasi']);
    for (const m of MISSIONS) {
      expect(m.id in MISSION_GO, m.id).toBe(true);
      const go = MISSION_GO[m.id];
      if (go) expect(known.has(go), `${m.id} → ${go}`).toBe(true);
    }
  });
});

import { decodeSaveCode, encodeSaveCode } from '../src/save/code';
import { SoundEngine } from '../src/ui/audio';
import { SEASON_IDS, seasonEffects, seasonProspectMult } from '../src/data/calendar';
import { hasKey } from '../src/i18n';

describe('kode simpan, volume, dan musim', () => {
  it('kode simpan bolak-balik menghasilkan keadaan yang sama; kode rusak ditolak dengan pesan jelas', async () => {
    const g = game({ seed: 'code-1' });
    for (let i = 0; i < 30; i++) advanceDay(g);
    const code = await encodeSaveCode(g);
    expect(code.startsWith('NK1:')).toBe(true);
    expect(code.length).toBeLessThan(JSON.stringify(g).length); // terkompresi
    const back = await decodeSaveCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `); // spasi/baris baru diabaikan
    expect(back.clock.elapsedDays).toBe(30);
    expect(JSON.stringify(back)).toBe(JSON.stringify(g));
    await expect(decodeSaveCode('halo')).rejects.toThrow('tidak dikenali');
    await expect(decodeSaveCode(code.slice(0, 40))).rejects.toThrow();
  });

  it('volume efek dan suasana tersimpan, dibatasi 0..1, dan aman di Node', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const a = new SoundEngine(st);
    expect(a.getSfxVolume()).toBe(1);
    a.setSfxVolume(0.4); a.setAmbienceVolume(5);
    expect(a.getSfxVolume()).toBe(0.4);
    expect(a.getAmbienceVolume()).toBe(1);
    const b = new SoundEngine(st);
    expect(b.getSfxVolume()).toBe(0.4);
    expect(() => b.play('coin')).not.toThrow();
    mem.set('nge-kost:sfxvol', 'abc');
    expect(new SoundEngine(st).getSfxVolume()).toBe(1);
  });

  it('tiap musim punya nama dan deskripsi; pengali calon dari seasonEffects sama dengan seasonProspectMult', () => {
    for (const id of SEASON_IDS) { expect(hasKey(`season.${id}`), id).toBe(true); expect(hasKey(`seasondesc.${id}`), id).toBe(true); }
    for (let d = 1; d <= 28; d++) for (const m of [1, 3, 6, 8, 12]) {
      const date = { y: 2026, m, d };
      expect(seasonProspectMult(date)).toBeCloseTo(seasonEffects(date).reduce((x, e) => x * e.prospect, 1));
    }
  });
});

import { createNewGame } from '../src/engine/newGame';
import { netWorth } from '../src/systems/invest';
describe('pemain baru dan modal kost', () => {
  it('calon pertama datang paling lambat hari ke-5 di banyak seed (tak ada yang menunggu lama)', () => {
    for (let i = 0; i < 80; i++) {
      const g = createNewGame({ seed: `ob-${i}`, playerName: 'X', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'bebas' });
      let first = -1;
      for (let d = 1; d <= 6 && first < 0; d++) { advanceDay(g); if (g.prospects.length) first = d; }
      expect(first, `seed ob-${i}`).toBeGreaterThan(0);
      expect(first).toBeLessThanOrEqual(5);
    }
  });

  it('modal yang ditanam di kamar dan perabot dihitung sebagai aset kekayaan (hanya susut 25%)', () => {
    const g = game({ seed: 'capex-1' });
    g.finance.cash = 100_000_000; g.progress.xp = 99999;
    const before = netWorth(g);
    const room = allRooms(g)[0]!;
    room.facilities = ['kasur'];
    const b = basicBundle(g, room);
    for (const u of b.ups) applyCommand(g, { type: 'buy_upgrade', roomId: room.id, upgrade: u.id });
    const spent = b.total;
    expect(spent).toBeGreaterThan(0);
    expect(g.finance.capex).toBe(spent);
    expect(before - netWorth(g)).toBeCloseTo(spent * 0.25, -2);
  });
});

import { diagnostics, installErrorLog, logError, readErrors } from '../src/ui/errorLog';
describe('log galat dan info masalah', () => {
  it('menyimpan paling banyak 20 galat terakhir dan menyusun info masalah tanpa data pribadi', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    for (let i = 0; i < 30; i++) logError(st, `galat ${i}`, 'x.ts:1');
    const list = readErrors(st);
    expect(list).toHaveLength(20);
    expect(list.at(-1)!.msg).toBe('galat 29');
    const g = game({ seed: 'diag' });
    const text = diagnostics(st, g, { Kecepatan: '1×' });
    expect(text).toContain('simpanan v');
    expect(text).toContain('galat 29');
    expect(text).toContain('Kecepatan: 1×');
    expect(text).not.toContain(g.player.name);
    expect(() => installErrorLog(null)).not.toThrow();
    mem.set('nge-kost:errors', '{rusak');
    expect(readErrors(st)).toEqual([]);
  });
});

import { endingSummary, reachedLegend } from '../src/systems/career';
describe('layar tamat', () => {
  it('muncul hanya setelah Juragan Legenda tercapai dan ringkasannya benar', () => {
    const g = game({ seed: 'end-1' });
    expect(reachedLegend(g)).toBe(false);
    g.career.reached['legenda'] = 900;
    g.clock.elapsedDays = 800;
    expect(reachedLegend(g)).toBe(true);
    const s = endingSummary(g);
    expect(s.days).toBe(800);
    expect(s.years).toBe(2);
    expect(s.rooms).toBe(allRooms(g).length);
    expect(s.level).toBeGreaterThanOrEqual(1);
  });
});

import { clearFinished, countInTab, inTab, isActionable, isFinished } from '../src/systems/inbox';
describe('kotak pesan terorganisir', () => {
  it('tab memilah pesan menurut jenis dan status; "perlu tindakan" hanya yang menunggu keputusan', () => {
    const g = game({ seed: 'inbox-1' });
    for (let i = 0; i < 80; i++) advanceDay(g);
    expect(g.inbox.length).toBeGreaterThan(5);
    for (const m of g.inbox) {
      expect(inTab(g, m, 'semua')).toBe(true);
      if (isActionable(g, m)) expect(isFinished(g, m)).toBe(false);
      if (m.kind === 'tenant') expect(inTab(g, m, 'penghuni')).toBe(true);
      if (m.kind === 'bill') expect(inTab(g, m, 'uang')).toBe(true);
    }
    const sum = (['penghuni', 'uang', 'info'] as const).reduce((a, tab) => a + countInTab(g, tab), 0);
    expect(sum).toBeLessThanOrEqual(g.inbox.length);
  });

  it('bersihkan hanya membuang pesan yang sudah dibaca dan selesai; yang menunggu tindakan atau belum dibaca tetap', () => {
    const g = game({ seed: 'inbox-2' });
    for (let i = 0; i < 80; i++) advanceDay(g);
    const finished = g.inbox.filter((m) => isFinished(g, m));
    const pending = g.inbox.filter((m) => isActionable(g, m));
    expect(finished.length).toBeGreaterThan(0);
    for (const m of g.inbox) m.read = false;
    expect(clearFinished(g)).toBe(0); // belum ada yang dibaca: tak ada yang dibuang
    applyCommand(g, { type: 'read_all' });
    const before = g.inbox.length;
    expect(applyCommand(g, { type: 'clear_done_messages' }).ok).toBe(true);
    expect(g.inbox.length).toBe(before - finished.length);
    expect(g.inbox.every((m) => !isFinished(g, m))).toBe(true);
    for (const m of pending) expect(g.inbox.includes(m)).toBe(true);
    expect(applyCommand(g, { type: 'clear_done_messages' })).toMatchObject({ ok: false });
  });
});

import { collectionsOverview, daysToNextIncome } from '../src/systems/billing';
describe('penagihan lebih cepat dan transparan', () => {
  it('janji bayar tak lebih dari 10 hari setelah jatuh tempo; ikhtisar konsisten dengan tagihan terbuka', () => {
    const g = game({ seed: 'collect-1' });
    let maxDelay = 0;
    for (let i = 0; i < 400; i++) {
      advanceDay(g);
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
      g.events.pending = [];
      for (const inv of g.invoices) maxDelay = Math.max(maxDelay, Math.round((Date.UTC(inv.payOn.y, inv.payOn.m - 1, inv.payOn.d) - Date.UTC(inv.due.y, inv.due.m - 1, inv.due.d)) / 86_400_000));
      const o = collectionsOverview(g);
      const open = g.invoices.filter((x) => x.status === 'open' && Date.UTC(x.due.y, x.due.m - 1, x.due.d) <= Date.UTC(g.clock.date.y, g.clock.date.m - 1, g.clock.date.d));
      expect(o.dueNow.length + o.promised.length).toBeLessThanOrEqual(open.length);
      for (const r of [...o.dueNow, ...o.promised, ...o.upcoming]) { expect(r.days).toBeGreaterThanOrEqual(0); expect(r.amount).toBeGreaterThan(0); }
      const next = daysToNextIncome(g);
      if (Object.values(g.tenants).some((t) => t.roomId && t.status !== 'pindah')) expect(next).not.toBeNull();
    }
    expect(maxDelay).toBeLessThanOrEqual(10);
  });
});

import { nextStarterGoal, starterGoals } from '../src/systems/progress';
describe('langkah awal', () => {
  it('berurutan, terdeteksi otomatis dari tindakan, dan hilang setelah selesai atau permainan lama', () => {
    const g = game({ seed: 'starter-1' });
    expect(nextStarterGoal(g)?.goal.id).toBe('penghuni'); // game() sudah punya penghuni? lihat bawah
    g.stats.moveIns = 1;
    expect(nextStarterGoal(g)?.goal.id).toBe('perabot');
    g.stats.upgrades = 1; g.stats.campaigns = 1;
    expect(nextStarterGoal(g)?.goal.id).toBe('misi');
    g.missions.claimed.push('isi_kamar');
    expect(starterGoals(g).every((x) => x.done)).toBe(true);
    expect(nextStarterGoal(g)).toBeNull();
    const old = game({ seed: 'starter-2' });
    old.clock.elapsedDays = 200;
    expect(nextStarterGoal(old)).toBeNull();
  });
});

import { SEASON_MISSIONS, seasonalMissionStatus } from '../src/systems/progress';
describe('misi musiman', () => {
  it('muncul saat musim bermisi, kemajuan dihitung sejak mulai, bisa diklaim sekali, dan ada teks untuk semuanya', () => {
    for (const m of SEASON_MISSIONS) { expect(hasKey(`season.${m.season}`)).toBe(true); expect(hasKey(`seasonal.${m.stat}`), m.stat).toBe(true); }
    const g = game({ seed: 'season-1' });
    // 1 Agustus 2026: tahun ajaran baru dan Agustusan sedang/akan berlangsung
    g.clock.date = { y: 2026, m: 8, d: 12 };
    advanceDay(g);
    const st = seasonalMissionStatus(g)!;
    expect(st).not.toBeNull();
    expect(st.mission.season).toBe('tahun_ajaran'); // prioritas lebih tinggi daripada Agustusan
    expect(st.done).toBe(false);
    g.stats.moveIns = (g.stats.moveIns ?? 0) + 2;
    expect(seasonalMissionStatus(g)!.done).toBe(true);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'claim_seasonal_mission' }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + st.mission.cash);
    expect(applyCommand(g, { type: 'claim_seasonal_mission' })).toMatchObject({ ok: false, error: 'err.already_claimed' });
    advanceDay(g);
    expect(seasonalMissionStatus(g)!.mission.key).toBe(st.mission.key); // tidak dibuat ulang di musim yang sama
  });
});

import { staffWalkers, STAFF_HOURS } from '../src/ui/world/trips';
import { BUILDINGS, GUARD_POST, LOTS, STAFF_SPOTS, TREES, walkerBlockedTiles } from '../src/data/world';
describe('karyawan terlihat bekerja di peta', () => {
  it('tiap peran yang direkrut punya pejalan sesuai tugasnya; tukang juga muncul saat ada proyek', () => {
    const g = game({ seed: 'staff-1' });
    expect(staffWalkers(g)).toHaveLength(0);
    for (const role of ['kebersihan', 'satpam', 'pengelola'] as const) g.staff.push({ id: `s_${role}`, name: role, role, skill: 1, wage: 1, hiredDay: 0, loyalty: 80 } as never);
    const kinds = staffWalkers(g).map((w) => w.kind).sort();
    expect(kinds).toEqual(['cleaner', 'guard', 'manager']);
    expect(staffWalkers(g).every((w) => w.who?.role === 'staff')).toBe(true);
    g.projects.push({ id: 'p', kind: 'room', floor: 1, bathroom: 'luar', startDay: 0, untilDay: 3 });
    expect(staffWalkers(g).some((w) => w.kind === 'builder')).toBe(true);
    expect(STAFF_HOURS.satpam).toEqual([[0, 24]]);
    expect(staffWalkers(g).find((w) => w.kind === 'cleaner')!.from).not.toEqual(staffWalkers(g).find((w) => w.kind === 'cleaner')!.to);
  });

  it('pos satpam dan tempat kerja berada di petak yang kosong: tak menimpa bangunan, lahan, atau pohon', () => {
    const inRect = (r: { x: number; y: number; w: number; d: number }, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d;
    const tiles: [string, number, number][] = [
      ['pos', GUARD_POST.x + 0.5, GUARD_POST.y + 0.5],
      ['satpam', ...STAFF_SPOTS.satpam], ['pengelola', ...STAFF_SPOTS.pengelola], ['tukang', ...STAFF_SPOTS.tukang], ['bahan', ...STAFF_SPOTS.bahan],
    ];
    for (const [name, x, y] of tiles) {
      expect(BUILDINGS.some((b) => inRect(b, x, y)), `${name} di dalam bangunan`).toBe(false);
      expect(LOTS.some((l) => inRect(l, x, y)), `${name} di dalam lahan`).toBe(false);
      expect(TREES.some(([tx, ty]) => Math.floor(x) === tx && Math.floor(y) === ty), `${name} di pohon`).toBe(false);
    }
    expect(walkerBlockedTiles().has(`${GUARD_POST.x},${GUARD_POST.y}`)).toBe(true);
    for (const [x, y] of STAFF_SPOTS.sapu) expect(BUILDINGS.some((b) => inRect(b, x, y)), 'sapu').toBe(false);
  });
});

import { staffEffects } from '../src/systems/staff';
describe('efek karyawan berangka', () => {
  it('angka efek sama dengan rumus simulasi: kebersihan naik 1,3×kecakapan per hari dan biaya perbaikan turun 40%×kecakapan', () => {
    const g = game({ seed: 'eff-1' });
    const base = game({ seed: 'eff-1' }); // salinan tanpa karyawan: selisihnya = efek karyawan
    for (const x of [g, base]) allRooms(x)[0]!.cleanliness = 50;
    g.staff.push({ id: 's1', name: 'Sri', role: 'kebersihan', skill: 1.2, wage: 1, hiredDay: 0, loyalty: 80 } as never);
    advanceDay(g); advanceDay(base);
    const diff = allRooms(g)[0]!.cleanliness - allRooms(base)[0]!.cleanliness;
    expect(diff).toBeCloseTo(1.3 * 1.2, 1);
    expect(staffEffects('kebersihan', 1.2)[0]!.params['n']).toBe('1,6');
    expect(staffEffects('tukang', 1)[0]!.params['pct']).toBe(40);
    expect(staffEffects('pengelola', 1)[1]!.params['pct']).toBe(40);
    for (const role of ['kebersihan', 'tukang', 'satpam', 'pengelola'] as const) for (const e of staffEffects(role, 1)) expect(hasKey(e.key), e.key).toBe(true);
  });
});

import { careLabel, roomsNeedingCare } from '../src/ui/world/labels';
import { kostFootprint } from '../src/ui/world/KostBuilding';
describe('penanda kamar butuh perawatan', () => {
  it('muncul hanya bila ada kamar kotor/rusak parah, menghitung jumlahnya, dan bisa diketuk', () => {
    const g = game({ seed: 'care-1' });
    for (const r of allRooms(g)) { r.condition = 90; r.cleanliness = 90; }
    expect(roomsNeedingCare(g)).toBe(0);
    expect(careLabel(g, kostFootprint(g))).toBeNull();
    allRooms(g)[0]!.condition = 30;
    allRooms(g)[1]!.cleanliness = 20;
    expect(roomsNeedingCare(g)).toBe(2);
    const l = careLabel(g, kostFootprint(g))!;
    expect(l.action).toBe('fasilitas');
    expect(l.text).toContain('2');
  });
});

import { decorEffects, themeSatisfaction } from '../src/systems/decor';
import { BUILDING_TIERS, FACADES, ROOM_THEMES } from '../src/data/decor';
import { LEVEL_XP } from '../src/data/progress';
describe('tingkat bangunan, tema kamar, dan fasad bermotif', () => {
  it('naik tingkat butuh level dan kas, menaikkan daya tarik/minat calon/kepuasan, dan berhenti di tingkat tertinggi', () => {
    const g = game({ seed: 'tier-1' });
    g.finance.cash = 200_000_000;
    expect(applyCommand(g, { type: 'upgrade_building' })).toMatchObject({ ok: false, error: 'err.need_level' });
    g.progress.xp = LEVEL_XP[BUILDING_TIERS[1]!.level - 1]!;
    const before = decorEffects(g);
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'upgrade_building' }).ok).toBe(true);
    expect(g.properties[0]!.tier).toBe(1);
    expect(cash - g.finance.cash).toBeGreaterThan(0);
    const after = decorEffects(g);
    expect(after.appeal).toBeGreaterThan(before.appeal);
    expect(after.prospectMult).toBeGreaterThan(before.prospectMult);
    expect(after.sat).toBeGreaterThan(before.sat);
    expect(g.finance.capex).toBeGreaterThan(0); // dihitung sebagai aset
    g.progress.xp = LEVEL_XP[BUILDING_TIERS[2]!.level - 1]!;
    expect(applyCommand(g, { type: 'upgrade_building' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'upgrade_building' })).toMatchObject({ ok: false, error: 'err.max_tier' });
  });

  it('tema kamar: berbayar, tak bisa dipasang dua kali, dan bonus kepuasan lebih besar bila sifat cocok', () => {
    const g = game({ seed: 'theme-1' });
    g.finance.cash = 10_000_000;
    const room = allRooms(g)[0]!;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'hangat' }).ok).toBe(true);
    expect(cash - g.finance.cash).toBeGreaterThan(0);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'hangat' })).toMatchObject({ ok: false });
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'tak-ada' })).toMatchObject({ ok: false, error: 'err.bad_decor' });
    expect(themeSatisfaction(room, ['ramah'])).toBeCloseTo(2.4);
    expect(themeSatisfaction(room, ['pemarah'])).toBeCloseTo(0.8);
    expect(themeSatisfaction({}, ['ramah'])).toBe(0);
    expect(themeSatisfaction({ theme: 'polos' }, ['rapi'])).toBe(0);
    for (const th of ROOM_THEMES) expect(hasKey(`theme.${th.id}`), th.id).toBe(true);
  });

  it('fasad bermotif punya warna, motif yang dikenal, dan teks; tingkat punya teks', () => {
    for (const f of FACADES.filter((x) => x.pattern)) expect(['garis', 'bata', 'kayu']).toContain(f.pattern);
    expect(FACADES.filter((x) => x.pattern).length).toBeGreaterThanOrEqual(3);
    for (const tr of BUILDING_TIERS) expect(hasKey(`tier.${tr.id}`), tr.id).toBe(true);
  });
});
