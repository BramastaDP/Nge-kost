import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import type { GameState } from '../src/engine/types';
import { DECOR_ITEMS, FACADES, SIGNS } from '../src/data/decor';
import { gateOpen, GATES, levelOf, levelProgress, LEVEL_XP, MAX_LEVEL } from '../src/data/progress';
import { WARUNG_LEVELS } from '../src/data/warung';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate } from '../src/save';
import { appealTotal, commonEffects } from '../src/systems/facilities';
import { decorEffects, decorSatisfaction } from '../src/systems/decor';
import { addXp, claimableMissions, MISSIONS, missionStatuses } from '../src/systems/progress';
import { makeCtx } from '../src/engine/game';
import { warungForecast, warungSatisfaction } from '../src/systems/warung';
import { game } from './helpers';

const lvl = (g: GameState, level: number): GameState => { g.progress.xp = LEVEL_XP[level - 1]!; return g; };
const rich = (g: GameState): GameState => { g.finance.cash = 1e9; return g; };
const bill = (g: GameState, cat: string): number => g.finance.ledger.filter((e) => e.category === cat).reduce((a, e) => a + e.amount, 0);

function nextMonth(g: GameState): void {
  let guard = 0;
  do advanceDay(g); while (g.clock.date.d !== 1 && guard++ < 40);
}

describe('Level dan XP', () => {
  it('level naik sesuai ambang dan dibatasi level tertinggi', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(LEVEL_XP[1]! - 1)).toBe(1);
    expect(levelOf(LEVEL_XP[1]!)).toBe(2);
    expect(levelOf(1e9)).toBe(MAX_LEVEL);
    const p = levelProgress(LEVEL_XP[2]! + 10);
    expect(p.level).toBe(3);
    expect(p.into).toBe(10);
    expect(p.pct).toBeGreaterThan(0);
    expect(levelProgress(1e9).pct).toBe(1);
    for (let i = 1; i < LEVEL_XP.length; i++) expect(LEVEL_XP[i]).toBeGreaterThan(LEVEL_XP[i - 1]!);
  });
  it('gerbang fitur mengikuti level', () => {
    expect(gateOpen(0, 'hias')).toBe(false);
    expect(gateOpen(LEVEL_XP[GATES.hias - 1]!, 'hias')).toBe(true);
    expect(gateOpen(LEVEL_XP[GATES.warung - 1]!, 'investasi')).toBe(false);
  });
  it('tindakan yang berhasil memberi XP, yang gagal tidak', () => {
    const g = rich(game());
    const xp = g.progress.xp;
    const r = vacantRoom(g);
    r.facilities = r.facilities.filter((f) => f !== 'meja');
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'meja' }).ok).toBe(true);
    expect(g.progress.xp).toBeGreaterThan(xp);
    expect(g.stats.upgrades).toBe(1);
    const after = g.progress.xp;
    expect(applyCommand(g, { type: 'buy_upgrade', roomId: r.id, upgrade: 'meja' }).ok).toBe(false);
    expect(g.progress.xp).toBe(after);
  });
  it('naik level memunculkan pesan; melewati gerbang menyebut fitur yang terbuka', () => {
    const g = game();
    g.progress.xp = LEVEL_XP[GATES.warung - 2]! + 1; // level 2
    addXp(g, makeCtx(g), LEVEL_XP[GATES.warung - 1]! - g.progress.xp + 1);
    const m = g.inbox.at(-1)!;
    expect(m.textKey).toBe('msg.level_up_unlock');
    expect(m.params.feature).toBe('gate.warung');
    const g2 = game();
    addXp(g2, makeCtx(g2), 1000);
    expect(g2.inbox.filter((x) => x.textKey.startsWith('msg.level_up')).length).toBeGreaterThan(2);
  });
  it('XP bulanan bertambah tiap awal bulan', () => {
    const g = game();
    const xp = g.progress.xp;
    nextMonth(g);
    expect(g.progress.xp).toBeGreaterThan(xp + 20);
  });
});

function vacantRoom(g: GameState) { return allRooms(g).find((r) => !r.tenantId)!; }

describe('Misi', () => {
  it('semua misi punya hadiah, target, dan teks', () => {
    for (const m of MISSIONS) {
      expect(m.cash).toBeGreaterThan(0);
      expect(m.xp).toBeGreaterThan(0);
      expect(hasKey(`mission.${m.id}`), m.id).toBe(true);
      expect(hasKey(`missiondesc.${m.id}`), m.id).toBe(true);
    }
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
  });
  it('misi isi kamar selesai saat semua kamar terisi; hadiah bisa diambil sekali', () => {
    const g = game();
    const before = missionStatuses(g).find((m) => m.def.id === 'isi_kamar')!;
    expect(before.done).toBe(false);
    expect(applyCommand(g, { type: 'claim_mission', id: 'isi_kamar' })).toMatchObject({ ok: false, error: 'err.mission_open' });
    // isi semua kamar
    for (const r of allRooms(g)) if (!r.tenantId) r.tenantId = 'x';
    const st = missionStatuses(g).find((m) => m.def.id === 'isi_kamar')!;
    expect(st.done).toBe(true);
    expect(claimableMissions(g)).toBeGreaterThan(0);
    const cash = g.finance.cash, xp = g.progress.xp;
    expect(applyCommand(g, { type: 'claim_mission', id: 'isi_kamar' }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + st.def.cash);
    expect(g.progress.xp).toBeGreaterThanOrEqual(xp + st.def.xp);
    expect(applyCommand(g, { type: 'claim_mission', id: 'isi_kamar' })).toMatchObject({ ok: false, error: 'err.already_claimed' });
    expect(applyCommand(g, { type: 'claim_mission', id: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_mission' });
  });
  it('kemajuan dari penghitung tindakan dan dibatasi sampai target', () => {
    const g = rich(game());
    expect(missionStatuses(g).find((m) => m.def.id === 'pasang_iklan')!.done).toBe(false);
    applyCommand(g, { type: 'start_campaign', channel: 'spanduk' });
    expect(missionStatuses(g).find((m) => m.def.id === 'pasang_iklan')!.done).toBe(true);
    for (const m of missionStatuses(g)) expect(m.value).toBeLessThanOrEqual(m.goal);
  });
  it('memberi tahu sekali saat misi tercapai', () => {
    const g = game();
    g.reputation = 70;
    advanceDay(g);
    advanceDay(g);
    const n = g.inbox.filter((m) => m.textKey === 'msg.mission_done' && m.params.mission === 'mission.rep_60').length;
    expect(n).toBe(1);
  });
});

describe('Warung', () => {
  it('terkunci sampai Level 3, lalu bisa dibangun dan ditingkatkan sampai maksimal', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'build_warung' })).toMatchObject({ ok: false, error: 'err.need_level' });
    lvl(g, GATES.warung);
    expect(applyCommand(g, { type: 'upgrade_warung' })).toMatchObject({ ok: false, error: 'err.no_warung' });
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'build_warung' }).ok).toBe(true);
    expect(g.warung.level).toBe(1);
    expect(g.finance.cash).toBeLessThan(cash);
    expect(applyCommand(g, { type: 'build_warung' })).toMatchObject({ ok: false, error: 'err.already_has' });
    expect(applyCommand(g, { type: 'upgrade_warung' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'upgrade_warung' }).ok).toBe(true);
    expect(g.warung.level).toBe(WARUNG_LEVELS.length);
    expect(applyCommand(g, { type: 'upgrade_warung' })).toMatchObject({ ok: false, error: 'err.maxed' });
  });
  it('menolak bila kas kurang', () => {
    const g = lvl(game(), GATES.warung);
    g.finance.cash = 100;
    expect(applyCommand(g, { type: 'build_warung' })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });
  it('memberi laba bulanan dan kepuasan; level lebih tinggi lebih menguntungkan', () => {
    const g = rich(lvl(game(), GATES.warung));
    applyCommand(g, { type: 'build_warung' });
    const f1 = warungForecast(g);
    expect(f1).toBeGreaterThan(0);
    nextMonth(g);
    expect(g.warung.lastProfit).toBeGreaterThan(0);
    expect(bill(g, 'warung')).toBeGreaterThan(0);
    expect(bill(g, 'bahan_warung')).toBeGreaterThan(0);
    applyCommand(g, { type: 'upgrade_warung' });
    expect(warungForecast(g)).toBeGreaterThan(f1 * 0.9);
    const [a] = livingTenants(g);
    a!.traits = [];
    const sat1 = warungSatisfaction(g, a!);
    a!.traits = ['hemat'];
    expect(warungSatisfaction(g, a!)).toBeLessThan(sat1);
    expect(sat1).toBeGreaterThan(0);
  });
  it('tanpa warung tidak ada laba maupun kepuasan', () => {
    const g = game();
    expect(warungForecast(g)).toBe(0);
    expect(warungSatisfaction(g, livingTenants(g)[0]!)).toBe(0);
  });
});

describe('Hias kost', () => {
  it('terkunci sampai Level 2; item hanya sekali', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'buy_decor', id: 'pot_tanaman' })).toMatchObject({ ok: false, error: 'err.need_level' });
    lvl(g, GATES.hias);
    expect(applyCommand(g, { type: 'buy_decor', id: 'pot_tanaman' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'buy_decor', id: 'pot_tanaman' })).toMatchObject({ ok: false, error: 'err.already_has' });
    expect(applyCommand(g, { type: 'buy_decor', id: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_decor' });
  });
  it('hiasan menambah daya tarik, kepuasan, dan pengali calon/keamanan', () => {
    const g = rich(lvl(game(), GATES.hias));
    const appeal = appealTotal(g);
    const prospect = commonEffects(g).prospectMult;
    const sec = commonEffects(g).securityMult;
    for (const d of DECOR_ITEMS) applyCommand(g, { type: 'buy_decor', id: d.id });
    expect(appealTotal(g)).toBeGreaterThan(appeal);
    expect(commonEffects(g).securityMult).toBeLessThan(sec);
    applyCommand(g, { type: 'set_sign', style: 'modern' });
    expect(commonEffects(g).prospectMult).toBeGreaterThan(prospect);
    expect(decorSatisfaction(g, livingTenants(g)[0]!)).toBeGreaterThan(0);
    expect(decorSatisfaction(g, livingTenants(g)[0]!)).toBeLessThanOrEqual(4);
    expect(decorEffects(g).appeal).toBeGreaterThan(0);
  });
  it('poster peraturan menaikkan kepatuhan semua penghuni', () => {
    const g = rich(lvl(game(), GATES.hias));
    const t = livingTenants(g)[0]!;
    t.compliance = 50;
    applyCommand(g, { type: 'buy_decor', id: 'poster_aturan' });
    expect(t.compliance).toBe(55);
  });
  it('mengganti warna cat dan papan nama berbayar, dan tak bisa memilih yang sama', () => {
    const g = rich(lvl(game(), GATES.hias));
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'set_facade', color: 'mint' })).toMatchObject({ ok: false, error: 'err.already_has' });
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' }).ok).toBe(true);
    expect(g.decor.facade).toBe('bata');
    expect(g.finance.cash).toBeLessThan(cash);
    expect(applyCommand(g, { type: 'set_facade', color: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_decor' });
    expect(applyCommand(g, { type: 'set_sign', style: 'kayu' }).ok).toBe(true);
    expect(g.decor.sign).toBe('kayu');
    expect(applyCommand(g, { type: 'set_sign', style: 'xx' })).toMatchObject({ ok: false, error: 'err.bad_decor' });
  });
  it('mengubah nama kosan berbayar dengan validasi panjang dan kata kasar', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'rename_kost', name: 'ab' })).toMatchObject({ ok: false, error: 'err.name_length' });
    expect(applyCommand(g, { type: 'rename_kost', name: 'Kost Anjing' })).toMatchObject({ ok: false, error: 'err.profanity' });
    const oldName = g.properties[0]!.name;
    expect(applyCommand(g, { type: 'rename_kost', name: oldName })).toMatchObject({ ok: false, error: 'err.already_has' });
    const cash = g.finance.cash;
    const r = applyCommand(g, { type: 'rename_kost', name: 'Kost Lavender Indah' });
    expect(r.ok).toBe(true);
    expect(g.properties[0]!.name).toBe('Kost Lavender Indah');
    expect(g.finance.cash).toBeLessThan(cash);
  });
  it('kamus lengkap untuk hiasan, warna, papan, warung, dan gerbang', () => {
    for (const d of DECOR_ITEMS) { expect(hasKey(`decoritem.${d.id}`), d.id).toBe(true); expect(hasKey(`decordesc.${d.id}`), d.id).toBe(true); }
    for (const f of FACADES) expect(hasKey(`facade.${f.id}`), f.id).toBe(true);
    for (const s of SIGNS) expect(hasKey(`sign.${s.id}`), s.id).toBe(true);
    for (let i = 1; i <= WARUNG_LEVELS.length; i++) { expect(hasKey(`warungl.${i}`)).toBe(true); expect(hasKey(`warungld.${i}`)).toBe(true); }
    for (const f of Object.keys(GATES)) expect(hasKey(`gate.${f}`), f).toBe(true);
    for (const k of ['gate.none', 'msg.level_up', 'msg.level_up_unlock', 'msg.mission_done', 'sat.warung', 'sat.decor', 'err.need_level']) expect(hasKey(k), k).toBe(true);
  });
});

describe('Gerbang investasi dan cabang', () => {
  it('beli lahan butuh Level 5, kost cabang butuh Level 8', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' })).toMatchObject({ ok: false, error: 'err.need_level' });
    lvl(g, GATES.investasi);
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'lot_belakang' }).ok).toBe(true);
    g.reputation = 80;
    const c = g.staffCandidates.find((x) => x.role === 'pengelola')!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'cabang' })).toMatchObject({ ok: false, error: 'err.need_level' });
    lvl(g, GATES.cabang);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: 'lot_belakang', kind: 'cabang' }).ok).toBe(true);
  });
});

describe('Save dan simulasi panjang', () => {
  it('migrasi v7 → v8 memberi XP awal sesuai lama bermain dan bidang baru', () => {
    const g = game();
    g.clock.elapsedDays = 400;
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    for (const k of ['progress', 'stats', 'missions', 'warung', 'decor']) delete old[k];
    const out = migrate({ version: 7, state: old }).state;
    expect(out.progress.xp).toBeGreaterThan(300);
    expect(out.progress.xp).toBeLessThanOrEqual(600);
    expect(out.stats).toEqual({});
    expect(out.missions.claimed).toEqual([]);
    expect(out.warung.level).toBe(0);
    expect(out.decor).toEqual({ owned: [], facade: 'mint', sign: 'klasik' });
    for (let i = 0; i < 40; i++) advanceDay(out);
  });
  it('dua tahun dengan klaim misi otomatis: XP naik monoton, angka sehat', () => {
    const g = game({ seed: 'm8-panjang' });
    let last = g.progress.xp;
    for (let i = 0; i < 730; i++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
      for (const m of missionStatuses(g)) if (m.done && !m.claimed) applyCommand(g, { type: 'claim_mission', id: m.def.id });
      expect(g.progress.xp).toBeGreaterThanOrEqual(last);
      last = g.progress.xp;
    }
    expect(Number.isFinite(g.finance.cash) && Number.isFinite(g.progress.xp)).toBe(true);
    expect(levelOf(g.progress.xp)).toBeGreaterThanOrEqual(5);
    expect(g.missions.claimed.length).toBeGreaterThan(3);
  });
});
