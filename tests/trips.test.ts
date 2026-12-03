import { describe, expect, it } from 'vitest';
import { BUILDINGS, buildGrid } from '../src/data/world';
import { DESTINATIONS, TRIP_OFFSET, TripManager, kostDoor, TRIP_SPEED, destinationOf, moodOf, planTrip, tripBlocked } from '../src/ui/world/trips';
import { doorTile, findPath, simplifyPath, walkable } from '../src/ui/world/pathfind';
import { crowdAt, inHours } from '../src/ui/world/crowd';
import { onceStatus, presentNow } from '../src/ui/world/walkers';
import { createNewGame } from '../src/engine/newGame';
import { advanceDay } from '../src/engine/game';
import { applyCommand } from '../src/engine/commands';
import { kostFootprint } from '../src/ui/world/KostBuilding';
import { hasKey } from '../src/i18n';

const grid = buildGrid();
const blocked = tripBlocked();

describe('mencari jalur', () => {
  it('jalur dari pintu kost ke setiap tujuan ada, hanya melewati petak yang boleh diinjak', () => {
    const door = kostDoor({ x: 11, y: 9, w: 3, d: 2 });
    for (const list of Object.values(DESTINATIONS)) for (const id of list) {
      const b = BUILDINGS.find((x) => x.id === id)!;
      const dt = doorTile(grid, blocked, b)!;
      expect(dt, id).not.toBeNull();
      const p = findPath(grid, blocked, door, dt);
      expect(p, id).not.toBeNull();
      for (const [x, y] of p!) expect(walkable(grid, blocked, x, y), `${id} (${x},${y})`).toBe(true);
      expect(p![0]).toEqual(door);
      expect(p!.at(-1)).toEqual(dt);
    }
  });

  it('lebih suka trotoar daripada memotong jalan, tapi tetap bisa menyeberang bila perlu', () => {
    const dt = doorTile(grid, blocked, BUILDINGS.find((b) => b.id === 'kampus')!)!;
    const p = findPath(grid, blocked, kostDoor({ x: 11, y: 9, w: 3, d: 2 }), dt)!;
    const roadTiles = p.filter(([x, y]) => grid[y]![x] === '#' || grid[y]![x] === 'b').length;
    expect(roadTiles).toBeLessThanOrEqual(14); // menyeberang dan sesekali menyisih ke jalan untuk melewati pohon/halte, tidak menyusuri jalan
  });

  it('tidak ada jalur menuju petak terblokir atau air', () => {
    expect(findPath(grid, blocked, [13, 11], [12, 28])).toBeNull(); // kanal
    expect(findPath(grid, blocked, [13, 11], [25, 10])).toBeNull(); // tugu (bangunan)
  });

  it('jalur diringkas menjadi ruas lurus berurutan dan tersambung', () => {
    const p = findPath(grid, blocked, kostDoor({ x: 11, y: 9, w: 3, d: 2 }), doorTile(grid, blocked, BUILDINGS.find((b) => b.id === 'mrt')!)!)!;
    const pts = simplifyPath(p);
    expect(pts.length).toBeLessThan(p.length);
    for (let i = 0; i < pts.length - 1; i++) expect(pts[i]![0] === pts[i + 1]![0] || pts[i]![1] === pts[i + 1]![1]).toBe(true);
  });
});

describe('rencana perjalanan', () => {
  const who = { id: 't1', name: 'Ani', female: true, hijab: true, mood: 'ok' as const };
  it('ruas berurutan tanpa jeda dan kecepatan wajar', () => {
    const mrtDoor = doorTile(grid, blocked, BUILDINGS.find((b) => b.id === 'mrt')!)!;
    const segs = planTrip({ id: 'a', who, shirt: '#fff', from: kostDoor({ x: 11, y: 9, w: 3, d: 2 }), to: mrtDoor, startMs: 1000, after: 'vanish', grid, blocked })!;
    expect(segs.length).toBeGreaterThanOrEqual(1);
    let t = 1000;
    for (const s of segs) {
      expect(s.once!.startMs).toBeCloseTo(t, 3);
      const len = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
      expect(len / s.dur).toBeCloseTo(TRIP_SPEED, 3);
      t += s.dur * 1000;
    }
    expect(segs.at(-1)!.once!.after).toBe('vanish');
    expect(segs.slice(0, -1).every((s) => s.once!.after === 'vanish')).toBe(true);
  });

  it('sekali jalan: belum mulai tersembunyi, bergerak, lalu hilang atau tetap berdiri di tujuan', () => {
    const segsB = planTrip({ id: 'b', who, shirt: '#fff', from: [13, 11], to: [15, 11], startMs: 500, after: 'stay', grid, blocked })!;
    const seg = segsB[segsB.length - 1]!;
    expect(onceStatus(seg!, seg!.once!.startMs - 100)).toBeNull();
    const start = seg!.once!.startMs;
    const mid = onceStatus(seg!, start + seg!.dur * 500)!;
    expect(mid.moving).toBe(true);
    const end = onceStatus(seg!, start + seg!.dur * 1000 + 50)!;
    expect(end).toMatchObject({ x: seg!.to[0], y: seg!.to[1], moving: false });
    const vanish = { ...seg!, once: { startMs: start, after: 'vanish' as const } };
    expect(onceStatus(vanish, start + seg!.dur * 1000 + 50)).toBeNull();
  });

  it('tujuan tiap pekerjaan nyata, deterministik, dan bangunannya ada', () => {
    for (const [occ, list] of Object.entries(DESTINATIONS)) for (const id of list) expect(BUILDINGS.some((b) => b.id === id), `${occ}->${id}`).toBe(true);
    expect(destinationOf('mahasiswa', 'x')).toBe('kampus');
    expect(destinationOf('karyawan', 'abc')).toBe(destinationOf('karyawan', 'abc'));
    expect(moodOf({ satisfaction: 80 })).toBe('ok');
    expect(moodOf({ satisfaction: 50 })).toBe('meh');
    expect(moodOf({ satisfaction: 20 })).toBe('bad');
  });
});

describe('pengatur perjalanan penghuni', () => {
  it('penghuni yang jadwalnya berganti ke "keluar" berjalan ke tujuan, lalu pulang saat jadwalnya berganti ke "di kost"', () => {
    const g = createNewGame({ seed: 'TRIP', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'bebas', cityId: 'jakarta' });
    for (let i = 0; i < 60; i++) { advanceDay(g); for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id }); }
    const tn = Object.values(g.tenants).find((t) => t.status === 'tinggal' && ['kantor', 'kuliah_pagi', 'shift_pagi', 'guru'].includes(t.schedule))!;
    expect(tn).toBeTruthy();
    // hari kerja: pagi hari (jam 6) keluar, sore hari pulang
    while (g.clock.date.m && new Date(Date.UTC(g.clock.date.y, g.clock.date.m - 1, g.clock.date.d)).getUTCDay() % 6 === 0) advanceDay(g);
    const fp = kostFootprint(g);
    const door = kostDoor(fp);
    const tm = new TripManager();
    tm.sync(g, 20, door, 0); // malam: di kost (keadaan awal tanpa perjalanan)
    expect(tm.trips).toHaveLength(0);
    const changedOut = tm.sync(g, 6.5, door, 1000);
    expect(changedOut).toBe(true);
    const out = tm.trips.filter((t) => t.tenantId === tn.id);
    expect(out).toHaveLength(1);
    expect(out[0]!.segments[0]!.from).toEqual([door[0] + TRIP_OFFSET, door[1] + TRIP_OFFSET]);
    expect(out[0]!.segments[0]!.who!.id).toBe(tn.id);
    tm.sync(g, 6.6, door, 2000); // tidak berganti: tak ada perjalanan baru
    expect(tm.trips.filter((t) => t.tenantId === tn.id)).toHaveLength(1);
    tm.sync(g, 20, door, 1000 + 120_000); // jauh kemudian: perjalanan lama selesai & dibersihkan, penghuni pulang
    const back = tm.trips.filter((t) => t.tenantId === tn.id);
    expect(back).toHaveLength(1);
    expect(back[0]!.segments.at(-1)!.to).toEqual([door[0] + TRIP_OFFSET, door[1] + TRIP_OFFSET]);
  });
});

describe('keramaian dan jam buka', () => {
  it('ramai saat berangkat/pulang kerja, sepi larut malam', () => {
    expect(crowdAt(7.6)).toBeGreaterThan(0.8);
    expect(crowdAt(17.6)).toBeGreaterThan(0.8);
    expect(crowdAt(2)).toBeLessThan(0.2);
    expect(crowdAt(12.3)).toBeGreaterThan(crowdAt(14.5));
    for (let h = 0; h < 24; h += 0.5) { const c = crowdAt(h); expect(c).toBeGreaterThan(0); expect(c).toBeLessThanOrEqual(1); }
  });
  it('rentang jam boleh melewati tengah malam', () => {
    expect(inHours(23, [[22, 5]])).toBe(true);
    expect(inHours(3, [[22, 5]])).toBe(true);
    expect(inHours(12, [[22, 5]])).toBe(false);
    expect(inHours(9, undefined)).toBe(true);
  });
  it('pejalan statis tampil menurut keramaian; penghuni selalu tampil', () => {
    const w = { id: 'x', from: [0, 0] as [number, number], to: [1, 0] as [number, number], dur: 10, delay: 0, shirt: '#fff', crowd: 0.6 };
    expect(presentNow(w, 7.6, false)).toBe(true);
    expect(presentNow(w, 3, false)).toBe(false);
    expect(presentNow({ ...w, who: { id: 'a', name: 'A', female: false, hijab: false, mood: 'ok' } }, 3, false)).toBe(true);
    expect(presentNow({ ...w, crowd: undefined, hours: [[6, 8]] }, 7, false)).toBe(true);
    expect(presentNow({ ...w, crowd: undefined, hours: [[6, 8]] }, 9, false)).toBe(false);
    expect(hasKey('nav.penghuni')).toBe(true);
  });
});

import { officeLitPct } from '../src/ui/world/ambient';
import { juraganWalker } from '../src/ui/world/trips';
import { JURAGAN_SPOT, WALKERS } from '../src/data/world';
import { NEIGHBOR_CAP, effectsOf, influence, neighborhoodMults } from '../src/data/neighborhood';
import { floodDepth } from '../src/ui/world/seasonal';

describe('calon penghuni di peta', () => {
  it('calon yang datang berjalan dari stasiun ke depan kost dan menunggu; hilang saat tidak lagi menjadi calon', () => {
    const g = createNewGame({ seed: 'PRO', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'bebas', cityId: 'jakarta' });
    for (let i = 0; i < 200 && g.prospects.length === 0; i++) advanceDay(g);
    expect(g.prospects.length).toBeGreaterThan(0);
    const door = kostDoor(kostFootprint(g));
    const tm = new TripManager();
    expect(tm.syncProspects(g, door, 0)).toBe(true);
    const segs = tm.walkers().filter((w) => w.who?.role === 'calon');
    expect(segs.length).toBeGreaterThan(0);
    expect(segs.at(-1)!.once!.after).toBe('stay');
    expect(tm.syncProspects(g, door, 100)).toBe(false); // tak ada perubahan
    applyCommand(g, { type: 'reject_prospect', id: g.prospects[0]!.id });
    expect(tm.syncProspects(g, door, 200)).toBe(true);
    expect(tm.walkers().filter((w) => w.who?.role === 'calon').length).toBeLessThan(segs.length);
  });
});

describe('tokoh tetap, jam kantor, dan pengaruh lingkungan', () => {
  it('avatar juragan berdiri di halaman depan, bisa diketuk, dan memakai nama pemain', () => {
    const w = juraganWalker({ player: { name: 'Bu Sri', gender: 'ibu' } });
    expect(w.idle).toBe(true);
    expect(w.from).toEqual(JURAGAN_SPOT);
    expect(w.who).toMatchObject({ role: 'juragan', female: true });
    expect(w.who!.name).toContain('Bu Sri');
  });
  it('tokoh Jakarta ada: ojol menunggu, asongan, anak sekolah berseragam yang hanya masuk jam sekolah hari kerja', () => {
    const kinds = new Set(WALKERS.map((x) => x.kind));
    for (const k of ['ondel', 'pedagang', 'siswa', 'ojol', 'asongan'] as const) expect(kinds.has(k), k).toBe(true);
    const siswa = WALKERS.find((x) => x.kind === 'siswa')!;
    expect(presentNow(siswa, 6.8, false)).toBe(true);
    expect(presentNow(siswa, 10, false)).toBe(false);
    expect(presentNow(siswa, 6.8, true)).toBe(false); // akhir pekan libur
  });
  it('hujan deras mengurangi pejalan yang tampil', () => {
    const w = { id: 'x', from: [0, 0] as [number, number], to: [1, 0] as [number, number], dur: 10, delay: 0, shirt: '#fff', crowd: 0.55 };
    expect(presentNow(w, 7.6, false, 0)).toBe(true);
    expect(presentNow(w, 7.6, false, 1)).toBe(false);
  });
  it('jendela gedung kantor menyala banyak di jam kerja, sedikit larut malam dan akhir pekan', () => {
    expect(officeLitPct(11)).toBeGreaterThan(officeLitPct(19.5));
    expect(officeLitPct(19.5)).toBeGreaterThan(officeLitPct(2));
    expect(officeLitPct(11, true)).toBeLessThan(officeLitPct(11));
  });
  it('bangunan sekitar memengaruhi calon: stasiun → karyawan, kampus → mahasiswa; terbatas agar keseimbangan terjaga', () => {
    const mrt = BUILDINGS.find((b) => b.id === 'mrt')!, kampus = BUILDINGS.find((b) => b.id === 'kampus')!;
    expect(effectsOf(mrt).some((e) => e.occupation === 'karyawan' && e.pct >= 1)).toBe(true);
    expect(effectsOf(kampus).some((e) => e.occupation === 'mahasiswa')).toBe(true);
    const m = neighborhoodMults();
    for (const v of Object.values(m)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(NEIGHBOR_CAP); }
    expect(m.karyawan).toBeGreaterThan(1);
    expect(influence({ x: 11, y: 9, w: 1, d: 1 }, 20)).toBeGreaterThan(influence({ x: 35, y: 20, w: 1, d: 1 }, 20));
  });
  it('banjir lebih dalam di dekat kanal (selatan) daripada di utara', () => {
    expect(floodDepth(25)).toBeGreaterThan(floodDepth(14));
    expect(floodDepth(14)).toBeGreaterThan(floodDepth(5));
    expect(floodDepth(0)).toBe(0);
  });
  it('bangunan khas Jakarta baru ada dan punya teks', () => {
    for (const t of ['ruko', 'kolonial'] as const) { expect(BUILDINGS.some((b) => b.type === t), t).toBe(true); expect(hasKey(`world.type.${t}`)).toBe(true); expect(hasKey(`world.name.${t}`)).toBe(true); }
    expect(BUILDINGS.filter((b) => b.tin).length).toBeGreaterThanOrEqual(3);
    expect(hasKey('branch.map_soon')).toBe(true);
  });
});

import { nextPresence } from '../src/ui/world/walkers';
describe('kehadiran pejalan tanpa kedip', () => {
  it('berganti hanya di ujung jalur, bukan di tengah trotoar', () => {
    expect(nextPresence(undefined, false, 0.5)).toBe(false); // pertama kali: langsung sesuai
    expect(nextPresence(true, false, 0.5)).toBe(true); // di tengah jalur tetap tampil
    expect(nextPresence(true, false, 0.98)).toBe(false); // sampai ujung: baru menghilang
    expect(nextPresence(false, true, 0.5)).toBe(false); // belum boleh muncul di tengah
    expect(nextPresence(false, true, 0.02)).toBe(true); // muncul di ujung
    expect(nextPresence(true, true, 0.5)).toBe(true);
  });
});
