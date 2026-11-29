import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCommand } from '../src/engine/commands';
import { advanceDay } from '../src/engine/game';
import { createNewGame, type NewGameOptions } from '../src/engine/newGame';
import {
  buildSubmissionFromState,
  LocalOnlineAdapter,
  SupabaseOnlineAdapter,
  validateSanity,
  validateSubmission,
  verifyReplay,
  weeklyChallengeInfo,
  type ReplayAction,
} from '../src/online';
import type { StorageLike } from '../src/save';
import { LegacyStore } from '../src/save/legacy';

const ROOT = join(import.meta.dirname, '..');

function memStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('v1.3: Infrastruktur Vercel + Supabase', () => {
  it('berkas konfigurasi deploy & SQL tersedia lengkap', () => {
    for (const rel of ['vercel.json', '.env.example', 'supabase/schema.sql', 'api/health.ts', 'api/leaderboard/index.ts', 'api/leaderboard/submit.ts']) {
      expect(existsSync(join(ROOT, rel)), rel).toBe(true);
    }
    const sql = readFileSync(join(ROOT, 'supabase/schema.sql'), 'utf8');
    expect(sql).toContain('enable row level security');
    expect(sql).toContain('leaderboard_entries');
    expect(sql).toContain('cloud_saves');
    const vj = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')) as { outputDirectory: string };
    expect(vj.outputDirectory).toBe('dist');
  });

  it('seed mingguan global konsisten pada tanggal yang sama', () => {
    const d1 = new Date('2026-11-29T10:00:00Z');
    const d2 = new Date('2026-11-29T22:00:00Z');
    const a = weeklyChallengeInfo(d1);
    const b = weeklyChallengeInfo(d2);
    expect(a).toEqual(b);
    expect(a.seed.startsWith('PEKAN-')).toBe(true);
  });
});

describe('v1.3: Validasi Anti-Cheat & Replay Deterministik', () => {
  it('validateSanity menolak skor yang dimanipulasi di luar batas logis', () => {
    const legit = validateSanity({
      category: 'net_worth',
      scopeKey: 'bandung',
      kostName: 'Kost Melati',
      cityId: 'bandung',
      seed: 'ABC',
      score: 25_000_000,
      elapsedDays: 30,
      roomsCount: 6,
      level: 2,
      reputation: 60,
    });
    expect(legit.ok).toBe(true);

    const hackedMoney = validateSanity({
      category: 'net_worth',
      scopeKey: 'bandung',
      kostName: 'Kost Melati',
      cityId: 'bandung',
      seed: 'ABC',
      score: 999_000_000_000,
      elapsedDays: 5,
      roomsCount: 6,
      level: 2,
      reputation: 60,
    });
    expect(hackedMoney).toMatchObject({ ok: false, reason: 'err.cheat_sanity' });

    const unwonChallenge = validateSanity({
      category: 'challenge',
      scopeKey: 'kost_sepi',
      kostName: 'Kost Sepi',
      cityId: 'bandung',
      seed: 'CH-1',
      score: 20,
      elapsedDays: 20,
      roomsCount: 6,
      level: 2,
      reputation: 50,
      challengeId: 'kost_sepi',
      challengeStatus: 'active',
    });
    expect(unwonChallenge).toMatchObject({ ok: false, reason: 'err.cheat_requirement' });
  });

  it('verifyReplay memverifikasi simulasi asli (verified=true) dan menolak skor palsu', () => {
    const opts: NewGameOptions = {
      seed: 'replay-tes',
      playerName: 'Bu Sri',
      playerGender: 'ibu',
      kostName: 'Kost Asli',
      kostType: 'campur',
      difficulty: 'normal',
      mode: 'bebas',
      cityId: 'bandung',
    };
    const g = createNewGame(opts);
    const actions: ReplayAction[] = [];

    for (let d = 0; d < 35; d++) {
      advanceDay(g);
      for (const p of [...g.prospects]) {
        const cmd = { type: 'accept_prospect' as const, id: p.id };
        if (applyCommand(g, cmd).ok) actions.push({ day: g.clock.elapsedDays, cmd });
      }
      for (const ev of [...g.events.pending]) {
        const cmd = { type: 'choose_event' as const, pendingId: ev.id, choice: 0 };
        if (applyCommand(g, cmd).ok) actions.push({ day: g.clock.elapsedDays, cmd });
      }
      const col = { type: 'collect_all' as const };
      if (applyCommand(g, col).ok) actions.push({ day: g.clock.elapsedDays, cmd: col });
    }

    const req = buildSubmissionFromState(g, 'net_worth', {
      options: opts,
      targetDays: g.clock.elapsedDays,
      actions,
    });

    const verifiedRes = verifyReplay(req);
    expect(verifiedRes).toMatchObject({ ok: true, verified: true });

    // Edit skor menjadi lebih tinggi secara curang -> harus ditolak
    const tampered = { ...req, score: req.score + 20_000_000 };
    expect(validateSubmission(tampered)).toMatchObject({ ok: false, reason: 'err.replay_mismatch' });
  });
});

describe('v1.3: Online Client (Auth, Cloud Save, Leaderboard)', () => {
  it('daftar, masuk, gagal kata sandi salah, tamu, cloud save, dan peringkat berjalan utuh', async () => {
    const api = new LocalOnlineAdapter(memStorage());
    expect(api.currentUser()).toBeNull();

    // Daftar & cegah duplikat
    const reg = await api.signUp('juragan@kost.id', 'rahasia123', 'Bu_Sari', 'yogyakarta');
    expect(reg.ok).toBe(true);
    expect(api.currentUser()?.username).toBe('Bu_Sari');

    const dup = await api.signUp('juragan@kost.id', 'rahasia123', 'Bu_Sari', 'bandung');
    expect(dup).toMatchObject({ ok: false, error: 'err.auth_exists' });

    await api.signOut();
    expect(api.currentUser()).toBeNull();

    const wrong = await api.signIn('juragan@kost.id', 'salahhhh');
    expect(wrong).toMatchObject({ ok: false, error: 'err.auth_wrong' });

    const okLogin = await api.signIn('juragan@kost.id', 'rahasia123');
    expect(okLogin.ok).toBe(true);

    // Cloud save upload -> list -> download -> delete
    const g = createNewGame({
      seed: 'cloud-1',
      playerName: 'Bu Sari',
      playerGender: 'ibu',
      kostName: 'Kost Jogja Asri',
      kostType: 'putri',
      difficulty: 'normal',
      mode: 'cerita',
      cityId: 'yogyakarta',
    });
    const up = await api.uploadCloudSave('1', g);
    expect(up.ok).toBe(true);
    const list = await api.listCloudSaves();
    expect(list.data?.length).toBe(1);
    const dl = await api.downloadCloudSave('1');
    expect(dl.ok).toBe(true);
    expect(dl.data?.properties[0]?.name).toBe('Kost Jogja Asri');

    // Submit skor valid ke leaderboard
    const sub = buildSubmissionFromState(g, 'net_worth', { options: {
      seed: 'cloud-1',
      playerName: 'Bu Sari',
      playerGender: 'ibu',
      kostName: 'Kost Jogja Asri',
      kostType: 'putri',
      difficulty: 'normal',
      mode: 'cerita',
      cityId: 'yogyakarta',
    }, targetDays: 0, actions: [] });
    const lbRes = await api.submitScore(sub);
    expect(lbRes.ok).toBe(true);
    expect(lbRes.data?.verified).toBe(true);

    const board = await api.fetchLeaderboard('net_worth', 'yogyakarta');
    expect(board.ok).toBe(true);
    expect(board.data?.some((x) => x.username === 'Bu_Sari')).toBe(true);

    await api.deleteCloudSave('1');
    expect((await api.listCloudSaves()).data?.length).toBe(0);

    // Tamu tidak diizinkan unggah cloud save
    await api.signOut();
    await api.signInGuest('Pengunjung');
    expect(await api.listCloudSaves()).toMatchObject({ ok: false, error: 'err.auth_required' });
  });

  it('Prioritas 1: Filter kata kasar menolak nama kotor di pendaftaran dan submit', async () => {
    const api = new LocalOnlineAdapter(memStorage());
    const badUser = await api.signUp('test@kost.id', 'rahasia123', 'k0nt0l_juragan');
    expect(badUser).toMatchObject({ ok: false, error: 'err.auth_profanity' });

    // Sanity check validasi nama kost mengandung kata kasar
    const badKostSanity = validateSanity({
      category: 'net_worth',
      scopeKey: 'bandung',
      kostName: 'Kost Bajingan',
      cityId: 'bandung',
      seed: 'TEST',
      score: 10_000_000,
      elapsedDays: 10,
      roomsCount: 4,
      level: 1,
      reputation: 50,
    });
    expect(badKostSanity).toMatchObject({ ok: false, reason: 'err.auth_profanity' });
  });

  it('Prioritas 1: Alur lupa kata sandi & masuk OAuth berjalan mulus', async () => {
    const api = new LocalOnlineAdapter(memStorage());
    await api.signUp('pemilik@kost.id', 'passwordLama', 'Juragan_Baik');
    await api.signOut();

    // Lupa kata sandi
    const forgot = await api.resetPassword?.('pemilik@kost.id');
    expect(forgot?.ok).toBe(true);

    // Masuk via OAuth Google
    const google = await api.signInWithOAuth?.('google');
    expect(google?.ok).toBe(true);
    expect(api.currentUser()?.username).toContain('Google');

    // Update kata sandi
    const update = await api.updatePassword?.('passwordBaru123');
    expect(update?.ok).toBe(true);
  });
});

describe('Tahap 1: Supabase Token Refresh & Auto-Retry 401', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const cfg = {
    url: 'https://demo.supabase.co',
    anonKey: 'anon-key',
    apiBase: '/api',
  };

  function jsonRes(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  it('signIn menyimpan refreshToken dan expiresAt di storage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/auth/v1/token?grant_type=password')) {
          return jsonRes({
            access_token: 'tok-awal',
            refresh_token: 'ref-awal',
            expires_in: 3600,
            user: { id: 'u1', email: 'juragan@kost.id' },
          });
        }
        return jsonRes([{ username: 'Bu_Sri', city_id: 'bandung' }]);
      }),
    );

    const api = new SupabaseOnlineAdapter(cfg, memStorage());
    const r = await api.signIn('juragan@kost.id', 'rahasia123');
    expect(r.ok).toBe(true);
    expect(r.data?.refreshToken).toBe('ref-awal');
    expect(typeof r.data?.expiresAt).toBe('number');
    expect((r.data?.expiresAt ?? 0) > Date.now()).toBe(true);
  });

  it('proactive refresh memperbarui token sebelum kedaluwarsa saat memanggil listCloudSaves', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'juragan@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-lama',
          refreshToken: 'ref-lama',
          expiresAt: Date.now() + 30_000,
        },
      }),
    );

    const authHeaders: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        return jsonRes({ access_token: 'tok-baru', refresh_token: 'ref-baru', expires_in: 3600 });
      }
      if (url.includes('/rest/v1/cloud_saves')) {
        const h = (init?.headers ?? {}) as Record<string, string>;
        authHeaders.push(h.Authorization ?? '');
        return jsonRes([]);
      }
      return jsonRes({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const api = new SupabaseOnlineAdapter(cfg, store);
    await new Promise((r) => setTimeout(r, 0));
    const res = await api.listCloudSaves();
    expect(res.ok).toBe(true);
    expect(authHeaders).toContain('Bearer tok-baru');
    expect(api.currentUser()?.accessToken).toBe('tok-baru');
    expect(api.currentUser()?.refreshToken).toBe('ref-baru');
  });

  it('reactive 401 retry me-refresh token dan mengulang request cloud_saves', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'juragan@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-lama',
          refreshToken: 'ref-lama',
          expiresAt: Date.now() + 3_000_000,
        },
      }),
    );

    let cloudCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/cloud_saves')) {
        cloudCalls++;
        if (cloudCalls === 1) return jsonRes({ message: 'JWT expired' }, 401);
        return jsonRes([
          {
            slot: 'auto',
            kost_name: 'Kost Melati',
            city_id: 'bandung',
            game_date: '2026-01-10',
            elapsed_days: 5,
            net_worth: 15_000_000,
            updated_at: '2026-01-10T00:00:00Z',
          },
        ]);
      }
      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        return jsonRes({ access_token: 'tok-segar', refresh_token: 'ref-segar', expires_in: 3600 });
      }
      return jsonRes({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const api = new SupabaseOnlineAdapter(cfg, store);
    const res = await api.listCloudSaves();
    expect(res.ok).toBe(true);
    expect(res.data?.length).toBe(1);
    expect(cloudCalls).toBe(2);
    expect(api.currentUser()?.accessToken).toBe('tok-segar');
  });

  it('refresh token ditolak (401) menghapus sesi dan mengembalikan err.auth_required', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'juragan@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-lama',
          refreshToken: 'ref-hangus',
          expiresAt: Date.now() + 10_000,
        },
      }),
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonRes({ error: 'invalid_grant' }, 401)),
    );

    const api = new SupabaseOnlineAdapter(cfg, store);
    const res = await api.listCloudSaves();
    expect(res).toMatchObject({ ok: false, error: 'err.auth_required' });
    expect(api.currentUser()).toBeNull();
  });

  it('single-flight deduplication hanya mengirim 1 request refresh untuk panggilan paralel', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'juragan@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-lama',
          refreshToken: 'ref-lama',
          expiresAt: Date.now() + 3_000_000,
        },
      }),
    );

    let refreshCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
        refreshCount++;
        await new Promise((r) => setTimeout(r, 15));
        return jsonRes({ access_token: 'tok-unik', refresh_token: 'ref-unik', expires_in: 3600 });
      }
      return jsonRes({});
    });
    vi.stubGlobal('fetch', fetchMock);

    const api = new SupabaseOnlineAdapter(cfg, store);
    // Paksa expiresAt masuk jendela refresh setelah konstruktor
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'juragan@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-lama',
          refreshToken: 'ref-lama',
          expiresAt: Date.now() + 10_000,
        },
      }),
    );

    const [a, b] = await Promise.all([api.ensureValidSession(), api.ensureValidSession()]);
    expect(refreshCount).toBe(1);
    expect(a?.accessToken).toBe('tok-unik');
    expect(b?.accessToken).toBe('tok-unik');
  });
});

describe('Tahap 2 & 3: Profil Juragan, Player Meta, & Server Daily Reward', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const cfg = {
    url: 'https://demo.supabase.co',
    anonKey: 'anon-key',
    apiBase: '/api',
  };

  function jsonRes(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  it('schema.sql menyertakan player_meta dan endpoint api/daily-reward/claim.ts tersedia', () => {
    expect(existsSync(join(ROOT, 'api/daily-reward/claim.ts'))).toBe(true);
    const sql = readFileSync(join(ROOT, 'supabase/schema.sql'), 'utf8');
    expect(sql).toContain('player_meta');
    expect(sql).toContain('daily_reward');
    expect(sql).toContain('legacy_archive');
  });

  it('LocalOnlineAdapter.updateProfile memvalidasi nama unik, profanity, dan memperbarui sesi', async () => {
    const api = new LocalOnlineAdapter(memStorage());
    await api.signUp('satu@kost.id', 'rahasia123', 'JuraganSatu', 'bandung');
    await api.signOut();
    await api.signUp('dua@kost.id', 'rahasia123', 'JuraganDua', 'jakarta');

    const bad = await api.updateProfile('anjing_kasar', 'bandung');
    expect(bad).toMatchObject({ ok: false, error: 'err.auth_profanity' });

    const dup = await api.updateProfile('juragansatu', 'bandung');
    expect(dup).toMatchObject({ ok: false, error: 'err.auth_username_taken' });

    const ok = await api.updateProfile('Bu_Sari_Baru', 'yogyakarta');
    expect(ok.ok).toBe(true);
    expect(api.currentUser()?.username).toBe('Bu_Sari_Baru');
    expect(api.currentUser()?.cityId).toBe('yogyakarta');
  });

  it('SupabaseOnlineAdapter.updateProfile mengecek duplikat neq dan melakukan PATCH profiles', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'NamaLama',
          email: 'u1@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-valid',
          refreshToken: 'ref-valid',
          expiresAt: Date.now() + 3_000_000,
        },
      }),
    );

    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, method: init?.method ?? 'GET' });
        if (url.includes('/rest/v1/profiles') && (!init?.method || init.method === 'GET')) {
          return jsonRes([]);
        }
        if (url.includes('/rest/v1/profiles') && init?.method === 'PATCH') {
          return jsonRes({});
        }
        return jsonRes({}, 404);
      }),
    );

    const api = new SupabaseOnlineAdapter(cfg, store);
    const res = await api.updateProfile('Juragan_Keren', 'surabaya');
    expect(res.ok).toBe(true);
    expect(api.currentUser()?.username).toBe('Juragan_Keren');
    expect(api.currentUser()?.cityId).toBe('surabaya');
    expect(calls.some((c) => c.url.includes('id=neq.u1'))).toBe(true);
    expect(calls.some((c) => c.method === 'PATCH' && c.url.includes('id=eq.u1'))).toBe(true);
  });

  it('SupabaseOnlineAdapter.fetchPlayerMeta dan savePlayerMeta menangani 200 & fallback 404 dengan aman', async () => {
    const store = memStorage();
    store.setItem(
      'nge-kost:supabase:session',
      JSON.stringify({
        user: {
          id: 'u1',
          username: 'Bu_Sri',
          email: 'u1@kost.id',
          isGuest: false,
          cityId: 'bandung',
          accessToken: 'tok-valid',
          refreshToken: 'ref-valid',
          expiresAt: Date.now() + 3_000_000,
        },
      }),
    );

    let mode: '404' | '200' = '404';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (mode === '404') return jsonRes({ message: 'Not Found' }, 404);
        return jsonRes([
          {
            daily_reward: { lastClaimDate: '2026-11-30', streak: 3, totalClaimed: 3 },
            legacy_archive: { generations: 2, bestScore: 700, unlockedPerks: ['nama_harum'], history: [] },
          },
        ]);
      }),
    );

    const api = new SupabaseOnlineAdapter(cfg, store);
    const fallbackFetch = await api.fetchPlayerMeta();
    expect(fallbackFetch).toEqual({ ok: true, data: {} });

    const fallbackSave = await api.savePlayerMeta({
      dailyReward: { lastClaimDate: '2026-11-30', streak: 1, totalClaimed: 1 },
    });
    expect(fallbackSave.ok).toBe(true);

    mode = '200';
    const okFetch = await api.fetchPlayerMeta();
    expect(okFetch.ok).toBe(true);
    expect(okFetch.data?.dailyReward?.streak).toBe(3);
    expect(okFetch.data?.legacyArchive?.generations).toBe(2);
  });

  it('LegacyStore.mergeRemote menggabungkan generasi, bestScore, perks, dan history tanpa duplikat', () => {
    const legacy = new LegacyStore(memStorage());
    const rec1 = {
      id: 'leg-1',
      generation: 1,
      kostName: 'Kost Melati',
      playerName: 'Bu Sri',
      years: 1,
      netWorth: 25_000_000,
      reputation: 70,
      level: 4,
      achievements: 2,
      storiesDone: 1,
      score: 420,
      grade: 'terpercaya' as const,
      style: 'perintis' as const,
      retiredAt: { y: 2027, m: 1, d: 5 },
    };
    legacy.record(rec1);

    const merged = legacy.mergeRemote({
      generations: 2,
      bestScore: 680,
      unlockedPerks: ['modal_warisan'],
      history: [
        rec1,
        {
          id: 'leg-2',
          generation: 2,
          kostName: 'Kost Mawar',
          playerName: 'Bu Sri',
          years: 2,
          netWorth: 65_000_000,
          reputation: 84,
          level: 8,
          achievements: 5,
          storiesDone: 3,
          score: 680,
          grade: 'panutan' as const,
          style: 'juragan_rakyat' as const,
          retiredAt: { y: 2029, m: 1, d: 5 },
        },
      ],
    });

    expect(merged.generations).toBe(2);
    expect(merged.bestScore).toBe(680);
    expect(merged.unlockedPerks).toContain('nama_harum');
    expect(merged.unlockedPerks).toContain('modal_warisan');
    expect(merged.history.length).toBe(2);
  });
});
