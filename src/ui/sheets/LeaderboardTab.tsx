import { useEffect, useMemo, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { CITIES } from '../../data/cities';
import { assetBreakdown } from '../../systems/invest';
import type { LeaderboardCategory, LeaderboardEntry, LeaderboardPage } from '../../online';
import { useStore } from '../store';

type Ranked = LeaderboardEntry & { rank: number };

const ago = (at: number): string => {
  if (!at) return 'belum pernah';
  const s = Math.max(0, Math.floor((Date.now() - at) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return `${Math.floor(s / 86400)} hari lalu`;
};

const shortRp = (n: number): string => {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 999_950_000) return `${sign}Rp ${(a / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (a >= 999_500) return `${sign}Rp ${(a / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (a >= 1_000) return `${sign}Rp ${Math.round(a / 1000)}rb`;
  return `${sign}Rp ${a}`;
};

const initialsOf = (name: string): string => {
  const clean = name.trim();
  if (!clean) return 'J';
  const parts = clean.split(/[\s_.-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
};

const BASE_MS = 30 * 60_000;
const baseKey = (cat: string, scope: string): string => `nge-kost:lb:base:${cat}:${scope}`;

interface Baseline { at: number; mine?: { rank: number; score: number }; ranks: Record<string, number> }
function loadBase(cat: string, scope: string): Baseline | null {
  try { return JSON.parse(window.localStorage.getItem(baseKey(cat, scope)) ?? 'null') as Baseline | null; } catch { return null; }
}
function saveBase(cat: string, scope: string, b: Baseline): void {
  try { window.localStorage.setItem(baseKey(cat, scope), JSON.stringify(b)); } catch { /* abaikan */ }
}

const Stars = ({ rep }: { rep: number }) => {
  const n = Math.min(5, Math.max(1, Math.round((rep / 100) * 5)));
  return <span class="lb2-stars" title={`Reputasi ${rep}/100`}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span>;
};

const Trend = ({ delta }: { delta: number | null }) => {
  if (delta === null || delta === 0) return null;
  return delta > 0
    ? <span class="lb2-trend up" title={`Naik ${delta} peringkat`}>▲{delta}</span>
    : <span class="lb2-trend down" title={`Turun ${-delta} peringkat`}>▼{-delta}</span>;
};

export interface VisitTarget { targetUserId: string; username: string; kostName: string; cityId: string }
const RECENT_KEY = 'nge-kost:recent-visits';
export function readRecentVisits(): VisitTarget[] {
  try { const v = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.slice(0, 5) : []; } catch { return []; }
}
export function rememberVisit(v: VisitTarget): void {
  try { window.localStorage.setItem(RECENT_KEY, JSON.stringify([v, ...readRecentVisits().filter((x) => x.targetUserId !== v.targetUserId)].slice(0, 5))); } catch { /* abaikan */ }
}

export function LeaderboardTab({ onOpen, onLogin, onVisit }: { onOpen: (e: Ranked) => void; onLogin: () => void; onVisit?: (v: VisitTarget) => void }) {
  const [friend, setFriend] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendErr, setFriendErr] = useState('');
  const [recent, setRecent] = useState<VisitTarget[]>(() => readRecentVisits());
  const findFriend = async (): Promise<void> => {
    const name = friend.trim();
    if (name.length < 2 || friendBusy || !onVisit) return;
    setFriendBusy(true);
    setFriendErr('');
    try {
      const r = await fetch(`/api/social/profile?username=${encodeURIComponent(name)}`);
      const d = (await r.json().catch(() => ({}))) as { userId?: string; username?: string; kostName?: string; cityId?: string; error?: string };
      if (!r.ok || !d.userId) { setFriendErr(d.error || 'Pemain tidak ditemukan.'); }
      else {
        const target = { targetUserId: d.userId, username: d.username ?? name, kostName: d.kostName || `Kost ${d.username ?? name}`, cityId: d.cityId ?? 'bandung' };
        rememberVisit(target); setRecent(readRecentVisits()); setFriend('');
        onVisit(target);
      }
    } catch { setFriendErr('Koneksi terputus.'); }
    setFriendBusy(false);
  };
  const s = useStore();
  const user = s.online.currentUser();
  const loggedIn = !!user && !user.isGuest;
  const cat: LeaderboardCategory = 'net_worth';
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [scope, setScope] = useState('all');
  const [page, setPage] = useState<LeaderboardPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [err, setErr] = useState('');
  const [fetchedAt, setFetchedAt] = useState(0);
  const [q, setQ] = useState('');
  const [base, setBase] = useState<Baseline | null>(null);
  const eff = scope;
  const fmt = (v: number): string => (cat === 'net_worth' ? formatRupiah(v) : t('lb.pts', { n: v }));
  const fmtShort = (v: number): string => (cat === 'net_worth' ? shortRp(v) : t('lb.pts', { n: v }));

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setErr('');
    const adapter = s.online;
    const r = adapter.fetchLeaderboardPage
      ? await adapter.fetchLeaderboardPage(cat, eff, { limit: 100, verifiedOnly })
      : await adapter.fetchLeaderboard(cat, eff).then((x) => (x.ok ? { ok: true as const, data: { entries: x.data ?? [], total: (x.data ?? []).length } } : x));
    setLoading(false);
    if (!r.ok || !r.data) { setErr(t((r as { error?: string }).error ?? 'err.network')); return; }
    const pg = r.data as LeaderboardPage;
    setPage(pg);
    setFetchedAt(Date.now());
    const prev = loadBase(cat, eff);
    setBase(prev);
    if (!prev || Date.now() - prev.at > BASE_MS) {
      const ranks: Record<string, number> = {};
      pg.entries.forEach((e, i) => { ranks[e.userId] = i + 1; });
      saveBase(cat, eff, { at: Date.now(), mine: pg.mine ? { rank: pg.mine.rank, score: pg.mine.entry.score } : undefined, ranks });
    }
  };

  useEffect(() => { void load(); }, [cat, eff, user?.id, verifiedOnly]);
  useEffect(() => { const id = setInterval(() => void load(true), 60_000); return () => clearInterval(id); }, [cat, eff, user?.id, verifiedOnly]);

  // Deduplikasi cadangan di sisi klien supaya 1 akun tidak pernah tampil ganda.
  const entries = useMemo(() => {
    const raw = page?.entries ?? [];
    const seen = new Set<string>();
    const out: LeaderboardEntry[] = [];
    for (const e of raw) {
      if (seen.has(e.userId)) continue;
      seen.add(e.userId);
      out.push(e);
    }
    return out;
  }, [page]);

  const top = Math.max(1, entries[0]?.score ?? 1);
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries
      .map((e, i) => ({ ...e, rank: i + 1 }))
      .filter((e) => !needle || e.username.toLowerCase().includes(needle) || e.kostName.toLowerCase().includes(needle));
  }, [entries, q]);

  const podium = !q.trim() && visible.length >= 2 ? visible.slice(0, 3) : [];
  const rest = podium.length > 0 ? visible.slice(podium.length) : visible;
  const mine = page?.mine;
  const mineInList = !!mine && entries.some((e) => e.userId === mine.entry.userId);
  const delta = (userId: string): number | null => (base?.ranks[userId] !== undefined ? base.ranks[userId]! - (entries.findIndex((e) => e.userId === userId) + 1) : null);
  const myDelta = mine && base?.mine ? base.mine.rank - mine.rank : null;
  const ab = cat === 'net_worth' && s.state ? assetBreakdown(s.state) : null;
  const activeKostName = s.state?.properties[0]?.name;
  const needsSync = !!(
    ab &&
    mine &&
    (mine.entry.kostName !== activeKostName || Math.abs(mine.entry.score - ab.netWorth) >= 50_000)
  );

  const refreshMine = async () => {
    setSyncing(true);
    await s.autoSubmitLeaderboard(cat, { force: true, quiet: true });
    await load(true);
    setSyncing(false);
  };

  const podiumOrder = podium.length === 3
    ? [podium[1]!, podium[0]!, podium[2]!]
    : podium.length === 2
      ? [podium[0]!, podium[1]!]
      : podium;

  const row = (e: Ranked) => {
    const isMine = !!user && e.userId === user.id;
    const gold = isMine && !!s.state?.decor.goldenFrame;
    const sultan = isMine && !!s.state?.decor.supporterBadge;
    return (
      <li
        key={e.id}
        class={`online-lb-row lb2-row ${isMine ? 'mine' : ''}`}
        style={gold ? 'border:1.5px solid #eab308;background:linear-gradient(135deg,#fffbeb,#fef3c7);box-shadow:0 0 10px rgba(234,179,8,0.28);' : undefined}
        onClick={() => onOpen(e)}
      >
        <div class="lb2-row-top">
          <span class={`lb2-rank-badge r${e.rank <= 3 ? e.rank : 'n'}`}>#{e.rank}</span>
          <span class={`lb2-av ${isMine ? 'mine' : ''}`}>{initialsOf(e.username)}</span>
          <div class="lb2-meta">
            <div class="lb2-name-line">
              <b class="lb2-name" style={gold ? 'color:#92400e;' : undefined}>{gold ? '✨ ' : ''}{e.username}</b>
              {e.verified && <span title="Skor sah terverifikasi otomatis oleh server" class="lb2-ver">✓</span>}
              {sultan && <span class="tag gold" style="font-size:0.65rem;padding:1px 5px;">👑 Sultan</span>}
              {isMine && <span class="tag-mine">Saya</span>}
              <Trend delta={delta(e.userId)} />
            </div>
            <div class="lb2-sub">{e.kostName} · {t(`city.${e.cityId}`)} · Lv {e.level} · <Stars rep={e.reputation} /></div>
          </div>
          <div class="lb2-right">
            <b class="lb2-score">{fmtShort(e.score)}</b>
          </div>
        </div>
        <div class="lb2-bar" title={`${Math.round((e.score / top) * 100)}% dari juara 1`}>
          <i style={{ width: `${Math.max(4, Math.min(100, (e.score / top) * 100))}%` }} />
        </div>
      </li>
    );
  };

  return (
    <section class="stack lb2" style="gap:10px;">
      {onVisit && (
        <div class="card" style="display:grid;gap:6px;">
          <b style="font-size:.86rem;">Kunjungi kost teman</b>
          <div class="row" style="gap:6px;">
            <input type="text" maxLength={24} value={friend} placeholder="Ketik username temanmu…" style="flex:1;min-width:0;"
              onInput={(e) => setFriend((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void findFriend(); }} />
            <button type="button" class="primary" disabled={friendBusy || friend.trim().length < 2} onClick={() => void findFriend()}>{friendBusy ? '…' : 'Cari'}</button>
          </div>
          {friendErr && <small class="hint" style="color:#b91c1c;font-weight:700;">{friendErr}</small>}
          {recent.length > 0 && (
            <div class="row" style="gap:6px;flex-wrap:wrap;">
              <small class="hint">Terakhir:</small>
              {recent.map((v) => <button type="button" key={v.targetUserId} class="tag" onClick={() => onVisit(v)}>{v.username}</button>)}
            </div>
          )}
        </div>
      )}

      <label class="row" style="gap:6px;font-size:.8rem;font-weight:700;cursor:pointer;">
        <input type="checkbox" checked={verifiedOnly} onChange={(e) => { setVerifiedOnly((e.target as HTMLInputElement).checked); setPage(null); }} />
        <span>Hanya skor terverifikasi ✓ (dibuktikan server lewat replay)</span>
      </label>

      {/* Filter kota berbentuk pil ringkas */}
      {cat === 'net_worth' && (
        <div class="lb2-cities" role="group" aria-label={t('lb.filter_city')}>
          <button type="button" class={scope === 'all' ? 'on' : ''} onClick={() => { setScope('all'); setPage(null); }}>Semua</button>
          {CITIES.map((c) => (
            <button key={c.id} type="button" class={scope === c.id ? 'on' : ''} onClick={() => { setScope(c.id); setPage(null); }}>
              {t(`city.${c.id}`)}
            </button>
          ))}
        </div>
      )}

      {/* Satu Hero Card terpadu: Peringkat + Kekayaan Aktif + Rincian Aset */}
      {loggedIn ? (
        <div class="lb2-hero">
          <div class="lb2-hero-top">
            <div>
              <span class="lb2-hero-k">{mine ? 'PERINGKAT KAMU' : 'STATUS PERINGKAT'}</span>
              {mine ? (
                <div class="lb2-hero-rank">
                  <b>#{mine.rank}</b>
                  <span>dari {Math.max(entries.length, page?.total ?? 0)}</span>
                  <Trend delta={myDelta} />
                </div>
              ) : (
                <div class="lb2-hero-rank"><b>—</b><span>belum terdaftar</span></div>
              )}
              <div class="lb2-hero-sub">
                {activeKostName ?? mine?.entry.kostName ?? 'Kost Juragan'}
                {mine ? ` · Lv ${mine.entry.level} · ${mine.entry.elapsedDays} hari` : ''}
                {mine?.entry.verified && <span class="lb2-hero-ver" title="Skor sah terverifikasi otomatis oleh server"> ✓</span>}
              </div>
            </div>
            <div class="lb2-hero-score-col">
              <span class="lb2-hero-k">{ab ? 'KEKAYAAN AKTIF' : 'SKOR TERCATAT'}</span>
              <b class="lb2-hero-score">{fmt(ab ? ab.netWorth : (mine?.entry.score ?? 0))}</b>
              <button type="button" class="lb2-sync-btn" disabled={loading || syncing || !s.state} onClick={() => void refreshMine()}>
                {syncing ? 'Menyinkron…' : '⟳ Perbarui'}
              </button>
            </div>
          </div>

          {ab && (
            <div class="lb2-hero-assets">
              <span>Kas <b>{shortRp(ab.cash)}</b></span>
              <span>🏠 Kost <b>{shortRp(ab.kostProperty)}</b></span>
              {ab.lots > 0 && <span>📍 Kavling <b>{shortRp(ab.lots)}</b></span>}
              {ab.branches > 0 && <span>🏙️ Cabang <b>{shortRp(ab.branches)}</b></span>}
              {ab.landmarks > 0 && <span>🏛️ Landmark <b>{shortRp(ab.landmarks)}</b></span>}
              {ab.debt > 0 && <span class="debt">Utang <b>−{shortRp(ab.debt)}</b></span>}
            </div>
          )}

          {needsSync && mine ? (
            <div class="lb2-hero-note warn">
              <span>🔄 Di papan tercatat <b>{mine.entry.kostName}</b> ({shortRp(mine.entry.score)}). Ketuk <b>Perbarui</b> untuk sinkronkan <b>{activeKostName}</b>!</span>
            </div>
          ) : mine ? (
            <div class="lb2-hero-note">
              {page?.next
                ? <>🎯 Tinggal <b>{fmt(cat === 'net_worth' ? Math.ceil((Math.max(0, page.next.score - mine.entry.score) + 1) / 1000) * 1000 : Math.max(0, page.next.score - mine.entry.score) + 1)}</b> lagi untuk menyalip <b>{page.next.username}</b> (#{page.next.rank})</>
                : <>👑 Kamu di puncak peringkat! Pertahankan posisi juara.</>}
            </div>
          ) : (
            <div class="lb2-hero-note">
              💡 Ketuk <b>Perbarui</b> atau main 7 hari agar kostmu langsung masuk papan peringkat.
            </div>
          )}
        </div>
      ) : (
        <div class="lb2-hero">
          <b style="font-size:1rem;">🏆 Ikut Peringkat Nasional</b>
          <div class="lb2-hero-sub" style="margin:4px 0 8px;">Masuk akun agar kekayaan kostmu tercatat otomatis di Peringkat Paling Kaya.</div>
          <button type="button" class="primary" onClick={onLogin}>Masuk / Daftar</button>
        </div>
      )}

      {err && <p class="neg" style="text-align:center;">{err}</p>}
      {loading && !page && <div class="lb2-skel"><i /><i /><i /><i /></div>}
      {!loading && page && entries.length === 0 && <p style="text-align:center;color:#64748b;padding:1rem 0;">{t('lb.empty')}</p>}

      {/* Podium 3 Besar bertingkat */}
      {podiumOrder.length > 0 && (
        <div class={`lb2-podium c${podiumOrder.length}`}>
          {podiumOrder.map((e) => {
            const isMine = !!user && e.userId === user.id;
            return (
              <button key={e.id} type="button" class={`pod p${e.rank} ${isMine ? 'mine' : ''}`} onClick={() => onOpen(e)}>
                <span class="pod-crown">{e.rank === 1 ? '👑' : e.rank === 2 ? '🥈' : '🥉'}</span>
                <span class={`pod-av p${e.rank}`}>{initialsOf(e.username)}</span>
                <b title={e.username}>{e.username}{e.verified ? ' ✓' : ''}</b>
                <small title={e.kostName}>{e.kostName}</small>
                <strong>{fmtShort(e.score)}</strong>
                <span class="pod-meta">Lv {e.level} · {t(`city.${e.cityId}`)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Pencarian bersih (tanpa checkbox Terverifikasi yang membingungkan) */}
      {entries.length > 3 && (
        <div class="lb2-tools">
          <input type="search" placeholder="🔍 Cari nama juragan atau nama kost…" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        </div>
      )}

      {/* Daftar Peringkat */}
      {rest.length > 0 && (
        <ul class="plain" style="gap:7px;">
          {rest.map(row)}
          {mine && !mineInList && !q && (
            <>
              <li class="lb2-gapline">• • •</li>
              {row({ ...mine.entry, rank: mine.rank })}
            </>
          )}
        </ul>
      )}
      {entries.length > 0 && visible.length === 0 && <p style="text-align:center;color:#64748b;">Tidak ada juragan yang cocok.</p>}

      <div class="row between lb2-foot">
        <small>{page ? `${Math.max(entries.length, page.total)} juragan · 👆 Ketuk profil untuk berkunjung` : ''}</small>
        <small>
          {fetchedAt ? ago(fetchedAt) : ''} <button type="button" class="lb2-refresh" disabled={loading} onClick={() => void load()} aria-label="Muat ulang peringkat">⟳</button>
        </small>
      </div>
    </section>
  );
}
