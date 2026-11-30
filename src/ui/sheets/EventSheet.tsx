import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { choiceCost, eventParams } from '../../engine/events/runtime';
import { EVENT_BY_ID } from '../../data/events';
import { TenantAvatar } from '../scene/Avatar';
import { store, useStore } from '../store';

interface Result {
  choiceLabel: string;
  key: string;
  params: Record<string, string | number>;
}

/** Kejadian sebagai percakapan ala WhatsApp: pesan masuk, lalu kamu membalas dengan pilihan. */
export function EventSheet({ pendingId, onClose }: { pendingId: string; onClose: () => void }) {
  const s = useStore();
  const g = s.state!;
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState('');
  const pending = g.events.pending.find((p) => p.id === pendingId);
  const def = pending ? EVENT_BY_ID[pending.defId] : undefined;

  if (result) {
    return (
      <div class="chat-thread">
        <p class="bubble-you">{result.choiceLabel}</p>
        <div class="bubble result">
          <small class="hint">{t('event.result')}</small>
          <p>{t(result.key, result.params)}</p>
        </div>
        <button class="primary" onClick={onClose}>{t('event.close')}</button>
      </div>
    );
  }
  if (!pending || !def) return <p class="hint">{t('event.gone')}</p>;

  const params = eventParams(g, pending);
  const daysLeft = pending.expiresDay - g.clock.elapsedDays;
  const sender = g.inbox.find((m) => m.id === pending.msgId)?.from ?? '';
  const subjTenant = pending.subjectId ? g.tenants[pending.subjectId] : undefined;

  const choose = (i: number) => {
    const label = t(def.choiceKeys[i]!.label, params);
    const r = store.dispatch({ type: 'choose_event', pendingId, choice: i });
    if (!r.ok) return setErr(t(r.error ?? 'err.event_choice'));
    if (r.text) setResult({ choiceLabel: label, key: r.text.key, params: r.text.params });
  };

  return (
    <div class="chat-thread">
      <div class="bubble event">
        <div class="row between">
          <span class="row">
            {subjTenant && <TenantAvatar id={subjTenant.id} gender={subjTenant.gender} religion={subjTenant.religion} occupation={subjTenant.occupation} size={34} mood={subjTenant.satisfaction} />}
            <b>{sender}</b>
          </span>
          <small class="hint">{daysLeft <= 0 ? t('event.expires_today') : t('event.expires', { days: daysLeft })}</small>
        </div>
        <p>{t(def.textKey, params)}</p>
      </div>
      <div class="choices">
        {def.choices.map((c, i) => {
          const cost = choiceCost(g, c.cost);
          return (
            <button class="choice" disabled={cost > g.finance.cash} onClick={() => choose(i)}>
              <span>{t(def.choiceKeys[i]!.label, params)}</span>
              {cost > 0 && <small class="cost">{formatRupiah(cost)}</small>}
            </button>
          );
        })}
      </div>
      {err && <p class="error">{err}</p>}
    </div>
  );
}
