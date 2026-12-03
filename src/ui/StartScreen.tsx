import { AnnouncementBar } from './AnnouncementBar';
import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { formatDateShort, formatRupiah } from '../i18n/format';
import { parseIso } from '../engine/calendar';
import { CITY_BY_ID, START_CITY } from '../data/cities';
import type { PlayerGender, RoomType } from '../engine/types';
import type { CloudSaveMeta } from '../online';
import { nameProblem } from '../online/profanity';
import { OnlineSheet } from './sheets/OnlineSheet';
import { FeedbackBox, FeedbackModal } from './FeedbackBox';
import { Watermark } from './Watermark';
import { store, useStore } from './store';
import { StartBackdrop } from './StartBackdrop';

function randomSeed(): string {
  return `KOST-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function StartScreen() {
  const s = useStore();
  const archive = s.legacy.load();
  const [gender, setGender] = useState<PlayerGender>('ibu');
  const [name, setName] = useState('Sri');
  const [kost, setKost] = useState('Kost Melati');
  const [type, setType] = useState<RoomType>('putri');
  const [useLegacy, setUseLegacy] = useState(archive.unlockedPerks.length > 0);
  const [showOnline, setShowOnline] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [err, setErr] = useState('');
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudErr, setCloudErr] = useState('');
  const [loadingSlot, setLoadingSlot] = useState<string | null>(null);
  const slots = s.saves.list();
  const onlineUser = s.online.currentUser();
  const isLoggedIn = Boolean(onlineUser && !onlineUser.isGuest);
  const restoringAuth = Boolean(s.online.isRestoringAuth?.());

  const refreshCloudSaves = async () => {
    if (!onlineUser || onlineUser.isGuest) {
      setCloudSaves([]);
      return;
    }
    setCloudLoading(true);
    setCloudErr('');
    const r = await s.online.listCloudSaves();
    setCloudLoading(false);
    if (!r.ok) {
      setCloudErr(t(r.error ?? 'err.network'));
      return;
    }
    setCloudSaves(r.data ?? []);
  };

  useEffect(() => {
    if (isLoggedIn) void refreshCloudSaves();
    else setCloudSaves([]);
  }, [isLoggedIn, onlineUser?.id]);

  const loadCloudSlot = async (slot: string) => {
    setErr('');
    setLoadingSlot(slot);
    const r = await s.online.downloadCloudSave(slot);
    setLoadingSlot(null);
    if (!r.ok || !r.data) {
      setErr(t(r.error ?? 'err.cloud_missing'));
      return;
    }
    store.loadState(r.data, { slot, updatedAt: cloudSaves.find((c) => c.slot === slot)?.updatedAt ?? '' });
  };

  const migrateLocalToCloud = async (slot: string) => {
    const st = store.saves.load(slot as 'auto' | '1' | '2' | '3');
    if (!st) return;
    setErr('');
    setLoadingSlot(`migrate:${slot}`);
    const r = await s.online.uploadCloudSave(slot, st);
    setLoadingSlot(null);
    if (!r.ok) {
      setErr(t(r.error ?? 'err.network'));
      return;
    }
    await refreshCloudSaves();
  };

  const selectedCity = CITY_BY_ID[START_CITY];
  const titlePrefix = gender === 'ibu' ? 'Bu' : 'Pak';
  const displayKost = (kost.trim() || 'Kost Tanpa Nama').toUpperCase();
  const displayOwner = `${titlePrefix} ${name.trim() || '...'}`;

  // Nama panggilan wajib (2-20 huruf); nama kost boleh kosong (bawaan), tetapi bila diisi harus 3-30 huruf dan santun.
  const nameErr = nameProblem(name, 2, 20);
  const kostErr = kost.trim() ? nameProblem(kost, 3, 30) : null;

  const start = () => {
    if (nameErr || kostErr) {
      setErr(t((nameErr ?? kostErr)!));
      return;
    }
    if (!isLoggedIn) {
      setErr('Game Full Online: Silakan masuk dengan Google atau Email terlebih dahulu agar data permainan tersimpan aman.');
      setShowOnline(true);
      return;
    }
    // Hanya ada satu slot Cloud otomatis: jangan menimpa kost yang sedang berjalan tanpa persetujuan.
    if ((cloudSaves.length > 0 || slots.length > 0) && typeof window !== 'undefined' && !window.confirm(t('start.overwrite_cloud'))) return;
    store.newGame({
      seed: randomSeed(),
      playerName: displayOwner,
      playerGender: gender,
      kostName: kost.trim() || 'Kost Tanpa Nama',
      kostType: type,
      difficulty: 'normal',
      mode: 'cerita',
      cityId: START_CITY,
      generation: archive.generations + 1,
      legacyPerks: useLegacy ? archive.unlockedPerks : [],
    });
  };

  const opt = <T extends string>(cur: T, set: (v: T) => void, values: T[], prefix: string) => (
    <div class="seg" role="radiogroup">
      {values.map((v) => (
        <button type="button" role="radio" aria-checked={cur === v} class={cur === v ? 'on' : ''} onClick={() => set(v)}>
          {t(`${prefix}.${v}`)}
        </button>
      ))}
    </div>
  );

  if (restoringAuth) {
    return (
      <div class="start-screen">
        <StartBackdrop />
        <main class="start">
          <header class="start-hero">
            <div class="start-emblem">
              <h1>{t('app.title').toUpperCase()}</h1>
            </div>
            <p class="tagline">{t('app.tagline')}</p>
          </header>
          <div class="online-welcome-card embedded-gate">
            <div class="auth-hero-icon" aria-hidden="true">🔄</div>
            <h2 class="auth-hero-title">Memverifikasi Sesi...</h2>
            <p class="auth-hero-subtitle">Sedang menyambungkan akun online dan mengambil data juragan dari Supabase.</p>
          </div>
        </main>
        <Watermark variant="footer" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div class="start-screen">
        <StartBackdrop />
        <main class="start">
          <header class="start-hero">
            <div class="start-emblem">
              <h1>{t('app.title').toUpperCase()}</h1>
            </div>
            <p class="tagline">{t('app.tagline')}</p>
          </header>
          <OnlineSheet embedded />
        </main>
        <AnnouncementBar />
        <Watermark variant="footer" onFeedback={() => setShowFeedback(true)} />
        {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
      </div>
    );
  }

  return (
    <div class="start-screen">
      <StartBackdrop />
      <main class="start">
        <header class="start-hero">
          <div class="start-emblem">
            <h1>{t('app.title').toUpperCase()}</h1>
          </div>
          <p class="tagline">{t('app.tagline')}</p>
        </header>

        <div class="start-grid">
          <section class="card start-card">
            <div class="row between">
              <h2>{t('start.new')}</h2>
              <span class="tag gold">{displayOwner}</span>
            </div>

            <div class="sign-preview" aria-hidden="true">
              <b>{displayKost}</b>
              <small>{t('scene.sign', { type: t(`roomtype.${type}`).toUpperCase() })}</small>
            </div>

            <div class="start-fields">
              <label>{t('start.you_are')}{opt(gender, setGender, ['ibu', 'bapak'], 'player')}</label>
              <label>{t('start.kost_type')}{opt(type, setType, ['putri', 'putra', 'campur'], 'roomtype')}</label>
            </div>

            <div class="start-fields">
              <label>{t('start.name')}
                <input value={name} maxLength={20} aria-invalid={!!nameErr} class={nameErr ? 'invalid' : ''} onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); }} />
                {nameErr && <small class="field-error">{t(nameErr)}</small>}
              </label>
              <label>{t('start.kost_name')}
                <input value={kost} maxLength={30} aria-invalid={!!kostErr} class={kostErr ? 'invalid' : ''} onInput={(e) => { setKost((e.target as HTMLInputElement).value); setErr(''); }} />
                {kostErr && <small class="field-error">{t(kostErr)}</small>}
              </label>
            </div>

            <div class="start-subcard">
              <div class="row between" style="align-items:center;">
                <b>📍 {t('start.city_fixed', { city: selectedCity.name })}</b>
              </div>
              <p class="hint" style="margin:2px 0 0;">
                {selectedCity.district} · {selectedCity.tagline}. {t('start.city_more')}
              </p>
              <div class="start-facts">
                <span>💰 {t('start.fact_cash')}: <b>Rp {(selectedCity.startCash / 1_000_000).toFixed(0)} Jt</b></span>
                <span>👥 {t('start.fact_tenants')}: <b>{selectedCity.startTenants}</b></span>
              </div>
            </div>

            <button class="primary start-cta" disabled={!!(nameErr || kostErr)} onClick={start}>{t('start.go')}</button>
          </section>

          <div class="start-side">
            <section class="card start-card">
              <div class="row between" style="align-items:center;">
                <h2>{t('start.continue')} (Cloud)</h2>
                <button
                  type="button"
                  onClick={() => void refreshCloudSaves()}
                  disabled={cloudLoading}
                  style="padding:4px 10px;font-size:0.78rem;"
                >
                  ↻ Segarkan
                </button>
              </div>
              {cloudLoading && <p class="hint">☁️ Memuat simpanan Cloud...</p>}
              {!cloudLoading && cloudErr && (
                <div class="stack" style="gap:6px;">
                  <p class="error">{cloudErr}</p>
                  <button type="button" onClick={() => void refreshCloudSaves()}>Coba Lagi</button>
                </div>
              )}
              {!cloudLoading && !cloudErr && cloudSaves.length === 0 && (
                <p class="hint">Belum ada simpanan Cloud. Mulai kost baru di sebelah kiri — progres akan tersimpan otomatis ke server.</p>
              )}
              <ul class="plain">
                {cloudSaves.map((cs) => (
                  <li class="save-item">
                    <div>
                      <b>🏠 {cs.kostName}</b>
                      <small class="hint">
                        {t(`city.${cs.cityId}`)} · {formatDateShort(parseIso(cs.gameDate))} · {formatRupiah(cs.netWorth)} · {t(`slot.${cs.slot}`, { n: cs.slot })}
                      </small>
                    </div>
                    <button
                      class="primary"
                      disabled={loadingSlot !== null}
                      onClick={() => void loadCloudSlot(cs.slot)}
                    >
                      {loadingSlot === cs.slot ? '...' : t('save.load')}
                    </button>
                  </li>
                ))}
              </ul>
              {!cloudLoading && cloudSaves.length === 0 && slots.length > 0 && (
                <div style="margin-top:8px;padding:10px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;display:grid;gap:6px;">
                  <small class="hint" style="color:#334155;">Ditemukan simpanan lama di perangkat ini. Migrasikan ke Cloud agar tersimpan online:</small>
                  <div class="row wrap" style="gap:6px;">
                    {slots.map((ls) => (
                      <button
                        type="button"
                        disabled={loadingSlot !== null}
                        onClick={() => void migrateLocalToCloud(ls.slot)}
                        style="font-size:0.78rem;padding:5px 10px;"
                      >
                        {loadingSlot === `migrate:${ls.slot}` ? 'Mengunggah...' : `☁️ Migrasikan ${ls.kostName} (${t(`slot.${ls.slot}`, { n: ls.slot })})`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {err && <p class="error">{err}</p>}
            </section>

            <section class="card start-card stack">
              <div class="row between">
                <h2>{t('online.title')}</h2>
                <span class="tag alt">🟢 {onlineUser!.username}</span>
              </div>
              <small class="hint">✅ Akun online aktif · Auto Cloud Save nyala. Progres tersinkronisasi ke Supabase Cloud & Leaderboard.</small>
              <div class="row wrap" style="gap:8px;">
                <button type="button" class="primary" style="flex:1;" onClick={() => setShowOnline(true)}>
                  🏆 {t('online.open_btn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void s.online.signOut().then(() => s.notifyOnline());
                  }}
                >
                  🚪 {t('auth.logout')}
                </button>
              </div>
            </section>

            {archive.generations > 0 && (
              <section class="card start-card legacy-card">
                <div class="row between">
                  <h2>{t('legacy.family_title')}</h2>
                  <span class="tag gold">{t('legacy.generation', { n: archive.generations + 1 })}</span>
                </div>
                <small class="hint">{t('legacy.family_best', { score: archive.bestScore })}</small>
                {archive.unlockedPerks.length > 0 && (
                  <label class="row">
                    <input type="checkbox" checked={useLegacy} onChange={(e) => setUseLegacy((e.target as HTMLInputElement).checked)} />
                    <span>{t('legacy.use_perks')}</span>
                  </label>
                )}
                {archive.unlockedPerks.length > 0 && (
                  <div class="tags">
                    {archive.unlockedPerks.map((p) => (
                      <span class="tag alt" title={t(`perkdesc.${p}`)}>{t(`perk.${p}`)}</span>
                    ))}
                  </div>
                )}
                {archive.history.length > 0 && (
                  <details>
                    <summary>{t('legacy.history_title')} ({archive.history.length})</summary>
                    <ul class="plain">
                      {archive.history.map((h) => (
                        <li class="row between">
                          <small><b>Gen {h.generation}: {h.kostName}</b> · {t(`grade.${h.grade}`)} · {formatRupiah(h.netWorth)}</small>
                          <small><b>{h.score}</b></small>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>
            )}
            <section class="card start-card">
              <FeedbackBox compact />
            </section>
          </div>
        </div>
      </main>
      <AnnouncementBar />
      <Watermark variant="footer" onFeedback={() => setShowFeedback(true)} />
      {showOnline && (
        <OnlineSheet onClose={() => setShowOnline(false)} />
      )}
      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
    </div>
  );
}
