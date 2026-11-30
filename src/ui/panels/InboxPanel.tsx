import { useEffect } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { findRoom } from '../../engine/helpers';
import { store, useStore } from '../store';

/** Ikon kecil jenis pesan supaya tagihan, kejadian, dan kabar mudah dibedakan sekilas. */
const KIND_ICON: Record<string, string> = { info: 'i', prospect: '+', tenant: '☺', bill: 'Rp', event: '!' };

export function InboxPanel({ onOpenEvent }: { onOpenEvent?: (pendingId: string) => void }) {
  const s = useStore();
  const g = s.state!;
  // Membuka kotak masuk berarti membacanya: tandai semua terbaca setelah sebentar (sorotan belum-dibaca tetap terlihat sesaat).
  useEffect(() => {
    if (!g.inbox.some((m) => !m.read)) return;
    const id = window.setTimeout(() => store.dispatch({ type: 'read_all' }), 1200);
    return () => window.clearTimeout(id);
  }, [g.inbox.length]);
  const msgs = [...g.inbox].reverse();
  const unread = g.inbox.filter((m) => !m.read).length;
  return (
    <section>
      <div class="row between inbox-bar">
        <span class="hint">{unread > 0 ? t('inbox.unread', { n: unread }) : t('inbox.all_read')}</span>
        <button onClick={() => store.dispatch({ type: 'read_all' })} disabled={unread === 0}>{t('inbox.read_all')}</button>
      </div>
      {msgs.length === 0 && <p class="hint">{t('inbox.empty')}</p>}
      <ul class="chat">
        {msgs.map((m) => {
          const pro = m.ref?.type === 'prospect' ? g.prospects.find((p) => p.id === m.ref!.id) : undefined;
          const room = pro ? findRoom(g, pro.roomId) : undefined;
          const evPending = m.ref?.type === 'event' ? g.events.pending.find((p) => p.id === m.ref!.id) : undefined;
          // Urusan yang sudah selesai (kejadian dijawab/lewat, calon diterima/ditolak/kedaluwarsa, tagihan lunas) diberi tanda.
          const finished = (m.ref?.type === 'event' && !evPending) || (m.ref?.type === 'prospect' && !pro) || (m.ref?.type === 'invoice' && !g.invoices.some((i) => i.id === m.ref!.id && i.status === 'open'));
          return (
            <li class={`bubble ${m.read ? '' : 'unread'} ${m.kind}`} onClick={() => !m.read && store.dispatch({ type: 'read_message', id: m.id })}>
              <div class="row between">
                <span class="msg-from"><span class={`msg-kind kind-${m.kind}`} aria-hidden="true">{KIND_ICON[m.kind] ?? '•'}</span><b>{m.from}</b></span>
                <small class="hint">{formatDateShort(m.date)}</small>
              </div>
              <p>{t(m.textKey, m.params)}</p>
              {finished && <small class="hint">✓ {t('inbox.done')}</small>}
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
