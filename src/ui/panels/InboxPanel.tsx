import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort } from '../../i18n/format';
import { diffDays } from '../../engine/calendar';
import { findRoom } from '../../engine/helpers';
import type { GameState, Message } from '../../engine/types';
import { countInTab, inTab, isActionable, isFinished, type InboxTab } from '../../systems/inbox';
import { Tabs } from '../Tabs';
import { store, useStore } from '../store';

/** Ikon kecil jenis pesan supaya tagihan, kejadian, dan kabar mudah dibedakan sekilas. */
const KIND_ICON: Record<string, string> = { info: 'i', prospect: '+', tenant: '☺', bill: 'Rp', event: '!' };

const TAB_IDS: InboxTab[] = ['aksi', 'semua', 'penghuni', 'uang', 'info'];

/** Judul kelompok tanggal: Hari ini, Kemarin, atau tanggal. */
function dayLabel(g: GameState, m: Message): string {
  const d = diffDays(g.clock.date, m.date);
  return d <= 0 ? t('inbox.today') : d === 1 ? t('inbox.yesterday') : formatDateShort(m.date);
}

export function InboxPanel({ onOpenEvent }: { onOpenEvent?: (pendingId: string) => void }) {
  const s = useStore();
  const g = s.state!;
  const actionCount = countInTab(g, 'aksi');
  const [tab, setTab] = useState<InboxTab>(actionCount > 0 ? 'aksi' : 'semua');
  // Membuka kotak masuk berarti membacanya: tandai semua terbaca setelah sebentar (sorotan belum-dibaca tetap terlihat sesaat).
  useEffect(() => {
    if (!g.inbox.some((m) => !m.read)) return;
    const id = window.setTimeout(() => store.dispatch({ type: 'read_all' }), 1200);
    return () => window.clearTimeout(id);
  }, [g.inbox.length]);
  const unread = g.inbox.filter((m) => !m.read).length;
  const doneCount = g.inbox.filter((m) => m.read && isFinished(g, m)).length;
  const msgs = [...g.inbox].filter((m) => inTab(g, m, tab)).reverse();

  // Urutan: yang menunggu tindakan di atas (hanya di tab Semua), lalu kelompok per tanggal (terbaru dulu).
  const pinned = tab === 'semua' ? msgs.filter((m) => isActionable(g, m)) : [];
  const rest = tab === 'semua' ? msgs.filter((m) => !isActionable(g, m)) : msgs;
  const groups: { label: string; items: Message[] }[] = [];
  for (const m of rest) {
    const label = dayLabel(g, m);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(m); else groups.push({ label, items: [m] });
  }

  const bubble = (m: Message) => {
    const pro = m.ref?.type === 'prospect' ? g.prospects.find((p) => p.id === m.ref!.id) : undefined;
    const room = pro ? findRoom(g, pro.roomId) : undefined;
    const evPending = m.ref?.type === 'event' ? g.events.pending.find((p) => p.id === m.ref!.id) : undefined;
    const finished = isFinished(g, m);
    return (
      <li class={`bubble ${m.read ? '' : 'unread'} ${m.kind} ${finished ? 'finished' : ''}`} onClick={() => !m.read && store.dispatch({ type: 'read_message', id: m.id })}>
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
            <button class="primary" disabled={!!room.tenantId || !!room.renovation} onClick={() => store.dispatch({ type: 'accept_prospect', id: pro.id })}>{t('inbox.accept')}</button>
            <button onClick={() => store.dispatch({ type: 'reject_prospect', id: pro.id })}>{t('inbox.reject')}</button>
          </div>
        )}
      </li>
    );
  };

  return (
    <Tabs
      active={tab}
      onChange={(id) => setTab(id as InboxTab)}
      tabs={TAB_IDS.map((id) => ({ id, label: t(`inbox.tab.${id}`), badge: id === 'aksi' ? actionCount : 0 }))}
    >
      <div class="row between inbox-bar">
        <span class="hint">{unread > 0 ? t('inbox.unread', { n: unread }) : t('inbox.all_read')}</span>
        <span class="row">
          <button onClick={() => store.dispatch({ type: 'read_all' })} disabled={unread === 0}>{t('inbox.read_all')}</button>
          <button onClick={() => store.dispatch({ type: 'clear_done_messages' })} disabled={doneCount === 0} title={t('inbox.clear_hint')}>{t('inbox.clear', { n: doneCount })}</button>
        </span>
      </div>
      {msgs.length === 0 && <p class="hint">{tab === 'aksi' ? t('inbox.no_action') : t('inbox.empty')}</p>}
      {pinned.length > 0 && (
        <>
          <h4 class="inbox-day action">{t('inbox.pinned')}</h4>
          <ul class="chat">{pinned.map(bubble)}</ul>
        </>
      )}
      {groups.map((grp) => (
        <>
          <h4 class="inbox-day">{grp.label}</h4>
          <ul class="chat">{grp.items.map(bubble)}</ul>
        </>
      ))}
    </Tabs>
  );
}
