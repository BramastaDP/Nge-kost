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
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return `${Math.floor(s / 86400)} hari lalu`;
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
  if (delta === null || delta === 0) return <span class="lb2-trend flat" title="Tetap">–</span>;
  return delta > 0
    ? <span class="lb2-trend up" title={`Naik ${delta} peringkat`}>▲{delta}</span>
    : <span class="lb2-trend down" title={`Turun ${-delta} peringkat`}>▼{-delta}</span>;
};

export function LeaderboardTab({ onOpen, onLogin }: { onOpen: (e: Ranked) => void; onLogin: () => void }) {
  const s = useStore();
  const user = s.online.currentUser();
  const loggedIn = !!user && !user.isGuest;
  const [cat, setCat] = useState<LeaderboardCategory>('net_worth');
  const [scope, setScope] = useState('all');
  const [page, setPage] = useState<LeaderboardPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [fetchedAt, setFetchedAt] = useState(0);
  const [q, setQ] = useState('');
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [base, setBase] = useState<Baseline | null>(null);
  const eff = cat === 'legacy_score' ? 'all' : scope;
  const fmt = (v: number): string => (cat === 'net_worth' ? formatRupiah(v) : t('lb.pts', { n: v }));

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setErr('');
    const adapter = s.online;
    const r = adapter.fetchLeaderboardPage
      ? await adapter.fetchLeaderboardPage(cat, eff, { limit: 100 })
      : await adapter.fetchLeaderboard(cat, eff).then((x) => (x.ok ? { ok: true as const, data: { entries: x.data ?? [], total: (x.data ?? []).length } } : x));
    setLoading(false);
    if (!r.ok || !r.data) { setErr(t((r as { error?: string }).error ?? 'err.network')); return; }
    const pg = r.data as LeaderboardPage;
    setPage(pg);
    setFetchedAt(Date.now());
    // Baseline tren: dipertahankan 30 menit supaya panah naik/turun bermakna.
    const prev = loadBase(cat, eff);
    setBase(prev);
    if (!prev || Date.now() - prev.at > BASE_MS) {
      const ranks: Record<string, number> = {};
      pg.entries.forEach((e, i) => { ranks[e.userId] = i + 1; });
      saveBase(cat, eff, { at: Date.now(), mine: pg.mine ? { rank: pg.mine.rank, score: pg.mine.entry.score } : undefined, ranks });
    }
  };

  useEffect(() => { void load(); }, [cat, eff, user?.id]);
  useEffect(() => { const id = setInterval(() => void load(true), 60_000); return () => clearInterval(id); }, [cat, eff, user?.id]);

  const entries = page?.entries ?? [];
  const top = entries[0]?.score ?? 1;
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries
      .map((e, i) => ({ ...e, rank: i + 1 }))
      .filter((e) => (!onlyVerified || e.verified) && (!needle || e.username.toLowerCase().includes(needle) || e.kostName.toLowerCase().includes(needle)));
  }, [entries, q, onlyVerified]);
  const podium = visible.filter((e) => e.rank <= 3 && !q && !onlyVerified);
  const rest = visible.filter((e) => !(podium.length && e.rank <= 3));
  const mine = page?.mine;
  const mineInList = !!mine && entries.some((e) => e.userId === mine.entry.userId);
  const delta = (userId: string): number | null => (base?.ranks[userId] !== undefined ? base.ranks[userId]! - (entries.findIndex((e) => e.userId === userId) + 1) : null);
  const myDelta = mine && base?.mine ? base.mine.rank - mine.rank : null;
  const pct = mine && page ? Math.max(1, Math.ceil((mine.rank / Math.max(1, page.total)) * 100)) : null;
  const st = s.lbAuto;
  const statusText = st.state === 'sending' ? 'Mengirim skor…'
    : st.state === 'err' ? `Gagal mengirim otomatis (${t(st.msg ?? 'err.network')}). Akan dicoba lagi.`
    : st.state === 'skip' ? `Skor belum berubah banyak sejak kiriman terakhir (${ago(st.at)}).`
    : st.at ? `Terkirim otomatis · ${ago(st.at)}` : 'Skor dikirim otomatis begitu kost berjalan 7 hari.';

  const refreshMine = async () => {
    setLoading(true);
    await s.autoSubmitLeaderboard(cat, { force: true, quiet: true });
    await load(true);
    setLoading(false);
  };

  const row = (e: Ranked) => {
    const isMine = !!user && e.userId === user.id;
    return (
      <li class={`online-lb-row lb2-row ${isMine ? 'mine' : ''}`} onClick={() => onOpen(e)}>
        <div class="row between" style="align-items:flex-start;gap:8px;">
          <div class="row" style="gap:8px;min-width:0;">
            <span class="online-lb-rank">#{e.rank}</span>
            <div style="min-width:0;">
              <b class="lb2-name">{e.username}{e.verified && <span title={t('lb.verified_hint')} class="lb2-ver"> ✓</span>}{isMine && <span class="tag-mine">Saya</span>} <Trend delta={delta(e.userId)} /></b>
              <div class="lb2-sub">{e.kostName} · {t(`city.${e.cityId}`)} · Lv {e.level} · {e.elapsedDays}h · <Stars rep={e.reputation} /></div>
            </div>
          </div>
          <b class="lb2-score">{fmt(e.score)}</b>
        </div>
        <div class="lb2-bar" title={`${Math.round((e.score / top) * 100)}% dari juara 1`}><i style={{ width: `${Math.max(2, Math.min(100, (e.score / top) * 100))}%` }} /></div>
      </li>
    );
  };

  return (
    <section class="stack lb2" style="gap:10px;">
      <div class="online-cat-seg">
        {(['net_worth', 'legacy_score'] as LeaderboardCategory[]).map((c) => (
          <button type="button" class={cat === c ? 'active' : ''} onClick={() => { setCat(c); setScope('all'); setPage(null); }}>{t(`lb.cat.${c}`)}</button>
        ))}
      </div>
      {cat === 'net_worth' && (
        <label class="stack-label" style="font-size:.85rem;color:#475569;font-weight:600;">
          {t('lb.filter_city')}
          <select value={scope} onChange={(e) => { setScope((e.target as HTMLSelectElement).value); setPage(null); }} style="margin-top:3px;">
            <option value="all">{t('lb.all_cities')}</option>
            {CITIES.map((c) => <option value={c.id}>{t(`city.${c.id}`)}</option>)}
          </select>
        </label>
      )}

      {cat === 'net_worth' && s.state && (() => {
        const ab = assetBreakdown(s.state);
        return (
          <div class="card" style="padding:.6rem .75rem;gap:.25rem;">
            <div class="row between">
              <b>💎 Kekayaan Saat Ini (Paling Kaya)</b>
              <b>{formatRupiah(ab.netWorth)}</b>
            </div>
            <small class="hint">
              Kas {formatRupiah(ab.cash)} + Total Aset {formatRupiah(ab.totalAssets)}{ab.debt > 0 ? ` − Utang ${formatRupiah(ab.debt)}` : ''}
            </small>
            <small class="hint">
              🏠 Kost {formatRupiah(ab.kostProperty)} · 📍 Kavling {formatRupiah(ab.lots)} · 🏙️ Cabang {formatRupiah(ab.branches)}{ab.landmarks > 0 ? ` · 🏛️ Landmark ${formatRupiah(ab.landmarks)}` : ''}
            </small>
          </div>
        );
      })()}

      {/* Kartu posisi saya */}
      {loggedIn ? (
        <div class="lb2-mine">
          {mine ? (
            <>
              <div class="row between" style="align-items:flex-end;">
                <div>
                  <small>Peringkat kamu</small>
                  <div class="lb2-rank-big">#{mine.rank}<small> dari {page?.total ?? 0}</small> <Trend delta={myDelta} /></div>
                </div>
                <div style="text-align:right;">
                  <small>Skor</small>
                  <div class="lb2-score-big">{fmt(mine.entry.score)}</div>
                </div>
              </div>
              <div class="lb2-chips">
                {pct !== null && <span class="chip-lb">Top {pct}%</span>}
                {mine.entry.verified && <span class="chip-lb ok">✓ Terverifikasi</span>}
                <span class="chip-lb">Lv {mine.entry.level} · {mine.entry.elapsedDays} hari</span>
              </div>
              {page?.next
                ? <small class="lb2-gap">Tinggal <b>{fmt(cat === 'net_worth' ? Math.ceil((Math.max(0, page.next.score - mine.entry.score) + 1) / 1000) * 1000 : Math.max(0, page.next.score - mine.entry.score) + 1)}</b> lagi untuk menyalip <b>{page.next.username}</b> (#{page.next.rank}).</small>
                : <small class="lb2-gap">👑 Kamu di puncak peringkat! Pertahankan.</small>}
            </>
          ) : (
            <small>Kamu belum punya skor di peringkat ini. Skor dikirim otomatis begitu kost berjalan 7 hari, atau tekan tombol di bawah.</small>
          )}
          <div class="lb2-auto">
            <small>🔄 {statusText}</small>
            <button type="button" disabled={loading || !s.state} onClick={() => void refreshMine()}>Perbarui sekarang</button>
          </div>
          <small class="lb2-info">Dikirim otomatis tiap awal bulan, tiap pekan, saat kamu keluar dari game, dan saat naik level. Server memutar ulang seluruh permainanmu untuk memastikan skor sah.</small>
        </div>
      ) : (
        <div class="lb2-mine">
          <b>Ikut peringkat</b>
          <small>Masuk dengan akun agar skor kostmu terkirim otomatis dan kamu bisa melihat posisimu di antara juragan lain.</small>
          <button type="button" class="primary" onClick={onLogin}>Masuk / Daftar</button>
        </div>
      )}

      {err && <p class="neg" style="text-align:center;">{err}</p>}
      {loading && !page && <div class="lb2-skel"><i /><i /><i /><i /></div>}
      {!loading && page && entries.length === 0 && <p style="text-align:center;color:#64748b;padding:1rem 0;">{t('lb.empty')}</p>}

      {podium.length > 0 && (
        <div class="lb2-podium">
          {[podium[1], podium[0], podium[2]].map((e) => e && (
            <button type="button" class={`pod p${e.rank} ${user && e.userId === user.id ? 'mine' : ''}`} onClick={() => onOpen(e)}>
              <span class="medal">{e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : '🥉'}</span>
              <b>{e.username}{e.verified ? ' ✓' : ''}</b>
              <small>{e.kostName}</small>
              <strong>{fmt(e.score)}</strong>
            </button>
          ))}
        </div>
      )}

      {entries.length > 0 && (
        <div class="lb2-tools">
          <input type="search" placeholder="Cari juragan atau kost…" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
          <label class="check"><input type="checkbox" checked={onlyVerified} onChange={() => setOnlyVerified(!onlyVerified)} /> Terverifikasi</label>
        </div>
      )}

      <ul class="plain" style="gap:8px;">
        {rest.map(row)}
        {mine && !mineInList && !q && !onlyVerified && (
          <>
            <li class="lb2-gapline">• • •</li>
            {row({ ...mine.entry, rank: mine.rank })}
          </>
        )}
      </ul>
      {entries.length > 0 && visible.length === 0 && <p style="text-align:center;color:#64748b;">Tidak ada juragan yang cocok.</p>}

      <div class="row between lb2-foot">
        <small>{page ? `${page.total} juragan · menampilkan ${entries.length} teratas` : ''}</small>
        <small>
          Diperbarui {ago(fetchedAt)} <button type="button" class="lb2-refresh" disabled={loading} onClick={() => void load()} aria-label="Muat ulang peringkat">⟳</button>
        </small>
      </div>
      <small class="hint">👆 Ketuk baris untuk melihat profil kost. Panah ▲▼ membandingkan dengan posisi ±30 menit lalu.</small>
    </section>
  );
}
