import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { allRooms } from '../../engine/helpers';
import { cleanBlocker, cleanCost, MAX_ROOM_RENT, MIN_ROOM_RENT } from '../../systems/rooms';
import { store, useStore } from '../store';

const Bar = ({ v, label }: { v: number; label: string }) => (
  <div class="bar" title={`${label}: ${Math.round(v)}%`}>
    <span>{label}</span>
    <i><b style={{ width: `${Math.round(v)}%` }} class={v < 40 ? 'low' : v < 70 ? 'mid' : ''} /></i>
  </div>
);

export function RoomsPanel() {
  const s = useStore();
  const g = s.state!;
  const prop = g.properties[0]!;
  return (
    <section>
      <h2>{prop.name} <small class="hint">{prop.district}, {prop.city}</small></h2>
      <div class="grid">
        {allRooms(g).map((r) => {
          const tenant = r.tenantId ? g.tenants[r.tenantId] : null;
          return (
            <article class={`card room ${tenant ? '' : 'vacant'}`}>
              <header class="row between">
                <b>{r.name}</b>
                <span class="tag">{t(`roomtype.${r.type}`)}</span>
              </header>
              <small class="hint">
                {t('room.floor', { n: r.floor })} · {r.sizeM2} m² · {t(`room.bath.${r.bathroom}`)}
              </small>
              <div class="tenant-line">{tenant ? tenant.name : t('room.vacant')}</div>
              <Bar v={r.cleanliness} label={t('room.clean')} />
              <Bar v={r.condition} label={t('room.condition')} />
              {r.kwhLast > 0 && <small class="hint">{t('room.kwh', { kwh: r.kwhLast })}</small>}
              <div class="row between">
                <span class="rent">{formatRupiah(r.rent)}</span>
                <span class="row">
                  <button aria-label={t('room.rent_down')} disabled={r.rent <= MIN_ROOM_RENT} onClick={() => store.dispatch({ type: 'set_rent', roomId: r.id, rent: r.rent - 50_000 })}>−</button>
                  <button aria-label={t('room.rent_up')} disabled={r.rent >= MAX_ROOM_RENT} onClick={() => store.dispatch({ type: 'set_rent', roomId: r.id, rent: r.rent + 50_000 })}>+</button>
                </span>
              </div>
              <button disabled={!!cleanBlocker(r) || g.finance.cash < cleanCost(g)} title={cleanBlocker(r) ? t(cleanBlocker(r)!) : undefined} onClick={() => store.dispatch({ type: 'clean_room', roomId: r.id })}>
                {cleanBlocker(r) === 'err.already_clean' ? `✓ ${t('room.clean_done')}` : t('room.clean_btn', { cost: cleanCost(g) })}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
