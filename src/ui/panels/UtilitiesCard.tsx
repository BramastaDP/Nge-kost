import { t } from '../../i18n';
import { ECONOMY, inflationFactor } from '../../data/economy';
import { allRooms } from '../../engine/helpers';
import type { GameState } from '../../engine/types';

export function UtilitiesCard({ g }: { g: GameState }) {
  const f = inflationFactor(g.clock.elapsedDays);
  const rooms = allRooms(g).filter((r) => r.kwhLast > 0 || r.waterLast > 0);
  const kwhRate = Math.round(ECONOMY.electricityPerKwh * f);
  const m3Rate = Math.round(ECONOMY.waterPerM3 * f);
  const top = [...rooms].sort((a, b) => b.kwhLast * kwhRate + b.waterLast * m3Rate - (a.kwhLast * kwhRate + a.waterLast * m3Rate))[0];
  const topTenant = top?.tenantId ? g.tenants[top.tenantId] : undefined;
  return (
    <div class="card">
      <h3>{t('util.title')}</h3>
      {rooms.length === 0 ? <small class="hint">{t('util.none')}</small> : (
        <>
          <table>
            <thead><tr><th>{t('util.room')}</th><th>{t('util.kwh')}</th><th>{t('util.water')}</th></tr></thead>
            <tbody>
              {rooms.map((r) => (
                <tr><td>{r.name}</td><td>{r.kwhLast} kWh</td><td>{r.waterLast} m³</td></tr>
              ))}
            </tbody>
          </table>
          {top && <small>{t('util.top', { name: topTenant?.name ?? '-', room: top.name })}</small>}
        </>
      )}
      <small class="hint">{t('util.tarif', { kwh: kwhRate, m3: m3Rate })}</small>
      <small class="hint">{t('util.hint')}</small>
    </div>
  );
}
