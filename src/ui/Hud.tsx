import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { formatDateShort, formatRupiah } from '../i18n/format';
import { livingTenants } from '../engine/helpers';
import type { GameState } from '../engine/types';
import { computeMonthlyBills } from '../systems/finance';
import { formatClock } from './scene/palette';
import { currentTip } from './tips';
import { levelProgress } from '../data/progress';
import { challengeProgress } from '../systems/challenges';
import { claimableMissions } from '../systems/progress';
import { lowSupplyCount } from '../systems/supplies';
import { HudIcon, type HudIconName } from './icons';
import { store, type Speed } from './store';
import { isDailyRewardClaimable } from '../systems/dailyReward';

const shortMoney = (n: number): string => {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 999_950_000) return `${sign}${(a / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (a >= 999_500) return `${sign}${(a / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`; // 999.500 dibulatkan ke 1jt, bukan "1000rb"
  if (a >= 1_000) return `${sign}${Math.round(a / 1000)}rb`;
  return `${sign}${a}`;
};

/** Angka yang menghitung naik/turun dengan halus saat nilainya berubah. */
export function useCountUp(value: number, ms = 500): number {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (shown === value) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const from = shown;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number): void => {
      const k = Math.min(1, (now - t0) / ms);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

export function monthlyIncome(g: GameState): number {
  return livingTenants(g).filter((x) => x.roomId).reduce((a, x) => a + x.rent, 0);
}

export function monthlyBills(g: GameState): number {
  const last = g.finance.reports.at(-1);
  if (last) return last.totalExpense - (last.expense.deposit_kembali ?? 0);
  return computeMonthlyBills(g).reduce((a, b) => a + b.amount, 0);
}

interface Props {
  g: GameState;
  hour: number;
  speed: Speed;
  unread: number;
  prospects: number;
  openTotal: number;
  sheet: string | null;
  view: 'dunia' | 'dalam';
  setView: (v: 'dunia' | 'dalam') => void;
  open: (s: string | null) => void;
}

const SIDE_L: readonly HudIconName[] = ['misi', 'toko', 'hias', 'juragan', 'menu'];
const SIDE_R: readonly HudIconName[] = ['pesan', 'stok'];
const SOON = new Set<string>();

export function Hud({ g, hour, speed, unread, prospects, openTotal, sheet, view, setView, open }: Props) {
  const prop = g.properties[0]!;
  const cashShown = useCountUp(g.finance.cash);
  const go = (id: string) => open(sheet === id ? null : SOON.has(id) ? `soon:${id}` : id);
  const sp = (s: Speed, label: string) => (
    <button class={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => store.setSpeed(s)}>{label}</button>
  );
  const tip = currentTip(g);
  const stars = Math.floor(g.reputation / 20);
  const lv = levelProgress(g.progress.xp);
  const claimable = claimableMissions(g);
  const lowSupplies = g.supplies ? lowSupplyCount(g) : 0;
  const ch = challengeProgress(g);
  const muted = store.audio.isMuted();
  const ambOn = store.audio.isAmbienceOn();
  const nav: [HudIconName, number?][] = [
    ['peta'], ['kos'], ['calon', prospects], ['penghuni'], ['keuangan'],
  ];
  return (
    <>
      <header class="hud-top">
        <div class="hud-id">
          <b>{prop.name.toUpperCase()}</b>
          <small>{g.player.name} · {prop.city}</small>
          <div class="lvl" title={t('hud.level', { n: lv.level, into: lv.into, need: lv.need })}><b>Lv {lv.level}</b><div class="rep"><i style={{ width: `${Math.round(lv.pct * 100)}%` }} /></div></div>
        </div>
        <div class="hud-stats">
          <div class="hud-time">
            <span>{formatDateShort(g.clock.date)}</span>
            <span class="row-i"><HudIcon name={hour >= 5.5 && hour < 18.5 ? 'sun' : 'moon'} size={13} /> {formatClock(hour)}{speed === 0 && <em class="paused-tag">{t('top.paused')}</em>}</span>
          </div>
          <div class={`hud-cash ${g.finance.cash < 0 ? 'neg' : ''}`}><HudIcon name="coin" size={16} /> {formatRupiah(cashShown)}</div>
          <div class="hud-sub"><HudIcon name="home" size={13} /> {t('hud.income', { v: shortMoney(monthlyIncome(g)) })}</div>
          <div class="hud-sub"><HudIcon name="bill" size={13} /> {t('hud.bills', { v: shortMoney(monthlyBills(g)) })}</div>
        </div>
        <button class="bell" aria-label={t('tab.pesan')} onClick={() => go('pesan')}>
          <HudIcon name="bell" size={22} />
          {unread > 0 && <span class="badge">{unread}</span>}
        </button>
      </header>

      <div class="speedbar" role="group" aria-label={t('top.speed')}>
        <button
          class={`${speed === 0 ? 'on' : ''} ${speed === 0 && g.clock.elapsedDays === 0 ? 'play-pulse' : ''}`}
          title={speed === 0 ? t('top.resume') : t('top.pause')}
          aria-label={speed === 0 ? t('top.resume') : t('top.pause')}
          onClick={() => store.togglePause()}
        >{speed === 0 ? '▶' : '⏸'}</button>
        {sp(1, '1×')}{sp(2, '2×')}{sp(4, '4×')}
        <button title={t('top.next_day')} onClick={() => store.step(1)}>⏭</button>
        <button title={t('top.next_week')} onClick={() => store.step(7, true)}>⏩</button>
      </div>
      <div class="chips">
        <button class={`chip ${tip.urgent ? 'urgent' : ''}`} onClick={() => open('tips')}>
          <HudIcon name="tips" size={14} /> {t('tips.pill')}
        </button>
        <span class="chip stars" title={t('hud.stars', { n: stars })}>{'★'.repeat(stars)}<i>{'★'.repeat(5 - stars)}</i></span>
        {ch && (
          <button class={`chip ${ch.status === 'active' ? 'urgent' : ''}`} onClick={() => open('misi')}>
            <HudIcon name="challenge" size={14} /> {ch.pct}%
          </button>
        )}
        {store.sessionExpired && (
          <button class="chip urgent" title={t('toast.session_expired')} onClick={() => open('online')}>
            <HudIcon name="alert" size={14} /> {t('hud.relogin')}
          </button>
        )}
        {!store.isOnline && (
          <span class="chip urgent" title="Koneksi internet terputus"><HudIcon name="offline" size={14} /> Offline</span>
        )}
        <div class="util" role="group" aria-label={t('hud.utilities')}>
          <button title={t(muted ? 'hud.unmute' : 'hud.mute')} aria-label={t(muted ? 'hud.unmute' : 'hud.mute')} onClick={() => store.toggleMute()}>
            <HudIcon name={muted ? 'mute' : 'sound'} size={16} />
          </button>
          <button class={ambOn && !muted ? 'on' : ''} title={t(ambOn ? 'hud.ambience_off' : 'hud.ambience_on')} aria-label={t(ambOn ? 'hud.ambience_off' : 'hud.ambience_on')} onClick={() => store.toggleAmbience()}>
            <HudIcon name={ambOn ? 'ambience' : 'ambience_off'} size={16} />
          </button>
          <button title={t('online.title')} aria-label={t('online.title')} onClick={() => open('online')}>
            <HudIcon name="trophy" size={16} />
          </button>
          {store.cloudSyncState === 'error' ? (
            <button title="Gagal sinkron ke Cloud, klik untuk coba lagi" aria-label="Sinkron ulang Cloud" onClick={() => void store.syncCloud('auto')}>
              <HudIcon name="alert" size={16} /><i class="dot err" />
            </button>
          ) : (
            <button
              title={store.cloudSyncState === 'syncing' ? 'Menyimpan ke server' : store.cloudSyncState === 'synced' ? 'Tersimpan di Cloud' : 'Simpan cepat ke Cloud Save'}
              aria-label="Cloud Save"
              onClick={() => void store.syncCloud('auto')}
            >
              <HudIcon name="cloud" size={16} />
              {store.cloudSyncState === 'syncing' && <i class="dot warn" />}
              {store.cloudSyncState === 'synced' && <i class="dot ok" />}
            </button>
          )}
          <button title="Absen Harian Juragan" aria-label="Absen Harian" onClick={() => open('hadiah')}>
            <HudIcon name="gift" size={16} />
            {isDailyRewardClaimable() && <i class="dot urgent" />}
          </button>
        </div>
      </div>

      <aside class="side left">
        {SIDE_L.map((id) => (
          <button class={`fab ${sheet === id || sheet === `soon:${id}` ? 'on' : ''}`} onClick={() => go(id)}>
            <span class="icon"><HudIcon name={id} size={22} /></span><small>{t(`side.${id}`)}</small>
            {id === 'misi' && claimable > 0 && <span class="badge">{claimable}</span>}
          </button>
        ))}
      </aside>

      <aside class="side right">
        <button class="fab coin" disabled={openTotal === 0} onClick={() => store.dispatch({ type: 'collect_all' })} title={t('hud.collect_all')}>
          <span class="icon"><HudIcon name="tagih" size={22} /></span><small>{openTotal > 0 ? shortMoney(openTotal) : t('hud.collect')}</small>
        </button>
        {SIDE_R.map((id) => {
          const active = id === 'stok' ? sheet === 'stok' || sheet === 'warung' : sheet === id || sheet === `soon:${id}`;
          const label = id === 'stok' ? t('side.usaha') : t(`side.${id}`);
          return (
            <button class={`fab ${active ? 'on' : ''}`} onClick={() => go(id)}>
              <span class="icon"><HudIcon name={id} size={22} /></span><small>{label}</small>
              {id === 'pesan' && unread > 0 && <span class="badge">{unread}</span>}
              {id === 'stok' && lowSupplies > 0 && <span class="badge">{lowSupplies}</span>}
            </button>
          );
        })}
      </aside>

      <nav class="bottom-nav" aria-label={t('hud.nav')}>
        {nav.map(([id, badge]) => {
          const active = id === 'peta'
            ? sheet === null && view === 'dunia'
            : id === 'kos'
              ? sheet === null && view === 'dalam'
              : id === 'keuangan'
                ? sheet === 'keuangan' || sheet === 'pinjaman' || sheet === 'investasi' || sheet === 'pasar' || sheet === 'peringkat'
                : sheet === id;
          return (
            <button class={active ? 'on' : ''} onClick={() => (id === 'peta' ? (setView('dunia'), open(null)) : id === 'kos' ? (setView('dalam'), open(null)) : go(id))}>
              <span class="icon"><HudIcon name={id} size={22} /></span><small>{t(`nav.${id}`)}</small>
              {!!badge && <span class="badge">{badge}</span>}
            </button>
          );
        })}
      </nav>
    </>
  );
}
