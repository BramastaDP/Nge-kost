import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { formatDateShort } from '../i18n/format';
import type { GameState } from '../engine/types';
import { isDailyRewardClaimable } from '../systems/dailyReward';
import { HudIcon } from './icons';
import { formatClock } from './scene/palette';
import { phoneApps, phoneBadge } from './phoneApps';
import { store } from './store';
import { disablePush, enablePush, fetchVapidKey, isPushEnabled, pushSupported } from '../online/push';
import { quality, applyQualitySetting, type QualitySetting } from './world/quality';
import { applyContrast, applyTextSize, loadContrast, loadTextSize, type TextSize } from './textSize';
import { shareKostCard } from './shareCard';
import { triggerHaptic } from './audio';
import { Watermark } from './Watermark';

interface Props {
  g: GameState;
  hour: number;
  open: (sheet: string | null) => void;
}

/** HP juragan: satu tombol yang membuka layar berisi aplikasi (Misi, Toko, Hias kost, Usaha, Juragan, Peringkat, Absen, Pengaturan, Menu). */
export function PhoneMenu({ g, hour, open }: Props) {
  const [shown, setShown] = useState(false);
  const [page, setPage] = useState<'home' | 'pengaturan'>('home');
  const [gfx, setGfx] = useState<QualitySetting>(quality.setting);
  const pickGfx = (v: QualitySetting): void => {
    let ls: Storage | null = null;
    try { ls = window.localStorage; } catch { ls = null; }
    applyQualitySetting(v, ls); setGfx(v);
  };
  const [tsize, setTsize] = useState<TextSize>(() => { try { return loadTextSize(window.localStorage); } catch { return 'normal'; } });
  const pickText = (v: TextSize): void => {
    let ls: Storage | null = null;
    try { ls = window.localStorage; } catch { ls = null; }
    applyTextSize(v, ls); setTsize(v);
  };
  const [hc, setHc] = useState<boolean>(() => { try { return loadContrast(window.localStorage); } catch { return false; } });
  const toggleContrast = (): void => {
    let ls: Storage | null = null;
    try { ls = window.localStorage; } catch { ls = null; }
    applyContrast(!hc, ls); setHc(!hc);
  };
  // Pengingat harian (opsional): muncul hanya bila peramban mendukung, server punya kunci VAPID, dan pemain masuk akun.
  const [pushOn, setPushOn] = useState(false);
  const [pushAvail, setPushAvail] = useState(false);
  const [pushNote, setPushNote] = useState('');
  useEffect(() => {
    if (page !== 'pengaturan' || !pushSupported()) return;
    let alive = true;
    void (async () => { const [k, on] = await Promise.all([fetchVapidKey(), isPushEnabled()]); if (alive) { setPushAvail(!!k); setPushOn(on); } })();
    return () => { alive = false; };
  }, [page, shown]);
  const togglePush = async (): Promise<void> => {
    const u = (await store.online.ensureValidSession?.()) ?? store.online.currentUser();
    if (!u || u.isGuest || !u.accessToken) { setPushNote('Masuk ke akun online dulu untuk mengaktifkan pengingat.'); return; }
    setPushNote('');
    if (pushOn) { await disablePush(u.accessToken); setPushOn(false); return; }
    const r = await enablePush(u.accessToken);
    if (r.ok) setPushOn(true); else setPushNote(r.error ?? 'Gagal.');
  };
  const apps = phoneApps(g, isDailyRewardClaimable());
  const badge = phoneBadge(apps);

  const close = (): void => { setShown(false); setPage('home'); };
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown]);

  const pick = (sheet: string): void => {
    if (sheet === 'pengaturan') { setPage('pengaturan'); return; }
    close();
    open(sheet);
  };
  const muted = store.audio.isMuted();
  const ambOn = store.audio.isAmbienceOn();
  const [musicOn, setMusicOn] = useState(() => store.audio.isMusicOn());
  const [shareBusy, setShareBusy] = useState(false);

  const handleShareKost = async (): Promise<void> => {
    if (shareBusy) return;
    setShareBusy(true);
    try {
      const uname = store.online.currentUser()?.isGuest ? undefined : store.online.currentUser()?.username;
      const res = await shareKostCard(g, uname);
      if (res.ok) {
        store.audio.play('diamond');
        triggerHaptic('success');
        store.pushToast(res.text, 'pos');
      }
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <>
      <button class="fab hp-btn" aria-label={t('hp.title')} aria-expanded={shown} onClick={() => setShown(true)}>
        <span class="icon"><HudIcon name="hp" size={22} /></span><small>{t('hp.short')}</small>
        {badge > 0 && <span class="badge">{badge}</span>}
      </button>
      {shown && (
        <div class="hp-backdrop" onClick={close}>
          <div class="hp-frame" role="dialog" aria-label={t('hp.title')} onClick={(e) => e.stopPropagation()}>
            <div class="hp-speaker" aria-hidden="true" />
            <div class="hp-status">
              <b>{formatClock(hour)}</b>
              <span>{formatDateShort(g.clock.date)}</span>
              <span class="hp-signal" aria-hidden="true">▂▄▆ {store.isOnline ? '' : '✕'}</span>
            </div>
            {page === 'home' ? (
              <div class="hp-grid">
                {apps.map((a) => (
                  <button class="hp-app" onClick={() => pick(a.sheet)}>
                    <span class={`hp-ico hp-${a.id}`}><HudIcon name={a.icon} size={26} /></span>
                    <small>{t(a.label)}</small>
                    {a.badge > 0 && <span class="badge">{a.badge}</span>}
                    {a.dot && <i class="dot urgent" />}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={() => void handleShareKost()}
                  style="grid-column:1 / -1;margin-top:4px;padding:9px 12px;border-radius:12px;border:1.5px solid #38bdf8;background:linear-gradient(135deg,#0f3d47,#165b63);color:#e0f7ff;font-weight:800;font-size:0.82rem;cursor:pointer;"
                >
                  {shareBusy ? '⏳ Menyiapkan kartu...' : '📸 Pamer Kost (Simpan Kartu & Tautan)'}
                </button>
              </div>
            ) : (
              <div class="hp-settings">
                <h3>{t('hp.settings')}</h3>
                <button class={`hp-toggle ${muted ? '' : 'on'}`} role="switch" aria-checked={!muted} onClick={() => store.toggleMute()}>
                  <HudIcon name={muted ? 'mute' : 'sound'} size={20} /> <span>{t('hp.sound')}</span><b>{muted ? t('hp.off') : t('hp.on')}</b>
                </button>
                <button class={`hp-toggle ${ambOn && !muted ? 'on' : ''}`} role="switch" aria-checked={ambOn && !muted} onClick={() => store.toggleAmbience()}>
                  <HudIcon name={ambOn ? 'ambience' : 'ambience_off'} size={20} /> <span>{t('hp.ambience')}</span><b>{ambOn && !muted ? t('hp.on') : t('hp.off')}</b>
                </button>
                <button class={`hp-toggle ${musicOn && ambOn && !muted ? 'on' : ''}`} role="switch" aria-checked={musicOn && ambOn && !muted} onClick={() => setMusicOn(store.audio.toggleMusic())}>
                  <span>{t('hp.music_lofi')}</span><b>{musicOn && ambOn && !muted ? t('hp.on') : t('hp.off')}</b>
                </button>
                <label class="hp-vol">
                  <span>{t('hp.vol_amb')}</span>
                  <input type="range" min={0} max={100} value={Math.round(store.audio.getAmbienceVolume() * 100)} onInput={(e) => store.setVolume('amb', Number((e.target as HTMLInputElement).value) / 100)} />
                </label>
                <label class="hp-vol">
                  <span>{t('hp.vol_sfx')}</span>
                  <input type="range" min={0} max={100} value={Math.round(store.audio.getSfxVolume() * 100)} onInput={(e) => store.setVolume('sfx', Number((e.target as HTMLInputElement).value) / 100)} />
                </label>
                <button class="hp-test" onClick={() => store.audio.play('level')}>{t('hp.vol_test')}</button>
                <div class="hp-gfx" role="radiogroup" aria-label={t('hp.gfx')}>
                  <span>{t('hp.gfx')}</span>
                  {(['auto', 'high', 'low'] as const).map((v) => (
                    <button role="radio" aria-checked={gfx === v} class={gfx === v ? 'on' : ''} onClick={() => pickGfx(v)}>{t(`hp.gfx_${v}`)}</button>
                  ))}
                </div>
                <div class="hp-gfx" role="radiogroup" aria-label={t('hp.text')}>
                  <span>{t('hp.text')}</span>
                  {(['normal', 'besar', 'sangat_besar'] as const).map((v) => (
                    <button role="radio" aria-checked={tsize === v} class={tsize === v ? 'on' : ''} onClick={() => pickText(v)}>{t(`hp.text_${v}`)}</button>
                  ))}
                </div>
                <button class={`hp-toggle ${hc ? 'on' : ''}`} role="switch" aria-checked={hc} onClick={toggleContrast}>
                  <span>{t('hp.contrast')}</span><b>{hc ? t('hp.on') : t('hp.off')}</b>
                </button>
                {pushAvail && (
                  <button class={`hp-toggle ${pushOn ? 'on' : ''}`} role="switch" aria-checked={pushOn} onClick={() => void togglePush()}>
                    <span>Pengingat hadiah harian</span><b>{pushOn ? t('hp.on') : t('hp.off')}</b>
                  </button>
                )}
                {pushNote && <small class="hp-gfx-note" style="color:#b91c1c;font-weight:700;">{pushNote}</small>}
                <small class="hp-gfx-note">{t('hp.gfx_note')}</small>
                <button class="hp-back" onClick={() => setPage('home')}>← {t('hp.back')}</button>
              </div>
            )}
            <button class="hp-close" onClick={close} aria-label={t('hp.close')}>✕</button>
            <Watermark variant="compact" />
            <div class="hp-home-bar" aria-hidden="true" />
          </div>
        </div>
      )}
    </>
  );
}
