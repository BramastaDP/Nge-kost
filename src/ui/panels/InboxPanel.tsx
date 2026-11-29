import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import { store, useStore } from '../store';

export function InboxPanel({ onOpenEvent }: { onOpenEvent?: (pendingId: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const msgs = [...g.inbox].reverse();
  return (
    <section>
      <div class="row between">
        <h2>{t('inbox.title')}</h2>
        <button onClick={() => store.dispatch({ type: 'read_all' })}>{t('inbox.read_all')}</button>
      </div>
      {msgs.length === 0 && <p class="hint">{t('inbox.empty')}</p>}
      <ul class="chat">
        {msgs.map((m) => {
          const pro = m.ref?.type === 'prospect' ? g.prospects.find((p) => p.id === m.ref!.id) : undefined;
          const room = pro ? findRoom(g, pro.roomId) : undefined;
          const evPending = m.ref?.type === 'event' ? g.events.pending.find((p) => p.id === m.ref!.id) : undefined;
          return (
            <li class={`bubble ${m.read ? '' : 'unread'} ${m.kind}`} onClick={() => !m.read && store.dispatch({ type: 'read_message', id: m.id })}>
              <div class="row between">
                <b>{m.from}</b>
                <small class="hint">{formatDateShort(m.date)}</small>
              </div>
              <p>{t(m.textKey, m.params)}</p>
              {evPending && onOpenEvent && (
                <div class="row">
                  <button class="primary" onClick={() => onOpenEvent(evPending.id)}>{t('event.reply')}</button>
                </div>
              )}
              {pro && room && (
                <div class="row">
                  <button class="primary" onClick={() => store.dispatch({ type: 'accept_prospect', id: pro.id })}>{t('inbox.accept')}</button>
                  <button onClick={() => store.dispatch({ type: 'reject_prospect', id: pro.id })}>{t('inbox.reject')}</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
