import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { livingTenants } from '../src/engine/helpers';
import type { GameState, Tenant } from '../src/engine/types';
import { CHANNELS } from '../src/data/marketing';
import { DEFAULT_RULES, RULES, ruleProspectMult } from '../src/data/rules';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate } from '../src/save';
import { activeCampaigns, marketingMult } from '../src/systems/marketing';
import { reputationFactors } from '../src/systems/reputation';
import { habitConflicts } from '../src/systems/rules';
import { game } from './helpers';

const firstTenant = (g: GameState): Tenant => livingTenants(g).find((t) => t.status === 'tinggal')!;

describe('M4 — pemasaran', () => {
  it('memasang iklan memotong kas dan menaikkan pengali', () => {
    const g = game();
    const cash = g.finance.cash;
    expect(marketingMult(g)).toBe(1);
    expect(applyCommand(g, { type: 'start_campaign', channel: 'spanduk' }).ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash);
    expect(marketingMult(g)).toBeGreaterThan(1);
    expect(applyCommand(g, { type: 'start_campaign', channel: 'spanduk' })).toMatchObject({ ok: false, error: 'err.campaign_active' });
  });
  it('menolak saluran tak dikenal dan kas kurang', () => {
    const g = game();
    expect(applyCommand(g, { type: 'start_campaign', channel: 'xx' }).ok).toBe(false);
    g.finance.cash = 10;
    expect(applyCommand(g, { type: 'start_campaign', channel: 'marketplace' })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });
  it('iklan berakhir sesuai masa berlakunya', () => {
    const g = game();
    applyCommand(g, { type: 'start_campaign', channel: 'grup_kerja' });
    const days = CHANNELS.find((c) => c.id === 'grup_kerja')!.days;
    for (let i = 0; i < days + 1; i++) advanceDay(g);
    expect(activeCampaigns(g)).toEqual([]);
    expect(g.campaigns).toEqual([]);
  });
  it('iklan mendatangkan lebih banyak calon penghuni', () => {
    const arrivals = (ads: boolean): number => {
      let total = 0;
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const g = game({ seed });
        g.finance.cash = 1e9;
        g.stats.moveIns = 1; // lewati jaminan onboarding hari 0–8 agar efek iklan terukur murni
        for (let i = 0; i < 100; i++) {
          if (ads) for (const ch of ['spanduk', 'marketplace']) applyCommand(g, { type: 'start_campaign', channel: ch });
          total += advanceDay(g).filter((m) => m.kind === 'prospect').length;
          g.prospects = [];
        }
      }
      return total;
    };
    expect(arrivals(true)).toBeGreaterThan(arrivals(false) * 1.3);
  });
});

describe('M4 — tanya-tanya calon penghuni', () => {
  it('menyaring sekali saja dan mengungkap sebagian info', () => {
    let done = false;
    for (const seed of ['s1', 's2', 's3', 's4', 's5', 's6']) {
      const g = game({ seed });
      for (let i = 0; i < 80 && g.prospects.length === 0; i++) advanceDay(g);
      const p = g.prospects[0];
      if (!p) continue;
      p.profile.patience = 100; // tidak bakal tersinggung
      expect(applyCommand(g, { type: 'screen_prospect', id: p.id }).ok).toBe(true);
      expect(p.screened).toBeDefined();
      for (const h of p.screened!.habits) expect(p.profile.habits).toContain(h);
      for (const x of p.screened!.traits) expect(p.profile.traits).toContain(x);
      expect(applyCommand(g, { type: 'screen_prospect', id: p.id })).toMatchObject({ ok: false, error: 'err.already_screened' });
      done = true;
      break;
    }
    expect(done).toBe(true);
  });
  it('calon yang tak sabar kadang tersinggung dan pergi', () => {
    let gone = 0;
    for (let i = 0; i < 40; i++) {
      const g = game({ seed: `tg${i}` });
      for (let d = 0; d < 80 && g.prospects.length === 0; d++) advanceDay(g);
      const p = g.prospects[0];
      if (!p) continue;
      p.profile.patience = 0;
      applyCommand(g, { type: 'screen_prospect', id: p.id });
      if (!g.prospects.some((x) => x.id === p.id)) gone++;
    }
    expect(gone).toBeGreaterThan(0);
  });
});

describe('M4 — aturan kost', () => {
  it('aturan bawaan netral, longgar menarik lebih banyak, ketat lebih sedikit', () => {
    expect(ruleProspectMult(DEFAULT_RULES)).toBe(1);
    expect(ruleProspectMult({ tamu: 'bebas', jam_malam: 'tidak', rokok: 'bebas', hewan: 'kucing_ok', masak: 'bebas' })).toBeGreaterThan(1);
    expect(ruleProspectMult({ tamu: 'dilarang_menginap', jam_malam: 'jam_22', rokok: 'dilarang', hewan: 'dilarang', masak: 'dilarang' })).toBeLessThan(1);
  });
  it('menolak aturan dan opsi tak dikenal', () => {
    const g = game();
    expect(applyCommand(g, { type: 'set_rule', rule: 'rokok', option: 'ngawur' }).ok).toBe(false);
    expect(applyCommand(g, { type: 'set_rule', rule: 'rokok', option: 'dilarang' }).ok).toBe(true);
    expect(g.rules.rokok).toBe('dilarang');
  });
  it('kebiasaan bentrok dengan aturan yang ketat, tidak dengan yang longgar', () => {
    const g = game();
    const t = firstTenant(g);
    t.habits = ['merokok'];
    g.rules.rokok = 'bebas';
    expect(habitConflicts(t, g.rules)).toEqual([]);
    g.rules.rokok = 'dilarang';
    expect(habitConflicts(t, g.rules)).toEqual([{ rule: 'rokok', level: 2, habit: 'merokok' }]);
  });
  it('pelanggaran muncul, bisa ditegur, dan hilang bila aturan dilonggarkan', () => {
    let violated = false;
    for (const seed of ['v1', 'v2', 'v3', 'v4', 'v5']) {
      const g = game({ seed });
      const t = firstTenant(g);
      t.habits = ['merokok'];
      t.compliance = 5;
      g.rules.rokok = 'dilarang';
      for (let i = 0; i < 400 && t.openViolations.length === 0; i++) advanceDay(g);
      if (t.openViolations.length === 0) continue;
      violated = true;
      expect(t.record.violations).toBeGreaterThan(0);
      const comp = t.compliance;
      expect(applyCommand(g, { type: 'warn_tenant', tenantId: t.id }).ok).toBe(true);
      expect(t.openViolations).toEqual([]);
      expect(t.compliance).toBeGreaterThan(comp);
      expect(applyCommand(g, { type: 'warn_tenant', tenantId: t.id })).toMatchObject({ ok: false, error: 'err.no_violation' });
      t.openViolations = ['rokok'];
      applyCommand(g, { type: 'set_rule', rule: 'rokok', option: 'bebas' });
      expect(t.openViolations).toEqual([]);
      break;
    }
    expect(violated).toBe(true);
  });
  it('penghuni yang kebiasaannya dilarang jadi kurang puas', () => {
    const g = game();
    const t = firstTenant(g);
    t.habits = ['merokok'];
    t.traits = [];
    const fac = (): number => reputationFactorsSat(g, t);
    g.rules.rokok = 'bebas';
    const loose = fac();
    g.rules.rokok = 'dilarang';
    expect(fac()).toBeLessThan(loose);
  });
});

import { satisfactionFactors } from '../src/systems/wellbeing';
function reputationFactorsSat(g: GameState, t: Tenant): number {
  return satisfactionFactors(g, t).target;
}

describe('M4 — reputasi dan ulasan', () => {
  it('faktor reputasi terdiri dari kepuasan, kamar, harga, ketertiban', () => {
    const g = game();
    const keys = reputationFactors(g).factors.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['rep.satisfaction', 'rep.rooms', 'rep.price', 'rep.order']));
  });
  it('reputasi pelan-pelan mendekati targetnya tiap bulan', () => {
    const g = game();
    g.reputation = 5;
    const { target } = reputationFactors(g);
    expect(target).toBeGreaterThan(5);
    for (let i = 0; i < 70 && g.clock.date.d !== 1; i++) advanceDay(g);
    expect(g.reputation).toBeGreaterThan(5);
    expect(g.reputation).toBeLessThan(target + 15);
  });
  it('penghuni yang pindah meninggalkan ulasan; yang diusir paling banyak 2 bintang', () => {
    const g = game();
    const t = firstTenant(g);
    t.satisfaction = 95;
    applyCommand(g, { type: 'evict', tenantId: t.id });
    for (let i = 0; i < 5; i++) advanceDay(g);
    const rv = g.reviews.find((r) => r.name === t.name);
    expect(rv).toBeDefined();
    expect(rv!.stars).toBeLessThanOrEqual(2);
    expect(hasKey(rv!.textKey)).toBe(true);
  });
  it('simulasi panjang tetap sehat: reputasi dalam batas dan tidak ada NaN', () => {
    const g = game({ seed: 'panjang' });
    for (let i = 0; i < 365 * 2; i++) {
      advanceDay(g);
      // jawab semua kejadian dengan pilihan pertama supaya tidak menumpuk
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    expect(g.reputation).toBeGreaterThanOrEqual(0);
    expect(g.reputation).toBeLessThanOrEqual(100);
    expect(Number.isFinite(g.reputation)).toBe(true);
    expect(g.reviews.length).toBeLessThanOrEqual(30);
  });
});

describe('M4 — kenaikan sewa penghuni lama', () => {
  it('penghuni baru belum boleh dinaikkan; penghuni lama boleh dan berlaku setelah 30 hari', () => {
    const g = game();
    const t = firstTenant(g);
    t.lastRaiseDay = g.clock.elapsedDays; // baru masuk
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.05 })).toMatchObject({ ok: false, error: 'err.rent_too_soon' });
    t.lastRaiseDay = -9999;
    t.budget = 1e8; // tidak keberatan
    const before = t.rent;
    const sat = t.satisfaction;
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.1 }).ok).toBe(true);
    expect(t.rent).toBe(before); // belum berlaku
    expect(t.satisfaction).toBeLessThan(sat);
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.05 })).toMatchObject({ ok: false, error: 'err.rent_notice_pending' });
    for (let i = 0; i < 31; i++) advanceDay(g);
    expect(t.rent).toBeGreaterThan(before);
    expect(t.rentNotice).toBeNull();
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.05 })).toMatchObject({ ok: false, error: 'err.rent_too_soon' });
  });
  it('menolak besaran tak valid', () => {
    const g = game();
    const t = firstTenant(g);
    expect(applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.5 })).toMatchObject({ ok: false, error: 'err.bad_pct' });
  });
  it('kenaikan di atas kemampuan sering membuat penghuni pamit', () => {
    let left = 0;
    for (let i = 0; i < 30; i++) {
      const g = game({ seed: `r${i}` });
      const t = firstTenant(g);
      t.lastRaiseDay = -9999;
      t.budget = 100_000;
      applyCommand(g, { type: 'raise_rent', tenantId: t.id, pct: 0.15 });
      if (t.status === 'pamit') left++;
    }
    expect(left).toBeGreaterThan(5);
    expect(left).toBeLessThan(30);
  });
});

describe('M4 — save dan i18n', () => {
  it('migrasi v3 → v4 mengisi bidang baru', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    delete old.rules; delete old.campaigns; delete old.reviews;
    for (const t of Object.values(old.tenants as Record<string, Record<string, unknown>>)) {
      delete t.rentNotice; delete t.lastRaiseDay; delete t.openViolations;
    }
    const out = migrate({ version: 3, state: old }).state;
    expect(out.rules).toEqual(DEFAULT_RULES);
    expect(out.campaigns).toEqual([]);
    expect(out.reviews).toEqual([]);
    for (const t of Object.values(out.tenants)) {
      expect(t.rentNotice).toBeNull();
      expect(t.openViolations).toEqual([]);
      expect(t.lastRaiseDay).toBeLessThan(0);
    }
    for (let i = 0; i < 40; i++) advanceDay(out); // tetap bisa dimainkan
  });
  it('semua kunci dinamis M4 ada di kamus', () => {
    for (const r of RULES) {
      expect(hasKey(`rule.${r.id}`), r.id).toBe(true);
      expect(hasKey(`ruledesc.${r.id}`), r.id).toBe(true);
      expect(hasKey(`msg.violation.${r.id}`), r.id).toBe(true);
      for (const o of r.options) expect(hasKey(`ruleopt.${r.id}.${o.id}`), `${r.id}.${o.id}`).toBe(true);
    }
    for (const c of CHANNELS) {
      expect(hasKey(`channel.${c.id}`), c.id).toBe(true);
      expect(hasKey(`channeldesc.${c.id}`), c.id).toBe(true);
    }
    for (let s = 1; s <= 5; s++) for (let n = 1; n <= 2; n++) expect(hasKey(`review.${s}.${n}`), `${s}.${n}`).toBe(true);
    for (const k of ['rep.satisfaction', 'rep.rooms', 'rep.reviews', 'rep.price', 'rep.order', 'sat.rules', 'sat.order']) expect(hasKey(k), k).toBe(true);
    for (const k of ['baik', 'sedang', 'ragu']) expect(hasKey(`prospect.reliability.${k}`), k).toBe(true);
    for (let i = 0; i <= 4; i++) expect(hasKey(`rep.level.${i}`), String(i)).toBe(true);
  });
});
