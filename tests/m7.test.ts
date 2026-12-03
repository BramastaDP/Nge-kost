import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms, livingTenants } from '../src/engine/helpers';
import type { GameState } from '../src/engine/types';
import { annuity, LOANS } from '../src/data/loans';
import { BUILDINGS_INVEST } from '../src/data/invest';
import { LOTS } from '../src/data/world';
import { hasKey } from '../src/i18n';
import '../src/i18n/format';
import { migrate } from '../src/save';
import {
  attractiveness, competitionMult, delayMult, incomeMult, marketAverageRent, ranking, rivalAttractiveness,
} from '../src/systems/economy';
import { buildingIncome, holdingOf, lotById, lotValue, netWorth, totalAssets } from '../src/systems/invest';
import { loanLimit, totalDebt } from '../src/systems/loans';
import { game } from './helpers';

const rich = (g: GameState): GameState => { g.finance.cash = 1e10; g.progress.xp = 5000; return g; };
/** Maju sampai tepat setelah pergantian bulan berikutnya. */
function nextMonth(g: GameState): void {
  let guard = 0;
  do advanceDay(g); while (g.clock.date.d !== 1 && guard++ < 40);
}

describe('M7 — pasar dinamis', () => {
  it('awal permainan: pasar normal dan tiga kost saingan dengan harga masuk akal', () => {
    const g = game();
    expect(g.market).toMatchObject({ regime: 'normal', rentIndex: 1, demandIndex: 1 });
    expect(g.rivals).toHaveLength(3);
    for (const r of g.rivals) { expect(r.rent).toBeGreaterThan(400_000); expect(r.rent).toBeLessThan(1_200_000); }
    expect(g.rivals.some((r) => r.id === 'rv1')).toBe(true);
  });
  it('rezim berganti seiring waktu dan indeks selalu dalam batas', () => {
    const seen = new Set<string>();
    for (const seed of ['p1', 'p2', 'p3', 'p4']) {
      const g = game({ seed });
      for (let i = 0; i < 365 * 4; i++) {
        advanceDay(g);
        seen.add(g.market.regime);
        expect(g.market.rentIndex).toBeGreaterThanOrEqual(0.8);
        expect(g.market.rentIndex).toBeLessThanOrEqual(1.25);
        expect(g.market.demandIndex).toBeGreaterThanOrEqual(0.6);
        expect(g.market.demandIndex).toBeLessThanOrEqual(1.4);
      }
      expect(g.market.history.length).toBeLessThanOrEqual(36);
    }
    expect(seen.has('boom') && seen.has('resesi')).toBe(true);
  });
  it('harga pasar, penghasilan penghuni, dan keterlambatan mengikuti rezim', () => {
    const g = game();
    const base = marketAverageRent(g);
    g.market.regime = 'boom'; g.market.rentIndex = 1.2;
    expect(marketAverageRent(g)).toBeGreaterThan(base);
    expect(incomeMult(g)).toBeGreaterThan(1);
    g.market.regime = 'resesi';
    expect(incomeMult(g)).toBeLessThan(1);
    expect(delayMult(g)).toBeGreaterThan(1);
    g.market.regime = 'normal';
    expect(incomeMult(g)).toBe(1);
    expect(delayMult(g)).toBe(1);
  });
  it('calon penghuni lebih banyak saat boom daripada resesi', () => {
    const arrivals = (regime: 'boom' | 'resesi'): number => {
      let total = 0;
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const g = game({ seed });
        g.market.regime = regime;
        g.market.demandIndex = regime === 'boom' ? 1.3 : 0.7;
        g.market.rentIndex = regime === 'boom' ? 1.1 : 0.9;
        g.market.regimeUntilDay = 1e9;
        for (let i = 0; i < 60; i++) {
          total += advanceDay(g).filter((m) => m.kind === 'prospect').length;
          g.prospects = [];
        }
      }
      return total;
    };
    expect(arrivals('boom')).toBeGreaterThan(arrivals('resesi'));
  });
  it('harga lahan mengikuti pasar dan inflasi', () => {
    const g = game();
    const lot = LOTS[0]!;
    const v0 = lotValue(g, lot);
    g.market.rentIndex = 1.2;
    expect(lotValue(g, lot)).toBeGreaterThan(v0);
    g.market.rentIndex = 1;
    g.clock.elapsedDays += 720;
    expect(lotValue(g, lot)).toBeGreaterThan(v0);
  });
});

describe('M7 — saingan dan peringkat', () => {
  it('daya tarik naik dengan reputasi/kualitas dan turun bila harga terlalu mahal', () => {
    const m = 650_000;
    expect(attractiveness(80, 60, m, m)).toBeGreaterThan(attractiveness(40, 60, m, m));
    expect(attractiveness(60, 80, m, m)).toBeGreaterThan(attractiveness(60, 40, m, m));
    expect(attractiveness(60, 60, m * 1.5, m)).toBeLessThan(attractiveness(60, 60, m, m));
    expect(attractiveness(60, 60, m * 0.7, m)).toBeGreaterThan(attractiveness(60, 60, m, m));
  });
  it('pengali persaingan dibatasi dan bereaksi pada kekuatan saingan', () => {
    const g = game();
    const base = competitionMult(g);
    expect(base).toBeGreaterThanOrEqual(0.6);
    expect(base).toBeLessThanOrEqual(1.5);
    for (const r of g.rivals) { r.quality = 100; r.reputation = 100; }
    expect(competitionMult(g)).toBeLessThan(base);
    for (const r of g.rivals) { r.quality = 10; r.reputation = 10; }
    expect(competitionMult(g)).toBeGreaterThan(base);
  });
  it('peringkat memuat pemain dan saingan, terurut menurun', () => {
    const g = game();
    const rows = ranking(g);
    expect(rows).toHaveLength(4);
    expect(rows.filter((r) => r.player)).toHaveLength(1);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.score).toBeGreaterThanOrEqual(rows[i]!.score);
  });
  it('promo membuat harga efektif saingan lebih murah dan lebih menarik', () => {
    const g = game();
    const r = g.rivals[0]!;
    const before = rivalAttractiveness(g, r);
    r.promoUntilDay = g.clock.elapsedDays + 30;
    expect(rivalAttractiveness(g, r)).toBeGreaterThan(before);
  });
  it('saingan berkembang seiring waktu (kualitas naik, harga mengikuti pasar)', () => {
    const g = game();
    const q0 = g.rivals.map((r) => r.quality);
    for (let i = 0; i < 365; i++) advanceDay(g);
    expect(g.rivals.reduce((a, r) => a + r.quality, 0)).toBeGreaterThan(q0.reduce((a, b) => a + b, 0));
    for (const r of g.rivals) { expect(r.occupancy).toBeGreaterThan(0.2); expect(r.occupancy).toBeLessThanOrEqual(1); expect(Number.isFinite(r.rent)).toBe(true); }
  });
  it('penghuni yang tak puas bisa dibajak saingan yang jauh lebih menarik', () => {
    let poached = 0;
    for (let i = 0; i < 12; i++) {
      const g = game({ seed: `bj${i}`, difficulty: 'mudah' });
      for (const r of g.rivals) { r.quality = 100; r.reputation = 100; }
      g.reputation = 20;
      for (const t of livingTenants(g)) t.satisfaction = 5;
      for (let d = 0; d < 70; d++) { advanceDay(g); for (const t of livingTenants(g)) t.satisfaction = Math.min(t.satisfaction, 20); }
      poached += Object.values(g.tenants).filter((t) => t.leaveReason === 'pindah_saingan').length;
    }
    expect(poached).toBeGreaterThan(0);
  });
});

describe('M7 — pinjaman', () => {
  it('anuitas: cicilan × bulan menutup pokok ditambah bunga', () => {
    const p = 12_000_000, r = 0.0092, n = 12;
    const pmt = annuity(p, r, n);
    let bal = p;
    for (let i = 0; i < n; i++) bal = bal * (1 + r) - pmt;
    expect(Math.abs(bal)).toBeLessThan(p * 0.001);
    expect(annuity(5_000_000, 0.25, 1)).toBe(6_250_000);
  });
  it('syarat dan batas: bank butuh kredit dan reputasi, pinjol selalu ada', () => {
    const g = game();
    g.credit = 30;
    expect(loanLimit(g, 'bank')).toBe(0);
    expect(loanLimit(g, 'koperasi')).toBeGreaterThan(0);
    expect(loanLimit(g, 'pinjol')).toBeGreaterThan(0);
    g.credit = 60; g.reputation = 70;
    expect(loanLimit(g, 'bank')).toBeGreaterThan(loanLimit(game(), 'bank'));
  });
  it('mengajukan pinjaman menambah kas (dikurangi biaya admin) dan membuat catatan', () => {
    const g = game();
    g.credit = 70; g.reputation = 60;
    const cash = g.finance.cash;
    expect(applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 20_000_000, months: 24 }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + 20_000_000 - 200_000);
    expect(g.loans).toHaveLength(1);
    expect(g.loans[0]!.installment).toBe(annuity(20_000_000, LOANS[0]!.rate, 24));
    expect(totalDebt(g)).toBe(20_000_000);
  });
  it('menolak jenis, tenor, jumlah, dan batas yang tidak valid', () => {
    const g = game();
    g.credit = 70; g.reputation = 60;
    expect(applyCommand(g, { type: 'take_loan', kind: 'xx' as never, amount: 1_000_000, months: 12 })).toMatchObject({ ok: false, error: 'err.bad_loan' });
    expect(applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 5_000_000, months: 5 })).toMatchObject({ ok: false, error: 'err.bad_term' });
    expect(applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 5_100_000, months: 12 })).toMatchObject({ ok: false, error: 'err.bad_amount' });
    expect(applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 900_000_000, months: 12 })).toMatchObject({ ok: false, error: 'err.over_limit' });
    g.credit = 10;
    expect(applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 5_000_000, months: 12 })).toMatchObject({ ok: false, error: 'err.loan_denied' });
  });
  it('cicilan dibayar tiap awal bulan: pokok turun, bunga masuk laporan, kredit naik', () => {
    const g = rich(game());
    g.credit = 50;
    applyCommand(g, { type: 'take_loan', kind: 'koperasi', amount: 6_000_000, months: 6 });
    const loan = g.loans[0]!;
    const credit = g.credit;
    nextMonth(g);
    expect(loan.remaining).toBeLessThan(6_000_000);
    expect(loan.monthsLeft).toBe(5);
    expect(g.credit).toBeGreaterThan(credit);
    expect(g.finance.reports.at(-1)!.expense.bunga ?? 0).toBeGreaterThan(0);
  });
  it('pinjaman lunas sesuai jadwal dan hilang dari daftar', () => {
    const g = rich(game());
    applyCommand(g, { type: 'take_loan', kind: 'koperasi', amount: 6_000_000, months: 6 });
    for (let i = 0; i < 7; i++) { nextMonth(g); g.finance.cash = 1e10; }
    expect(g.loans).toHaveLength(0);
  });
  it('cicilan terlewat: denda, kredit turun, dan penghuni resah bila pinjol', () => {
    const g = game();
    applyCommand(g, { type: 'take_loan', kind: 'pinjol', amount: 5_000_000, months: 1 });
    const owed = g.loans[0]!.remaining;
    const credit = g.credit, rep = g.reputation;
    g.finance.cash = 0;
    nextMonth(g);
    const loan = g.loans[0]!;
    expect(loan.missed).toBe(1);
    expect(loan.remaining).toBeGreaterThan(owed);
    expect(g.credit).toBeLessThan(credit);
    expect(g.reputation).toBeLessThan(rep);
  });
  it('pinjaman bank macet 3 bulan: kredit hancur dan utang membengkak', () => {
    const g = game();
    g.credit = 80; g.reputation = 70;
    applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 20_000_000, months: 12 });
    const before = g.loans[0]!.remaining;
    for (let i = 0; i < 3; i++) { g.finance.cash = 0; nextMonth(g); }
    expect(g.loans[0]!.missed).toBeGreaterThanOrEqual(3);
    expect(g.credit).toBeLessThanOrEqual(5);
    expect(g.loans[0]!.remaining).toBeGreaterThan(before);
  });
  it('bayar sebagian menurunkan cicilan; lunas menghapus pinjaman dan menambah kredit', () => {
    const g = rich(game());
    g.credit = 70; g.reputation = 60;
    applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 20_000_000, months: 24 });
    const l = g.loans[0]!;
    const inst = l.installment;
    expect(applyCommand(g, { type: 'repay_loan', id: l.id, amount: 5_000_000 }).ok).toBe(true);
    expect(l.remaining).toBe(15_000_000);
    expect(l.installment).toBeLessThan(inst);
    const credit = g.credit;
    g.clock.elapsedDays += 45; // sudah dipegang lebih dari sebulan
    expect(applyCommand(g, { type: 'repay_loan', id: l.id, amount: 1e9 }).ok).toBe(true);
    expect(g.loans).toHaveLength(0);
    expect(g.credit).toBeGreaterThan(credit);
    expect(applyCommand(g, { type: 'repay_loan', id: 'x', amount: 1 })).toMatchObject({ ok: false, error: 'err.no_loan' });
  });

  it('ambil-lunasi di hari yang sama tidak mendongkrak skor kredit', () => {
    const g = rich(game());
    g.credit = 50;
    for (let i = 0; i < 10; i++) {
      applyCommand(g, { type: 'take_loan', kind: 'koperasi', amount: 500_000, months: 6 });
      const l = g.loans.at(-1);
      if (l) applyCommand(g, { type: 'repay_loan', id: l.id, amount: l.remaining });
    }
    expect(g.credit).toBe(50);
  });

  it('mengatur sewa/aturan ke nilai yang sama ditolak (tak bisa dipakai menambah penghitung misi)', () => {
    const g = rich(game());
    const room = g.properties[0]!.rooms[0]!;
    expect(applyCommand(g, { type: 'set_rent', roomId: room.id, rent: room.rent })).toMatchObject({ ok: false, error: 'err.no_change' });
    const xp = g.progress.xp;
    const cur = g.rules.tamu;
    expect(applyCommand(g, { type: 'set_rule', rule: 'tamu', option: cur as string })).toMatchObject({ ok: false, error: 'err.no_change' });
    expect(g.progress.xp).toBe(xp);
  });
});

describe('M7 — investasi lahan', () => {
  const lot = LOTS[0]!;
  it('beli lahan memotong kas sebesar nilainya dan tak bisa dua kali', () => {
    const g = rich(game());
    const cash = g.finance.cash;
    const v = lotValue(g, lot);
    expect(applyCommand(g, { type: 'buy_lot', lotId: lot.id }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash - v);
    expect(holdingOf(g, lot.id)).toBeDefined();
    expect(applyCommand(g, { type: 'buy_lot', lotId: lot.id })).toMatchObject({ ok: false, error: 'err.lot_owned' });
    expect(applyCommand(g, { type: 'buy_lot', lotId: 'nope' })).toMatchObject({ ok: false, error: 'err.bad_lot' });
    const g2 = game();
    g2.progress.xp = 5000;
    expect(applyCommand(g2, { type: 'buy_lot', lotId: lot.id })).toMatchObject({ ok: false, error: 'err.no_cash' });
  });
  it('jual lahan: dapat nilai dikurangi 3%', () => {
    const g = rich(game());
    applyCommand(g, { type: 'buy_lot', lotId: lot.id });
    const cash = g.finance.cash;
    const v = lotValue(g, lot);
    expect(applyCommand(g, { type: 'sell_lot', lotId: lot.id }).ok).toBe(true);
    expect(g.finance.cash).toBe(cash + v - Math.round(v * 0.03));
    expect(g.holdings).toHaveLength(0);
    expect(applyCommand(g, { type: 'sell_lot', lotId: lot.id })).toMatchObject({ ok: false, error: 'err.not_owned' });
  });
  it('kontrakan menghasilkan laba bersih positif tiap bulan dan tercatat di laporan', () => {
    const g = rich(game());
    applyCommand(g, { type: 'buy_lot', lotId: lot.id });
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'kontrakan' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'kontrakan' })).toMatchObject({ ok: false, error: 'err.already_built' });
    nextMonth(g);
    const h = holdingOf(g, lot.id)!;
    expect(h.lastIncome).toBeGreaterThan(0);
    const rep = g.finance.reports.at(-1)!;
    expect(rep.income.sewa_investasi ?? 0).toBeGreaterThan(0);
    expect(rep.expense.biaya_investasi ?? 0).toBeGreaterThan(0);
  });
  it('cabang butuh reputasi 60 dan pengelola, dan hasilnya jatuh tanpa pengelola', () => {
    const g = rich(game());
    applyCommand(g, { type: 'buy_lot', lotId: lot.id });
    g.reputation = 30;
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'cabang' })).toMatchObject({ ok: false, error: 'err.need_rep' });
    g.reputation = 70;
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'cabang' })).toMatchObject({ ok: false, error: 'err.need_manager' });
    const c = g.staffCandidates.find((x) => x.role === 'pengelola')!;
    applyCommand(g, { type: 'hire_staff', candidateId: c.id });
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'cabang' }).ok).toBe(true);
    const withManager = buildingIncome(g, 'cabang');
    g.staff = [];
    const without = buildingIncome(g, 'cabang');
    expect(without.revenue).toBeLessThan(withManager.revenue);
  });
  it('kekayaan bersih = kas + aset − utang', () => {
    const g = rich(game());
    g.credit = 70; g.reputation = 60;
    applyCommand(g, { type: 'buy_lot', lotId: lot.id });
    applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 10_000_000, months: 12 });
    expect(netWorth(g)).toBe(g.finance.cash + totalAssets(g) - 10_000_000);
  });
  it('tak bisa membangun di lahan yang bukan milik sendiri', () => {
    const g = rich(game());
    expect(applyCommand(g, { type: 'build_on_lot', lotId: lot.id, kind: 'kontrakan' })).toMatchObject({ ok: false, error: 'err.not_owned' });
    expect(BUILDINGS_INVEST.length).toBe(5);
    expect(lotById('nope')).toBeUndefined();
  });
});

describe('M7 — save, kamus, simulasi panjang', () => {
  it('migrasi v6 → v7 menambah pasar, saingan, pinjaman, aset', () => {
    const g = game();
    const old = JSON.parse(JSON.stringify(g)) as Record<string, unknown>;
    for (const k of ['market', 'rivals', 'loans', 'credit', 'holdings']) delete old[k];
    const out = migrate({ version: 6, state: old }).state;
    expect(out.market.regime).toBe('normal');
    expect(out.rivals).toHaveLength(3);
    expect(out.loans).toEqual([]);
    expect(out.credit).toBe(50);
    expect(out.holdings).toEqual([]);
    for (let i = 0; i < 40; i++) advanceDay(out);
  });
  it('kamus lengkap untuk pinjaman, bangunan, rezim, dan pesan', () => {
    for (const l of LOANS) { expect(hasKey(`loan.${l.id}`), l.id).toBe(true); expect(hasKey(`loandesc.${l.id}`), l.id).toBe(true); }
    for (const b of BUILDINGS_INVEST) { expect(hasKey(`building.${b.id}`), b.id).toBe(true); expect(hasKey(`buildingdesc.${b.id}`), b.id).toBe(true); }
    for (const r of ['normal', 'boom', 'resesi']) { expect(hasKey(`regime.${r}`), r).toBe(true); expect(hasKey(`regimedesc.${r}`), r).toBe(true); expect(hasKey(`msg.economy.${r}`), r).toBe(true); }
    for (const k of ['msg.rival_promo', 'msg.poached', 'msg.loan_paid', 'msg.loan_missed', 'msg.pinjol_teror', 'msg.loan_default', 'reason.pindah_saingan', 'loan.need_credit', 'loan.need_rep', 'loan.limit_used']) expect(hasKey(k), k).toBe(true);
  });
  it('dua tahun dengan pinjaman dan investasi: angka sehat dan tak ada NaN', () => {
    const g = game({ seed: 'm7-panjang', difficulty: 'mudah' });
    g.credit = 80;
    g.progress.xp = 5000;
    applyCommand(g, { type: 'take_loan', kind: 'bank', amount: 60_000_000, months: 24 });
    applyCommand(g, { type: 'buy_lot', lotId: LOTS[0]!.id });
    applyCommand(g, { type: 'build_on_lot', lotId: LOTS[0]!.id, kind: 'kontrakan' });
    for (let i = 0; i < 730; i++) {
      advanceDay(g);
      for (const p of [...g.events.pending]) applyCommand(g, { type: 'choose_event', pendingId: p.id, choice: 0 });
      for (const p of [...g.prospects]) applyCommand(g, { type: 'accept_prospect', id: p.id });
    }
    for (const v of [g.finance.cash, g.reputation, g.credit, netWorth(g), g.market.rentIndex, g.market.demandIndex]) expect(Number.isFinite(v)).toBe(true);
    for (const r of g.rivals) expect(Number.isFinite(r.rent) && Number.isFinite(r.quality)).toBe(true);
    expect(g.credit).toBeGreaterThanOrEqual(0);
    expect(g.credit).toBeLessThanOrEqual(100);
    expect(allRooms(g).length).toBe(2);
  });
});
