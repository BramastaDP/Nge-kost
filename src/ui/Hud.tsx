import { seasonEffects } from '../data/calendar';
import { daysToNextIncome } from '../systems/billing';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t } from '../i18n';
import { formatDateShort, formatRupiah } from '../i18n/format';
import type { GameState } from '../engine/types';
import { monthlyCashflowForecast } from '../systems/cashflow';
import { assetBreakdown } from '../systems/invest';
import { diamondsOf, formatDiamonds } from '../systems/diamonds';
import { formatClock } from './scene/palette';
import { currentTip } from './tips';
import { levelProgress } from '../data/progress';
import { HudIcon, type HudIconName } from './icons';
import { store, type Speed } from './store';
import { PhoneMenu } from './PhoneMenu';
import { Watermark } from './Watermark';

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
  return monthlyCashflowForecast(g).totalIncome;
}

export function monthlyBills(g: GameState): number {
  return monthlyCashflowForecast(g).totalExpense;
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


export function Hud({ g, hour, speed, unread, prospects, openTotal, sheet, view, setView, open }: Props) {
  const prop = g.properties[0]!;
  const ver = store.ver;
  const { assets, inc, bills, tip, season, nextIn } = useMemo(() => {
    const cf = monthlyCashflowForecast(g);
    return {
      assets: assetBreakdown(g),
      inc: cf.totalIncome,
      bills: cf.totalExpense,
      tip: currentTip(g),
      season: seasonEffects(g.clock.date)[0],
      nextIn: daysToNextIncome(g),
    };
  }, [g, ver]);
  const cashShown = useCountUp(g.finance.cash);
  const nwShown = useCountUp(assets.netWorth);
  const go = (id: string) => open(sheet === id ? null : id);
  const sp = (s: Speed, label: string) => (
    <button class={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => store.setSpeed(s)}>{label}</button>
  );
  const stars = Math.floor(g.reputation / 20);
  const lv = levelProgress(g.progress.xp);
  const nav: [HudIconName, number?][] = [
    ['peta'], ['kos'], ['calon', prospects], ['penghuni'], ['aset'], ['keuangan'],
  ];
  return (
    <>
      <header class="hud-top">
        <div
          class="hud-id"
          style={g.decor.goldenFrame ? 'border:1.5px solid #eab308;background:linear-gradient(135deg,#fffbeb,#fef3c7);box-shadow:0 0 10px rgba(234,179,8,0.35);border-radius:10px;padding:3px 8px;' : undefined}
        >
          <div class="hud-id-head">
            <b style={g.decor.goldenFrame ? 'color:#92400e;' : undefined}>{g.decor.goldenFrame ? '✨ ' : ''}{prop.name.toUpperCase()}</b>
            {g.decor.supporterBadge && <span class="hud-lv-pill" style="background:linear-gradient(135deg,#fef08a,#eab308);color:#422006;" title="Lencana Eksklusif Juragan Sultan">👑 Sultan</span>}
            <span class="hud-lv-pill" title={t('hud.level', { n: lv.level, into: lv.into, need: lv.need })}>Lv {lv.level}</span>
          </div>
          <small>{g.player.name} · {prop.city}</small>
          <div class="rep" title={t('hud.level', { n: lv.level, into: lv.into, need: lv.need })}><i style={{ width: `${Math.round(lv.pct * 100)}%` }} /></div>
        </div>
        <div class="hud-metrics">
          <div class="hud-cell hud-date">
            <span class="hud-k">WAKTU</span>
            <b>{formatDateShort(g.clock.date)}</b>
            <span class="hud-clock"><HudIcon name={hour >= 5.5 && hour < 18.5 ? 'sun' : 'moon'} size={12} /> {formatClock(hour)}</span>
          </div>
          <div class="hud-cell hud-cash-cell">
            <span class="hud-k">KAS TUNAI</span>
            <div class={`hud-cash ${g.finance.cash < 0 ? 'neg' : ''}`}>
              <HudIcon name="coin" size={16} />
              <span>{formatRupiah(cashShown)}</span>
            </div>
          </div>
          <button
            type="button"
            class="hud-cell hud-asset-btn"
            onClick={() => go('peringkat')}
            title={`Total Kekayaan Bersih: ${formatRupiah(assets.netWorth)} (Kas ${formatRupiah(assets.cash)} + Aset ${formatRupiah(assets.totalAssets)}${assets.debt > 0 ? ` − Utang ${formatRupiah(assets.debt)}` : ''}) · Klik untuk lihat Peringkat Paling Kaya`}
          >
            <span class="hud-k">TOTAL ASET</span>
            <div class="hud-asset-val">
              <span aria-hidden="true">🏛️</span>
              <b>{shortMoney(nwShown)}</b>
              <span class="hud-rank-go" aria-hidden="true">🏆</span>
            </div>
          </button>
          <button
            type="button"
            class="hud-cell hud-flow hud-flow-btn"
            onClick={() => go('keuangan')}
            title={`Proyeksi Arus Kas Rutin/Bln: Masuk +${formatRupiah(inc)} · Keluar −${formatRupiah(bills)} · Bersih ${inc - bills >= 0 ? '+' : ''}${formatRupiah(inc - bills)} · Klik untuk lihat rincian lengkap`}
          >
            <span class="hud-k">ARUS KAS / BLN</span>
            <div class="hud-flow-vals">
              <span class="hud-in">+{shortMoney(inc)}</span>
              <span class="hud-out">−{shortMoney(bills)}</span>
            </div>
          </button>
        </div>
      </header>

      <div class="speedbar" role="group" aria-label={t('top.speed')}>
        {sp(1, '1×')}{sp(2, '2×')}{sp(8, '8×')}{sp(24, '24×')}
      </div>
      <div class="chips">
        <button class={`chip ${tip.urgent ? 'urgent' : ''}`} onClick={() => open('tips')}>
          <HudIcon name="tips" size={14} /> {t('tips.pill')}
        </button>
        <button
          class="chip"
          style="background:linear-gradient(135deg,#e0f2fe,#bae6fd);border-color:#38bdf8;color:#0c4a6e;font-weight:800;"
          title="Saldo Berlian (💎) — Ketuk untuk buka Toko Berlian"
          onClick={() => go('berlian')}
        >
          💎 {formatDiamonds(diamondsOf(g))}
        </button>
        {(g.events.flags.anti_sial ?? 0) > g.clock.elapsedDays && (
          <button
            class="chip"
            style="background:linear-gradient(135deg,#ecfdf5,#d1fae5);border-color:#10b981;color:#065f46;font-weight:800;"
            title="Asuransi Anti-Sial aktif: kost terlindung dari kejadian kerusakan & keamanan"
            onClick={() => go('berlian')}
          >
            🛡️ {Math.max(1, (g.events.flags.anti_sial ?? 0) - g.clock.elapsedDays)}h
          </button>
        )}
        <span class="chip stars" title={t('hud.stars', { n: stars })}>{'★'.repeat(stars)}<i>{'★'.repeat(5 - stars)}</i></span>
        {season && (
          <button class="chip" onClick={() => open('musim')} title={t(`seasondesc.${season.id}`)}>
            🌦 {t(`season.${season.id}`)}{season.prospect !== 1 ? ` ×${String(season.prospect).replace('.', ',')}` : ''}
          </button>
        )}
        {store.liveEvent.active && (
          <span
            class="chip"
            style="background:linear-gradient(135deg,#fef3c7,#fde68a);border-color:#f59e0b;color:#78350f;"
            title={[
              store.liveEvent.title,
              store.liveEvent.rentMult > 1 ? `Sewa ×${store.liveEvent.rentMult}` : '',
              store.liveEvent.xpMult > 1 ? `XP ×${store.liveEvent.xpMult}` : '',
              store.liveEvent.buildDiscountPct > 0 ? `Diskon Bangun ${store.liveEvent.buildDiscountPct}%` : '',
            ].filter(Boolean).join(' · ')}
          >
            🔥 {store.liveEvent.title}
            {store.liveEvent.rentMult > 1 ? ` · Sewa ×${store.liveEvent.rentMult}` : ''}
            {store.liveEvent.xpMult > 1 ? ` · XP ×${store.liveEvent.xpMult}` : ''}
            {store.liveEvent.buildDiscountPct > 0 ? ` · -${store.liveEvent.buildDiscountPct}%` : ''}
          </span>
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
          {store.cloudSyncState === 'error' ? (
            <button title="Gagal sinkron ke Cloud, klik untuk coba lagi" aria-label="Sinkron ulang Cloud" onClick={() => (store.cloudConflict ? (store.cloudConflictDismissed = false, store.notifyOnline()) : void store.syncCloud('auto'))}>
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
        </div>
      </div>

      <aside class="side right">
        <button class={`fab ${sheet === 'pesan' ? 'on' : ''}`} onClick={() => go('pesan')}>
          <span class="icon"><HudIcon name="pesan" size={22} /></span><small>{t('side.pesan')}</small>
          {unread > 0 && <span class="badge">{unread}</span>}
        </button>
        <button
          class={`fab coin ${openTotal === 0 ? 'idle' : ''}`}
          aria-disabled={openTotal === 0}
          onClick={() => (openTotal === 0 ? open('tagih') : store.dispatch({ type: 'collect_all' }))}
          title={openTotal === 0 ? t('hud.collect_none') : t('hud.collect_all')}
        >
          <span class="icon"><HudIcon name="tagih" size={22} /></span><small>{openTotal > 0 ? shortMoney(openTotal) : nextIn === null ? t('hud.collect') : nextIn <= 0 ? t('collect.today') : t('collect.in_short', { n: nextIn })}</small>
        </button>
        <PhoneMenu g={g} hour={hour} open={open} />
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
      <Watermark variant="hud" onFeedback={() => go('masukan')} />
    </>
  );
}
