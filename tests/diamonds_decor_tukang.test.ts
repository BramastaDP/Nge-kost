import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { allRooms } from '../src/engine/helpers';
import { decorEffects, hasDecor, hasFacade, hasRoomTheme, hasSign } from '../src/systems/decor';
import { eligibleEvents, resolveSubjects } from '../src/engine/events/runtime';
import { builderCapacity } from '../src/systems/expansion';
import { MAX_TUKANG, staffCount } from '../src/systems/staff';
import {
  addDiamonds,
  CITY_MOMENT_DIAMONDS,
  diamondsForSaweriaAmount,
  diamondsOf,
  formatDiamonds,
  LEVEL_UP_DIAMONDS,
  MAX_EXTRA_BUILDER_SLOTS,
  missionDiamonds,
  MONTHLY_MISSION_DIAMONDS,
  ownsDiamondItem,
  SEASONAL_MISSION_DIAMONDS,
  WEEKLY_MISSION_DIAMONDS,
} from '../src/systems/diamonds';
import { MISSION_BY_ID, MISSIONS } from '../src/systems/progress';
import { EVENT_BY_ID } from '../src/data/events';
import { worldOk } from '../src/engine/events/conditions';
import { Rng } from '../src/engine/rng';
import { generateProfile, moveInTenant } from '../src/systems/tenants';
import { MAX_PROSPECTS } from '../src/systems/prospects';
import { sanitizeGrants } from '../src/online/grants';
import {
  computeSaweriaDiamonds,
  extractUsernameCandidates,
  verifySaweriaSignature,
} from '../api/_lib/h/saweria-webhook';
import { game } from './helpers';

describe('perbaikan Hias Kost (beli sekali, gratis gonta-ganti & eksklusivitas Berlian)', () => {
  it('cat kost: bayar sekali untuk warna baru, ganti balik ke warna dimiliki selalu gratis meski kas 0', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 5_000_000;
    expect(hasFacade(g, 'mint')).toBe(true);
    expect(hasFacade(g, 'bata')).toBe(false);

    const cash0 = g.finance.cash;
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' }).ok).toBe(true);
    expect(g.finance.cash).toBeLessThan(cash0);
    expect(hasFacade(g, 'bata')).toBe(true);

    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'set_facade', color: 'mint' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
    expect(applyCommand(g, { type: 'set_facade', color: 'bata' })).toMatchObject({ ok: false, error: 'err.already_has' });
  });

  it('papan nama & tema kamar: beli sekali lalu gratis gonta-ganti', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 5_000_000;
    expect(hasSign(g, 'klasik')).toBe(true);
    expect(applyCommand(g, { type: 'set_sign', style: 'kayu' }).ok).toBe(true);
    expect(hasSign(g, 'kayu')).toBe(true);

    const rooms = allRooms(g);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[0]!.id, theme: 'hangat' }).ok).toBe(true);
    expect(hasRoomTheme(g, 'hangat')).toBe(true);

    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'set_sign', style: 'klasik' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_sign', style: 'kayu' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[1]!.id, theme: 'hangat' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: rooms[0]!.id, theme: 'polos' }).ok).toBe(true);
    expect(g.finance.cash).toBe(0);
  });

  it('item eksklusif Berlian tidak bisa dibeli dengan uang Rupiah, tetapi bisa dibuka via Toko Berlian lalu bebas diganti', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 999_000_000;
    const room = allRooms(g)[0]!;

    expect(applyCommand(g, { type: 'set_facade', color: 'sultan' })).toMatchObject({ ok: false, error: 'err.diamond_only' });
    expect(applyCommand(g, { type: 'set_sign', style: 'neon_sultan' })).toMatchObject({ ok: false, error: 'err.diamond_only' });
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'japandi' })).toMatchObject({ ok: false, error: 'err.diamond_only' });
    expect(applyCommand(g, { type: 'buy_decor', id: 'air_mancur_sultan' })).toMatchObject({ ok: false, error: 'err.diamond_only' });

    // Buka lewat Toko Berlian
    g.diamonds = 200;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'facade_sultan' }).ok).toBe(true);
    expect(g.decor.facade).toBe('sultan');
    expect(ownsDiamondItem(g, 'facade_sultan')).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'facade_sultan' })).toMatchObject({ ok: false, error: 'err.already_has' });

    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'sign_neon_sultan' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'theme_japandi' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'decor_air_mancur' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'sultan_badge' }).ok).toBe(true);
    expect(hasDecor(g, 'air_mancur_sultan')).toBe(true);
    expect(g.decor.supporterBadge).toBe(true);

    // Setelah dibuka via Berlian, gonta-ganti gratis meski kas 0
    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'set_facade', color: 'mint' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_facade', color: 'sultan' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'japandi' }).ok).toBe(true);
  });
});

describe('multi-tukang & kapasitas proyek', () => {
  it('bisa memanggil calon tukang baru dan merekrut hingga 3 tukang untuk menaikkan kapasitas proyek', () => {
    const g = game();
    g.finance.cash = 20_000_000;
    expect(builderCapacity(g)).toBe(1);

    for (let i = 1; i <= MAX_TUKANG; i++) {
      if (!g.staffCandidates.some((c) => c.role === 'tukang')) {
        expect(applyCommand(g, { type: 'call_tukang' }).ok).toBe(true);
      }
      const cand = g.staffCandidates.find((c) => c.role === 'tukang')!;
      expect(cand).toBeDefined();
      expect(applyCommand(g, { type: 'hire_staff', candidateId: cand.id }).ok).toBe(true);
      expect(staffCount(g, 'tukang')).toBe(i);
      expect(builderCapacity(g)).toBe(1 + i);
    }

    expect(applyCommand(g, { type: 'call_tukang' })).toMatchObject({ ok: false, error: 'err.role_filled' });
  });
});

describe('sistem Berlian (💎), Utilitas Eksklusif & Integrasi Saweria', () => {
  it('misi utama, mingguan, dan bulanan memberikan Berlian (💎)', () => {
    const g = game();
    g.stats.campaigns = 1;
    const before = diamondsOf(g);
    const r = applyCommand(g, { type: 'claim_mission', id: 'pasang_iklan' });
    expect(r.ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(before + missionDiamonds(MISSION_BY_ID.pasang_iklan!));

    g.missions.weekly = { period: 'w1', kind: 'care_actions', goal: 1, baseline: 0, cash: 250_000, xp: 5, claimed: false };
    g.stats.roomManaged = 2;
    const beforeW = diamondsOf(g);
    expect(applyCommand(g, { type: 'claim_weekly_mission' }).ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(beforeW + WEEKLY_MISSION_DIAMONDS);

    g.missions.monthly = { period: '2026-01', kind: 'care_actions', goal: 1, baseline: 0, cash: 500_000, xp: 5, claimed: false };
    const beforeM = diamondsOf(g);
    expect(applyCommand(g, { type: 'claim_monthly_mission' }).ok).toBe(true);
    expect(diamondsOf(g)).toBeGreaterThanOrEqual(beforeM + MONTHLY_MISSION_DIAMONDS);
  });

  it('Toko Berlian utilitas eksklusif: percepat tukang, iklan VIP, perawatan total, dan slot tukang permanen', () => {
    const g = game();
    g.diamonds = 0;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'sparkle_kost' })).toMatchObject({ ok: false, error: 'err.no_diamonds' });

    g.diamonds = 100;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rush_projects' })).toMatchObject({ ok: false, error: 'err.no_projects' });
    g.progress.xp = 5000;
    g.finance.cash = 100_000_000;
    const roomsBefore = allRooms(g).length;
    expect(applyCommand(g, { type: 'add_room', floor: 1, bathroom: 'luar' }).ok).toBe(true);
    expect(g.projects.length).toBe(1);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rush_projects' }).ok).toBe(true);
    expect(g.projects.length).toBe(0);
    expect(allRooms(g).length).toBe(roomsBefore + 1);

    g.prospects = [];
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'vip_prospects' }).ok).toBe(true);
    expect(g.prospects.length).toBeGreaterThanOrEqual(1);
    expect(g.prospects[0]!.source).toBe('vip_berlian');

    for (const r of allRooms(g)) { r.cleanliness = 40; r.condition = 50; }
    const rep0 = g.reputation;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'sparkle_kost' }).ok).toBe(true);
    expect(allRooms(g).every((r) => r.cleanliness === 100 && r.condition === 100)).toBe(true);
    expect(g.reputation).toBeGreaterThanOrEqual(Math.min(100, rep0 + 5));

    const cap0 = builderCapacity(g);
    for (let i = 1; i <= MAX_EXTRA_BUILDER_SLOTS; i++) {
      expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'builder_slot' }).ok).toBe(true);
      expect(builderCapacity(g)).toBe(cap0 + i);
    }
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'builder_slot' })).toMatchObject({ ok: false, error: 'err.maxed' });
  });

  it('grant Berlian dari Saweria/Admin terverifikasi penuh pada replay server', () => {
    const g = game();
    const r = applyCommand(g, { type: 'grant', source: 'gift', ref: 'gift_saweria_1', cash: 0, xp: 0, rep: 0, diamonds: 70, bless: false, clearLoans: false });
    expect(r.ok).toBe(true);
    expect(diamondsOf(g)).toBe(70);

    const sanitized = sanitizeGrants(
      [{ day: 1, cmd: { type: 'grant', source: 'gift', ref: 'gift_saweria_1', cash: 999999, xp: 0, rep: 0, diamonds: 9999, bless: false, clearLoans: false } as never }],
      { dailyTotal: 0, visitTotal: 0, gifts: { gift_saweria_1: { cash: 0, xp: 0, diamonds: 70, bless: false, clearLoans: false } }, redeems: {} },
    );
    expect(sanitized).not.toBeNull();
    expect((sanitized![0]!.cmd as unknown as { diamonds: number; cash: number })).toMatchObject({ cash: 0, diamonds: 70 });
  });

  it('Saweria Webhook: verifikasi HMAC-SHA256, konversi paket berlian, dan parsing kode username', () => {
    const key = 'secret-stream-key-123';
    const payload = {
      version: '2022.01',
      id: 'tx-abc-123',
      amount_raw: 25000,
      donator_name: 'Budi',
      donator_email: 'budi@example.com',
      message: 'Semangat dev! NK-bramasta',
    };
    const msg = `${payload.version}${payload.id}${payload.amount_raw}${payload.donator_name}${payload.donator_email}`;
    const goodSig = createHmac('sha256', key).update(msg, 'utf8').digest('hex');

    expect(verifySaweriaSignature(payload, goodSig, key)).toBe(true);
    expect(verifySaweriaSignature({ ...payload, amount_raw: 999999 }, goodSig, key)).toBe(false);
    expect(verifySaweriaSignature(payload, 'invalid', key)).toBe(false);

    for (const [amt, expected] of [[10_000, 25], [25_000, 70], [50_000, 150], [100_000, 330]] as const) {
      expect(diamondsForSaweriaAmount(amt)).toBe(expected);
      expect(computeSaweriaDiamonds(amt)).toBe(expected);
    }

    expect(extractUsernameCandidates('Semangat dev! NK-Bramasta')).toContain('bramasta');
    expect(extractUsernameCandidates('Halo @juragan_99 makasih')).toContain('juragan_99');
    expect(extractUsernameCandidates('bramasta')).toContain('bramasta');
  });

  it('antrean calon penghuni lebih longgar (maks 4) dan calon datang lebih lancar', () => {
    expect(MAX_PROSPECTS).toBe(4);
    const g = game();
    for (let d = 0; d < 10 && g.prospects.length === 0; d++) advanceDay(g);
    expect(g.prospects.length).toBeGreaterThan(0);
  });

  it('berlian misi langka (pecahan 0,1) tanpa galat floating-point dan aman saat ditambah grant Saweria', () => {
    expect(WEEKLY_MISSION_DIAMONDS).toBe(0.1);
    expect(CITY_MOMENT_DIAMONDS).toBe(0.1);
    expect(MONTHLY_MISSION_DIAMONDS).toBe(0.3);
    expect(SEASONAL_MISSION_DIAMONDS).toBe(0.3);
    expect(LEVEL_UP_DIAMONDS).toBe(0.2);
    for (const m of MISSIONS) {
      expect(missionDiamonds(m)).toBeLessThanOrEqual(1);
    }

    const g = game();
    g.diamonds = 0;
    addDiamonds(g, 0.1);
    addDiamonds(g, 0.2);
    expect(diamondsOf(g)).toBe(0.3);
    expect(formatDiamonds(0.3)).toBe('0,3');
    expect(formatDiamonds(25)).toBe('25');

    // Grant Saweria +25 tidak menghapus pecahan 0,3
    const r = applyCommand(g, { type: 'grant', source: 'gift', ref: 'gift_saweria_dec', cash: 0, xp: 0, rep: 0, diamonds: 25, bless: false, clearLoans: false });
    expect(r.ok).toBe(true);
    expect(diamondsOf(g)).toBe(25.3);

    // Tukar item 20 berlian menyisakan tepat 5,3 berlian
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'facade_cyber' }).ok).toBe(true);
    expect(diamondsOf(g)).toBe(5.3);
  });
});

describe('event kamar mandi bersama tidak muncul bila semua kamar KM dalam', () => {
  it('hubungan_rebutan_kamar_mandi_pagi hanya muncul bila minimal 2 tetangga sama-sama berkamar mandi luar', () => {
    const def = EVENT_BY_ID.hubungan_rebutan_kamar_mandi_pagi!;
    expect(def).toBeDefined();
    const g = game();
    const rooms = g.properties[0]!.rooms;
    // Tambah 1 kamar lagi agar ada 3 kamar terisi dan bersebelahan
    rooms.push({
      ...rooms[1]!,
      id: 'room_3',
      name: 'Kamar 3',
      tenantId: null,
      neighbors: [rooms[1]!.id],
    });
    rooms[1]!.neighbors = [rooms[0]!.id, 'room_3'];
    const rng = new Rng(g.rng);
    for (const r of rooms) {
      if (!r.tenantId) {
        const prof = generateProfile(rng, g);
        moveInTenant(g, rng, prof, r, r.rent);
      }
    }

    // Semua KM dalam -> tidak boleh memenuhi syarat
    for (const r of rooms) r.bathroom = 'dalam';
    expect(worldOk(g, def.world)).toBe(false);
    expect(resolveSubjects(g, rng, def)).toBeNull();

    // Hanya 1 kamar KM luar -> tetap tidak boleh muncul (tak ada yang rebutan)
    rooms[1]!.bathroom = 'luar';
    expect(worldOk(g, def.world)).toBe(false);
    expect(resolveSubjects(g, rng, def)).toBeNull();

    // 2 kamar bersebelahan sama-sama KM luar -> boleh muncul dan keduanya KM luar
    rooms[2]!.bathroom = 'luar';
    expect(worldOk(g, def.world)).toBe(true);
    const sub = resolveSubjects(g, rng, def);
    expect(sub).not.toBeNull();
    const subRoom = rooms.find((r) => r.id === sub!.roomId);
    const otherTenant = g.tenants[sub!.otherId!]!;
    const otherRoom = rooms.find((r) => r.id === otherTenant.roomId);
    expect(subRoom?.bathroom).toBe('luar');
    expect(otherRoom?.bathroom).toBe('luar');
  });
});

describe('ekspansi item eksklusif Toko Berlian (Flexing, QoL, Tema & Konsumabel)', () => {
  it('seluruh dekor, tema spesial & status sosial eksklusif hanya terbuka via Berlian dan efeknya dibatasi wajar (anti-P2W)', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 999_000_000;
    const room = allRooms(g)[0]!;

    expect(applyCommand(g, { type: 'buy_decor', id: 'kucing_oren' })).toMatchObject({ ok: false, error: 'err.diamond_only' });
    expect(applyCommand(g, { type: 'buy_decor', id: 'helipad_sultan' })).toMatchObject({ ok: false, error: 'err.diamond_only' });
    expect(applyCommand(g, { type: 'set_room_theme', roomId: room.id, theme: 'gaming_rgb' })).toMatchObject({ ok: false, error: 'err.diamond_only' });

    g.diamonds = 1000;
    for (const id of [
      'golden_frame',
      'decor_kucing_oren',
      'decor_kolam_koi',
      'decor_vespa_klasik',
      'decor_mobil_sport',
      'decor_rooftop_taman',
      'decor_helipad_sultan',
      'decor_lampu_gantung',
      'decor_air_mancur',
      'decor_patung',
      'theme_gaming_rgb',
      'theme_villa_bali',
      'theme_loft_industrial',
    ] as const) {
      expect(applyCommand(g, { type: 'redeem_diamond', itemId: id }).ok).toBe(true);
      expect(ownsDiamondItem(g, id)).toBe(true);
      expect(applyCommand(g, { type: 'redeem_diamond', itemId: id })).toMatchObject({ ok: false, error: 'err.already_has' });
    }
    expect(g.decor.goldenFrame).toBe(true);
    expect(hasDecor(g, 'kucing_oren')).toBe(true);
    expect(hasDecor(g, 'helipad_sultan')).toBe(true);
    expect(hasRoomTheme(g, 'gaming_rgb')).toBe(true);

    // Batas wajar anti-P2W tetap terjaga meski seluruh dekor eksklusif dibeli
    const fx = decorEffects(g);
    expect(fx.appeal).toBeLessThanOrEqual(25);
    expect(fx.prospectMult).toBeLessThanOrEqual(1.45);
    expect(fx.securityMult).toBeGreaterThanOrEqual(0.7);
  });

  it('fitur QoL permanen: Auto-Screening, Asisten Pintar, dan Slot Preset Tema', () => {
    const g = game();
    g.progress.xp = 5000;
    g.finance.cash = 10_000_000;
    g.diamonds = 200;

    // Preset terkunci sebelum dibeli
    expect(applyCommand(g, { type: 'save_decor_preset', slot: 0 })).toMatchObject({ ok: false, error: 'err.preset_locked' });
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'decor_presets' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'apply_decor_preset', slot: 0 })).toMatchObject({ ok: false, error: 'err.no_preset' });

    // Buka fasad & simpan preset slot 0, ubah fasad, lalu terapkan kembali 1 klik
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'facade_sultan' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'save_decor_preset', slot: 0, name: 'Sultan Mode' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'set_facade', color: 'mint' }).ok).toBe(true);
    expect(g.decor.facade).toBe('mint');
    expect(applyCommand(g, { type: 'apply_decor_preset', slot: 0 }).ok).toBe(true);
    expect(g.decor.facade).toBe('sultan');

    // Auto-Screening langsung menyaring calon yang sudah menunggu & calon baru
    for (let d = 0; d < 10 && g.prospects.length === 0; d++) advanceDay(g);
    expect(g.prospects.length).toBeGreaterThan(0);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'auto_screen' }).ok).toBe(true);
    expect(g.world.autoScreen).toBe(true);
    expect(g.prospects.every((p) => !!p.screened)).toBe(true);

    // Asisten Pintar aktifkan autoSupply & autoCare dan top up otomatis di <35%
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'smart_assist' }).ok).toBe(true);
    expect(g.world.smartAssist).toBe(true);
    expect(g.automation?.autoSupply).toBe(true);
    expect(g.automation?.autoCare).toBe(true);
    g.supplies.token = 30;
    advanceDay(g);
    expect(g.supplies.token).toBe(100);
  });

  it('konsumabel premium: Asuransi Anti-Sial, Surat Kontrak Emas, & Voucher Ganti Nama', () => {
    const g = game();
    g.diamonds = 150;

    // Asuransi Anti-Sial 30 hari (maks. 90 hari) mencegah event keamanan & perbaikan
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'anti_sial_30d' }).ok).toBe(true);
    expect((g.events.flags.anti_sial ?? 0) - g.clock.elapsedDays).toBe(30);
    const evs = eligibleEvents(g, new Rng(g.rng));
    expect(evs.some((e) => e.def.cat === 'keamanan' || e.def.cat === 'perbaikan')).toBe(false);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'anti_sial_30d' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'anti_sial_30d' }).ok).toBe(true);
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'anti_sial_30d' })).toMatchObject({ ok: false, error: 'err.anti_sial_max' });

    // Surat Kontrak Emas: pilih penghuni, batal pamit tidak_betah, reliability >= 0.95
    const t0 = Object.values(g.tenants)[0]!;
    t0.satisfaction = 30;
    t0.payReliability = 0.5;
    t0.status = 'pamit';
    t0.leaveReason = 'tidak_betah';
    const stayBefore = t0.plannedStayMonths;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'golden_lease', tenantId: t0.id }).ok).toBe(true);
    expect(t0.status).toBe('tinggal');
    expect(t0.payReliability).toBeGreaterThanOrEqual(0.95);
    expect(t0.satisfaction).toBeGreaterThanOrEqual(88);
    expect(t0.plannedStayMonths).toBe(stayBefore + 6);

    // Voucher Ganti Nama Kost & Juragan tanpa syarat level/kas & blokir kata kasar
    g.finance.cash = 0;
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rename_voucher', kostName: 'Kost Anjing', playerName: 'Bram' })).toMatchObject({ ok: false, error: 'err.profanity' });
    expect(applyCommand(g, { type: 'redeem_diamond', itemId: 'rename_voucher', kostName: 'Kost Sultan Elite', playerName: 'Juragan Bram' }).ok).toBe(true);
    expect(g.properties[0]!.name).toBe('Kost Sultan Elite');
    expect(g.player.name).toBe('Juragan Bram');
  });
});
