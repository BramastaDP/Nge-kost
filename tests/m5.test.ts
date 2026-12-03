import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { applyEffect } from '../src/engine/events/effects';
import { resolveSubjects } from '../src/engine/events/runtime';
import { advanceDay, makeCtx } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import type { GameState, Tenant } from '../src/engine/types';
import { EVENT_BY_ID } from '../src/data/events';
import { GATHERINGS } from '../src/data/gatherings';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate } from '../src/save';
import {
  adjustAffinity, affinityOf, averageAffinity, chemistry, compatibility, gatheringCooldownLeft, livingRelations,
  onTenantLeft, pairKey, relationKind, relationsOf, socialFactor,
} from '../src/systems/social';
import { generateProfile, moveInTenant, roomFits } from '../src/systems/tenants';
import { satisfactionFactors } from '../src/systems/wellbeing';
import { game } from './helpers';

/** Isi kamar sampai `n` penghuni (tanpa menjalankan hari; tambah kamar uji bila kapasitas awal 2 kamar kurang). */
function fill(g: GameState, n: number): Tenant[] {
  const prop = g.properties[0]!;
  while (prop.rooms.length < Math.max(n, 4)) {
    const num = prop.rooms.length + 1;
    prop.rooms.push({
      ...prop.rooms[0]!,
      id: `room_${num}`,
      name: `Kamar ${num}`,
      floor: num <= 3 ? 1 : 2,
      tenantId: null,
      neighbors: [],
    });
  }
  const rng = makeCtx(g).rng;
  for (const room of allRooms(g)) {
    if (livingTenants(g).length >= n) break;
    if (room.tenantId) continue;
    let p = generateProfile(rng, g);
    for (let i = 0; i < 40 && !roomFits(room, p.gender); i++) p = generateProfile(rng, g);
    moveInTenant(g, rng, p, room, room.rent, { free: true });
  }
  return livingTenants(g);
}

const calm = (t: Tenant): void => { t.traits = []; t.habits = []; t.sociability = 60; };

describe('M5 — graf hubungan', () => {
  it('kunci pasangan simetris dan kimia stabil di -1..1', () => {
    expect(pairKey('ten_1', 'ten_2')).toBe(pairKey('ten_2', 'ten_1'));
    expect(chemistry('ten_1', 'ten_2')).toBe(chemistry('ten_2', 'ten_1'));
    for (let i = 0; i < 50; i++) {
      const c = chemistry(`ten_${i}`, `ten_${i + 7}`);
      expect(c).toBeGreaterThanOrEqual(-1);
      expect(c).toBeLessThanOrEqual(1);
    }
  });
  it('si rapi dan si jorok kurang cocok dibanding sesama rapi', () => {
    const g = game();
    const [a, b, c] = fill(g, 3) as [Tenant, Tenant, Tenant];
    for (const t of [a, b, c]) { calm(t); t.region = 'jawa'; t.religion = 'islam'; t.occupation = 'karyawan'; t.age = 25; }
    // chemistry hanya bergantung pada id: bandingkan pasangan dengan id yang sama
    a.traits = ['rapi']; b.traits = ['rapi'];
    const same = compatibility(g, a, b);
    b.traits = ['jorok'];
    expect(compatibility(g, a, b)).toBeLessThan(same);
    b.traits = ['pemarah'];
    expect(compatibility(g, a, b)).toBeLessThan(same);
  });
  it('hubungan terbentuk untuk pasangan penghuni dan dibuang saat salah satunya pindah', () => {
    const g = game();
    fill(g, 4);
    advanceDay(g);
    expect(livingRelations(g).length).toBe(6); // C(4,2)
    const t = livingTenants(g)[0]!;
    applyCommand(g, { type: 'evict', tenantId: t.id });
    for (let i = 0; i < 6; i++) advanceDay(g);
    expect(Object.values(g.relations).every((r) => r.a !== t.id && r.b !== t.id)).toBe(true);
  });
  it('adjustAffinity dibatasi -100..100 dan mengabaikan penghuni yang sudah pindah', () => {
    const g = game();
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    adjustAffinity(g, a.id, b.id, 500);
    expect(affinityOf(g, a.id, b.id)).toBe(100);
    adjustAffinity(g, a.id, b.id, -500);
    expect(affinityOf(g, a.id, b.id)).toBe(-100);
    b.status = 'pindah';
    adjustAffinity(g, a.id, b.id, 50);
    expect(affinityOf(g, a.id, b.id)).toBe(-100);
  });
  it('efek rift mengubah kedekatan subjek dan pihak lain (bukan lagi langsung ke kepuasan)', () => {
    const g = game();
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    adjustAffinity(g, a.id, b.id, 0);
    const before = affinityOf(g, a.id, b.id);
    const sat = a.satisfaction;
    applyEffect(g, makeCtx(g), { t: 'rift', v: -10 }, { tenantId: a.id, otherId: b.id }, 'tes');
    expect(affinityOf(g, a.id, b.id)).toBe(before - 15);
    expect(a.satisfaction).toBe(sat);
  });
  it('rift tanpa pihak lain berlaku ke tetangga kamar', () => {
    const g = game();
    fill(g, 3);
    const room = allRooms(g).find((r) => r.tenantId && r.neighbors.some((id) => allRooms(g).find((x) => x.id === id)?.tenantId))!;
    const me = g.tenants[room.tenantId!]!;
    const nb = g.tenants[allRooms(g).find((x) => room.neighbors.includes(x.id) && x.tenantId)!.tenantId!]!;
    const before = affinityOf(g, me.id, nb.id);
    applyEffect(g, makeCtx(g), { t: 'rift', v: 8 }, { tenantId: me.id, roomId: room.id }, 'tes');
    expect(affinityOf(g, me.id, nb.id)).toBeGreaterThan(before);
  });
  it('kategori hubungan', () => {
    expect(relationKind(80)).toBe('sahabat');
    expect(relationKind(20)).toBe('akrab');
    expect(relationKind(0)).toBe('biasa');
    expect(relationKind(-20)).toBe('renggang');
    expect(relationKind(-60)).toBe('musuh');
  });
});

describe('M5 — pengaruh sosial', () => {
  it('sahabat menaikkan kepuasan, musuh menurunkannya', () => {
    const g = game();
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    calm(a); calm(b);
    adjustAffinity(g, a.id, b.id, 0);
    g.relations[pairKey(a.id, b.id)]!.affinity = 70;
    const friend = socialFactor(g, a);
    g.relations[pairKey(a.id, b.id)]!.affinity = -70;
    const foe = socialFactor(g, a);
    expect(friend).toBeGreaterThan(0);
    expect(foe).toBeLessThan(0);
    expect(satisfactionFactors(g, a).factors.some((f) => f.key === 'sat.social')).toBe(true);
  });
  it('sahabat yang pindah membuat yang ditinggal sedih; musuh yang pindah bikin lega', () => {
    const g = game();
    const [a, b, c] = fill(g, 3) as [Tenant, Tenant, Tenant];
    adjustAffinity(g, a.id, b.id, 0); adjustAffinity(g, a.id, c.id, 0);
    g.relations[pairKey(a.id, b.id)]!.affinity = 80;
    g.relations[pairKey(a.id, c.id)]!.affinity = -80;
    const stressB = b.stress, satC = c.satisfaction;
    onTenantLeft(g, makeCtx(g), a);
    expect(b.stress).toBeGreaterThan(stressB);
    expect(c.satisfaction).toBeGreaterThan(satC);
  });
  it('keakraban rata-rata ikut membentuk reputasi', () => {
    const g = game();
    fill(g, 3);
    advanceDay(g);
    const rs = livingRelations(g);
    for (const r of rs) r.affinity = 80;
    expect(averageAffinity(g)).toBe(80);
  });
  it('relationsOf mengurutkan dari yang terdekat', () => {
    const g = game();
    const [a, b, c] = fill(g, 3) as [Tenant, Tenant, Tenant];
    adjustAffinity(g, a.id, b.id, 30); adjustAffinity(g, a.id, c.id, -30);
    const list = relationsOf(g, a.id);
    expect(list[0]!.affinity).toBeGreaterThanOrEqual(list.at(-1)!.affinity);
  });
});

describe('M5 — acara bersama', () => {
  it('menolak acara tak dikenal, penghuni kurang, kas kurang, dan masa tunggu', () => {
    const g = game();
    expect(applyCommand(g, { type: 'host_gathering', id: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_gathering' });
    expect(applyCommand(g, { type: 'host_gathering', id: 'arisan' })).toMatchObject({ ok: false, error: 'err.gathering_few' });
    fill(g, 5);
    g.finance.cash = 10;
    expect(applyCommand(g, { type: 'host_gathering', id: 'nonton_bareng' })).toMatchObject({ ok: false, error: 'err.no_cash' });
    g.finance.cash = 1e8;
    expect(applyCommand(g, { type: 'host_gathering', id: 'nonton_bareng' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'host_gathering', id: 'nonton_bareng' })).toMatchObject({ ok: false, error: 'err.gathering_cooldown' });
    expect(gatheringCooldownLeft(g, 'nonton_bareng')).toBeGreaterThan(0);
    for (let i = 0; i < 15; i++) advanceDay(g);
    expect(gatheringCooldownLeft(g, 'nonton_bareng')).toBe(0);
  });
  it('acara memotong kas dan mendekatkan peserta', () => {
    const g = game();
    const ts = fill(g, 5);
    for (const t of ts) { t.traits = ['ramah']; t.sociability = 100; t.sickUntil = null; }
    advanceDay(g);
    for (const r of livingRelations(g)) r.affinity = 0;
    g.finance.cash = 1e8;
    const cash = g.finance.cash;
    const r = applyCommand(g, { type: 'host_gathering', id: 'makan_bersama' });
    expect(r.ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash);
    expect(averageAffinity(g)).toBeGreaterThan(2);
    expect(hasKey(r.text!.key)).toBe(true);
  });
  it('dua musuh yang disatukan malah cekcok', () => {
    const g = game();
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    for (const t of [a, b]) { t.traits = ['ramah']; t.sociability = 100; }
    adjustAffinity(g, a.id, b.id, 0);
    g.relations[pairKey(a.id, b.id)]!.affinity = -60;
    g.finance.cash = 1e8;
    let clash = 0;
    for (let i = 0; i < 20; i++) {
      delete g.community.lastHeld.nonton_bareng;
      g.relations[pairKey(a.id, b.id)]!.affinity = -60;
      const r = applyCommand(g, { type: 'host_gathering', id: 'nonton_bareng' });
      if (r.text?.key === 'msg.gathering.cekcok') {
        clash++;
        expect(affinityOf(g, a.id, b.id)).toBeLessThan(-60);
      }
    }
    expect(clash).toBeGreaterThan(5);
  });
  it('kerja bakti membersihkan semua kamar', () => {
    const g = game();
    fill(g, 4);
    for (const t of livingTenants(g)) { t.traits = ['rapi']; t.sociability = 100; }
    for (const r of allRooms(g)) r.cleanliness = 30;
    g.finance.cash = 1e8;
    const r = applyCommand(g, { type: 'host_gathering', id: 'kerja_bakti' });
    if (r.text?.key !== 'msg.gathering.sepi') expect(allRooms(g)[0]!.cleanliness).toBeGreaterThan(30);
  });
  it('kamus lengkap untuk acara dan golongan hubungan', () => {
    for (const x of GATHERINGS) {
      expect(hasKey(`gathering.${x.id}`), x.id).toBe(true);
      expect(hasKey(`gatheringdesc.${x.id}`), x.id).toBe(true);
    }
    for (const k of ['sahabat', 'akrab', 'biasa', 'renggang', 'musuh']) expect(hasKey(`rel.${k}`), k).toBe(true);
    for (const k of ['msg.gathering.seru', 'msg.gathering.cekcok', 'msg.gathering.sepi', 'msg.rivalry', 'msg.friend_left', 'msg.friend_follow', 'msg.unhappy.social', 'sat.social', 'rep.social']) expect(hasKey(k), k).toBe(true);
  });
});

describe('M5 — pindah kamar', () => {
  it('memindahkan penghuni dan tagihan terbukanya ke kamar kosong', () => {
    const g = game();
    const t = livingTenants(g)[0]!;
    const from = allRooms(g).find((r) => r.id === t.roomId)!;
    const to = allRooms(g).find((r) => !r.tenantId && roomFits(r, t.gender))!;
    g.invoices.push({ id: 'i1', tenantId: t.id, roomId: from.id, period: '2026-01', amount: 1, paid: 0, due: g.clock.date, payOn: g.clock.date, status: 'open', notified: false });
    const sat = t.satisfaction;
    expect(applyCommand(g, { type: 'move_tenant', tenantId: t.id, roomId: to.id }).ok).toBe(true);
    expect(from.tenantId).toBeNull();
    expect(to.tenantId).toBe(t.id);
    expect(t.roomId).toBe(to.id);
    expect(g.invoices[0]!.roomId).toBe(to.id);
    expect(t.satisfaction).toBeLessThan(sat);
  });
  it('menolak kamar terisi, tak dikenal, atau tak cocok', () => {
    const g = game({ kostType: 'putri' });
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    expect(applyCommand(g, { type: 'move_tenant', tenantId: a.id, roomId: b.roomId! })).toMatchObject({ ok: false, error: 'err.room_taken' });
    expect(applyCommand(g, { type: 'move_tenant', tenantId: a.id, roomId: 'nope' })).toMatchObject({ ok: false, error: 'err.no_room' });
    const vacant = allRooms(g).find((r) => !r.tenantId)!;
    vacant.type = 'putra'; a.gender = 'P';
    expect(applyCommand(g, { type: 'move_tenant', tenantId: a.id, roomId: vacant.id })).toMatchObject({ ok: false, error: 'err.room_mismatch' });
  });
  it('efek relocate memilih kamar yang tidak bersebelahan dengan pihak lain bila bisa', () => {
    const g = game();
    const [a, b] = fill(g, 2) as [Tenant, Tenant];
    const ctx = makeCtx(g);
    applyEffect(g, ctx, { t: 'relocate', to: 'other' }, { tenantId: a.id, otherId: b.id }, 'tes');
    const ra = allRooms(g).find((r) => r.id === a.roomId)!;
    const rb = allRooms(g).find((r) => r.id === b.roomId)!;
    expect(rb.tenantId).toBe(b.id);
    expect(ra.id).not.toBe(rb.id);
    // hanya ada satu pemilik tiap kamar
    const owners = allRooms(g).filter((r) => r.tenantId).map((r) => r.tenantId);
    expect(new Set(owners).size).toBe(owners.length);
  });
});

describe('M5 — kejadian hubungan', () => {
  it('kejadian dengan syarat relasi hanya memilih pasangan yang memenuhi syarat', () => {
    const g = game();
    const ts = fill(g, 4);
    advanceDay(g);
    const def = EVENT_BY_ID.hub_cekcok_lorong!;
    const rng = makeCtx(g).rng;
    for (const r of livingRelations(g)) r.affinity = 50;
    expect(resolveSubjects(g, rng, def)).toBeNull();
    const [a, b] = ts as [Tenant, Tenant];
    g.relations[pairKey(a.id, b.id)]!.affinity = -50;
    for (let i = 0; i < 20; i++) {
      const s = resolveSubjects(g, rng, def)!;
      expect(new Set([s.tenantId, s.otherId])).toEqual(new Set([a.id, b.id]));
    }
  });
  it('kejadian hangat butuh dua penghuni yang akrab', () => {
    const g = game();
    fill(g, 4);
    advanceDay(g);
    const rng = makeCtx(g).rng;
    const def = EVENT_BY_ID.hub_kejutan_ulang_tahun!;
    for (const r of livingRelations(g)) r.affinity = -50;
    expect(resolveSubjects(g, rng, def)).toBeNull();
    for (const r of livingRelations(g)) r.affinity = 50;
    expect(resolveSubjects(g, rng, def)).not.toBeNull();
  });
  it('kejadian hubungan terdaftar dan rantai romansa punya induk', () => {
    const ids = Object.keys(EVENT_BY_ID).filter((k) => k.startsWith('hub_'));
    expect(ids.length).toBeGreaterThanOrEqual(10);
    expect(EVENT_BY_ID.hub_pacaran_putus_atau_lanjut!.chain).toBe(true);
  });
});

describe('M5 — save dan simulasi panjang', () => {
  it('migrasi v4 → v5 menambah graf hubungan dan komunitas', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete old.relations; delete old.community;
    const out = migrate({ version: 4, state: old }).state;
    expect(out.relations).toEqual({});
    expect(out.community).toEqual({ lastHeld: {} });
    for (let i = 0; i < 40; i++) advanceDay(out);
  });
  it('dua tahun: hubungan terbatas, tidak ada NaN, dan yatim terbuang', () => {
    const g = game({ seed: 'sosial-panjang' });
    for (let i = 0; i < 730; i++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    const alive = new Set(livingTenants(g).map((t) => t.id));
    for (const r of Object.values(g.relations)) {
      expect(Number.isFinite(r.affinity)).toBe(true);
      expect(Math.abs(r.affinity)).toBeLessThanOrEqual(100);
      expect(alive.has(r.a) && alive.has(r.b)).toBe(true);
    }
    expect(Object.keys(g.relations).length).toBeLessThanOrEqual(30);
  });
});
