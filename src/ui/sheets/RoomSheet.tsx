import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import type { GameState, Room } from '../../engine/types';
import { marketRentFor, priceMood } from '../../systems/wellbeing';
import { ROOM_THEMES, ROOM_THEME_COST } from '../../data/decor';
import { inflationFactor } from '../../data/economy';
import { store, useStore } from '../store';
import { TenantDetail } from '../panels/TenantDetail';
import { cleanBlocker, cleanCost, repairBlocker, repairCost } from '../../systems/rooms';
import { RentNegotiationModal } from '../modals/RentNegotiationModal';

export function RoomSheet({ roomId, open }: { roomId: string; open: (s: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const [negotiateInv, setNegotiateInv] = useState<string | null>(null);
  const r = findRoom(g, roomId);
  if (!r) return null;
  const tenant = r.tenantId ? g.tenants[r.tenantId] : null;
  const cleanBlock = cleanBlocker(r);
  const repairBlock = repairBlocker(r);
  const openInvoice = tenant ? g.invoices.find((i) => i.tenantId === tenant.id && i.status === 'open') : null;
  return (
    <div class="stack">
      <div class="card">
        <div class="row between">
          <b>{r.name}</b>
          <span class="tag">{t(`roomtype.${r.type}`)}</span>
        </div>
        <small class="hint">{t('room.floor', { n: r.floor })} · {r.sizeM2} m² · {t(`room.bath.${r.bathroom}`)}</small>
        <div class="tags">
          {r.facilities.map((f) => <span class="tag alt">{t(`facility.${f}`)}</span>)}
          {r.renovation && <span class="tag bad">🚧 {t('room.renovating')}</span>}
        </div>
        <div class="kv">
          <span>{t('room.clean')}: <b>{Math.round(r.cleanliness)}%</b></span>
          <span>{t('room.condition')}: <b>{Math.round(r.condition)}%</b></span>
          {r.kwhLast > 0 && <span>{t('room.kwh', { kwh: r.kwhLast })}</span>}
        </div>
        <div class="row between">
          <span>{t('room.list_price')}: <b class="rent">{formatRupiah(r.rent)}</b></span>
          <span class="row">
            <button aria-label={t('room.rent_down')} onClick={() => store.dispatch({ type: 'set_rent', roomId: r.id, rent: r.rent - 50_000 })}>−</button>
            <button aria-label={t('room.rent_up')} onClick={() => store.dispatch({ type: 'set_rent', roomId: r.id, rent: r.rent + 50_000 })}>+</button>
          </span>
        </div>
        <RentTools g={g} room={r} />
        <ThemePicker g={g} room={r} />
        <div class="row wrap">
          <button disabled={!!cleanBlock || g.finance.cash < cleanCost(g)} title={cleanBlock ? t(cleanBlock) : g.finance.cash < cleanCost(g) ? t('err.no_cash') : undefined} onClick={() => store.dispatch({ type: 'clean_room', roomId: r.id })}>
            {cleanBlock === 'err.already_clean' ? `✓ ${t('room.clean_done')}` : t('room.clean_btn', { cost: cleanCost(g) })}
          </button>
          <button disabled={!!repairBlock || g.finance.cash < repairCost(g)} title={repairBlock ? t(repairBlock) : g.finance.cash < repairCost(g) ? t('err.no_cash') : undefined} onClick={() => store.dispatch({ type: 'repair_room', roomId: r.id })}>
            {repairBlock === 'err.already_good' ? `✓ ${t('room.repair_done')}` : t('room.repair_btn', { cost: repairCost(g) })}
          </button>
          <button onClick={() => open(`toko:${r.id}`)}>🛒 {t('side.toko')}</button>
        </div>
      </div>

      {tenant ? (
        <div class="card">
          <div class="row between"><b>{tenant.name}</b><span class="tag">{t(`occupation.${tenant.occupation}`)}</span></div>
          <small class="hint">{t(`region.${tenant.region}`)} · {tenant.age} {t('tenants.years')} · {t('tenants.rent')} {formatRupiah(tenant.rent)}</small>
          {openInvoice && (
            <div class="card" style="background:#fef2f2;border:1.5px solid #fecaca;padding:10px 12px;margin:6px 0;">
              <div class="row between">
                <div>
                  <b style="color:#b91c1c;font-size:0.95rem;">⚠️ Tunggakan: {formatRupiah(openInvoice.amount - openInvoice.paid)}</b>
                  <small style="color:#7f1d1d;display:block;">Jatuh tempo: {formatDateShort(openInvoice.due)}</small>
                </div>
                <button class="primary" style="font-weight:700;" onClick={() => setNegotiateInv(openInvoice.id)}>
                  💬 Tagih Sewa
                </button>
              </div>
            </div>
          )}
          <TenantDetail g={g} x={tenant} />
          {tenant.status === 'tinggal' && (
            <button class="danger" onClick={() => { if (confirm(t('tenants.evict_confirm', { name: tenant.name }))) store.dispatch({ type: 'evict', tenantId: tenant.id }); }}>
              {t('tenants.evict')}
            </button>
          )}
        </div>
      ) : <p class="hint">{t('room.vacant_hint')}</p>}
      {negotiateInv && <RentNegotiationModal invoiceId={negotiateInv} onClose={() => setNegotiateInv(null)} />}
    </div>
  );
}

/** Alat harga sewa: pembanding pasaran, geser harga, dan tombol diskon beserta pengaruhnya ke mood penghuni. */
function RentTools({ g, room }: { g: GameState; room: Room }) {
  const market = Math.round(marketRentFor(g, room.sizeM2, room.bathroom === 'dalam', room.facilities) / 10_000) * 10_000;
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? room.rent;
  const ratio = shown / market;
  const mood = priceMood(ratio);
  const preset = (pct: number): void => { store.dispatch({ type: 'set_rent', roomId: room.id, rent: Math.round((market * pct) / 10_000) * 10_000 }); setDraft(null); };
  const moodOf = (pct: number): string => { const m = Math.round(priceMood(pct)); return m > 0 ? `+${m}` : `${m}`; };
  return (
    <div class="rent-tools">
      <small class="hint">{t('rent.market', { price: market })} · {t('rent.ratio', { pct: Math.round(ratio * 100) })} · {t('rent.mood', { n: `${mood > 0 ? '+' : ''}${Math.round(mood)}` })}</small>
      <input
        type="range" min={200_000} max={Math.max(market * 1.6, room.rent)} step={10_000} value={shown}
        aria-label={t('room.list_price')}
        onInput={(e) => setDraft(Number((e.target as HTMLInputElement).value))}
        onChange={(e) => { store.dispatch({ type: 'set_rent', roomId: room.id, rent: Number((e.target as HTMLInputElement).value) }); setDraft(null); }}
      />
      <div class="row wrap">
        <button onClick={() => preset(1)}>{t('rent.preset_market')}</button>
        <button onClick={() => preset(0.9)}>{t('rent.preset_disc', { pct: 10, mood: moodOf(0.9) })}</button>
        <button onClick={() => preset(0.8)}>{t('rent.preset_disc', { pct: 20, mood: moodOf(0.8) })}</button>
      </div>
    </div>
  );
}

/** Tema kamar: wallpaper dan sprei. Penghuni yang sifatnya cocok lebih puas. */
function ThemePicker({ g, room }: { g: GameState; room: Room }) {
  const cost = Math.round((ROOM_THEME_COST * inflationFactor(g.clock.elapsedDays)) / 10_000) * 10_000;
  const cur = room.theme ?? 'polos';
  return (
    <div class="theme-picker">
      <small class="hint">{t('theme.title')} · {t('theme.hint', { cost })}</small>
      <div class="row wrap">
        {ROOM_THEMES.map((th) => (
          <button
            class={`theme-chip ${cur === th.id ? 'on' : ''}`}
            style={{ background: th.wall, borderColor: th.accent }}
            disabled={cur === th.id || g.finance.cash < cost}
            onClick={() => store.dispatch({ type: 'set_room_theme', roomId: room.id, theme: th.id })}
          >
            <i style={{ background: th.accent }} /> {t(`theme.${th.id}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
