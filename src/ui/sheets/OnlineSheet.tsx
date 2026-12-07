import { HudIcon } from '../icons';
import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { CITIES } from '../../data/cities';
import { FACADE_BY_ID } from '../../data/decor';
import { allRooms } from '../../engine/helpers';
import { parseIso } from '../../engine/calendar';
import type { CityId } from '../../engine/types';
import { containsProfanity } from '../../online/profanity';
import {
  type CloudSaveMeta,
  type LeaderboardCategory,
  type LeaderboardEntry,
} from '../../online';
import { useStore } from '../store';
import { LeaderboardTab, rememberVisit } from './LeaderboardTab';
import { track } from '../../online/analytics';
import { VisitKostView, type VisitKostProps } from '../VisitKostView';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" style="flex-shrink:0;">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

const VISIT_WALLS = ['#b9e6da', '#f3d9b1', '#d6e3f0', '#f2cfc2', '#e4d4ea', '#d4e6c9'] as const;

interface SocialProfileData {
  snapshot: {
    facade?: string;
    floors: number;
    rooms: number;
    tier: number;
    commonCount: number;
    hasWarung: boolean;
    landmarks: string[];
    supporterBadge?: boolean;
    goldenFrame?: boolean;
  } | null;
  hasWarnet: boolean;
  kudosCount: number;
  communityBadges: string[];
  monthKey?: string;
}

function readAccessToken(): string | null {
  try {
    const raw = window.localStorage?.getItem('nge-kost:supabase:session');
    if (!raw) return null;
    const s = JSON.parse(raw) as { access_token?: string };
    return s.access_token ?? null;
  } catch {
    return null;
  }
}

function VisitKostPreview({ entry, social }: { entry: LeaderboardEntry & { rank: number }; social: SocialProfileData | null }) {
  const hash = [...entry.kostName].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const snap = social?.snapshot;
  const facadeWall = snap?.facade ? FACADE_BY_ID[snap.facade]?.wall : undefined;
  const wall = facadeWall ?? VISIT_WALLS[hash % VISIT_WALLS.length]!;
  const floors = snap ? Math.min(5, Math.max(1, snap.floors)) : Math.min(5, Math.max(2, Math.floor(entry.level / 4) + 2));
  const cols = snap ? Math.min(5, Math.max(2, Math.ceil(snap.rooms / floors))) : Math.min(4, Math.max(3, Math.floor(entry.level / 6) + 3));
  const premium = (snap?.tier ?? 0) >= 2 || entry.reputation >= 80 || entry.rank <= 3;
  const w = 196;
  const h = 118;
  const bW = Math.min(168, cols * 28 + 16);
  const bH = floors * 15 + 14;
  const x0 = (w - bW) / 2;
  const y0 = h - 18 - bH;
  const stepX = (bW - 18) / Math.max(1, cols);
  return (
    <div style="margin:10px auto 6px;border-radius:14px;overflow:hidden;border:1.5px solid #e2e8f0;background:linear-gradient(180deg,#8ec5e8 0%,#d7eff9 70%,#93cb72 70%,#86be66 100%);">
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" style="display:block;max-height:122px;" role="img" aria-label={`Pratinjau ${entry.kostName}`}>
        <circle cx={24} cy={22} r={9} fill="#ffe485" opacity={0.9} />
        <ellipse cx={162} cy={22} rx={16} ry={6} fill="#ffffff" opacity={0.75} />
        <rect x={x0 - 4} y={y0 - 4} width={bW + 8} height={6} rx={1.5} fill={premium ? '#eab308' : '#5b7c99'} />
        <rect x={x0} y={y0 + 2} width={bW} height={bH} rx={2} fill={wall} stroke="#1f7a70" stroke-width={1.2} />
        <rect x={x0 + bW - 14} y={y0 - 12} width={8} height={8} rx={1} fill="#7da0b8" />
        <line x1={x0 + 12} y1={y0 - 4} x2={x0 + 12} y2={y0 - 13} stroke="#334155" stroke-width={1.2} />
        <circle cx={x0 + 12} cy={y0 - 14} r={1.4} fill="#22c55e" />
        {Array.from({ length: floors }, (_, fl) =>
          Array.from({ length: cols }, (_, ci) => {
            const lit = ((hash + fl * 5 + ci * 3) % 3) !== 0;
            return (
              <rect
                key={`${fl}_${ci}`}
                x={x0 + 10 + ci * stepX}
                y={y0 + 8 + fl * 15}
                width={Math.min(18, stepX - 6)}
                height={9}
                rx={1.5}
                fill={lit ? '#ffe08a' : '#cfe9f5'}
                stroke="#5a3a24"
                stroke-width={0.7}
              />
            );
          }),
        )}
        {snap?.hasWarung && (
          <g transform={`translate(${x0 + bW + 3},${h - 32})`}>
            <rect width={16} height={16} rx={1} fill="#f6efe0" stroke="#8a5a3c" stroke-width={0.8} />
            <rect x={-1} y={0} width={18} height={4} fill="#e76f51" />
          </g>
        )}
        <rect x={w / 2 - 48} y={h - 27} width={96} height={12} rx={3} fill="#fffaf0" stroke="#8a5a3c" stroke-width={1} />
        <text x={w / 2} y={h - 19} text-anchor="middle" font-size={6.2} font-weight={800} fill="#1f7a70">
          {entry.kostName.slice(0, 18).toUpperCase()}
        </text>
        <rect x={0} y={h - 16} width={w} height={6} fill="#ebe6d8" />
        <rect x={0} y={h - 10} width={w} height={10} fill="#4b4f58" />
      </svg>
      {(snap || social?.hasWarnet || (social?.kudosCount ?? 0) > 0) && (
        <div class="row wrap" style="justify-content:center;gap:5px;padding:5px 8px;background:#fffaf0;border-top:1px solid #e2e8f0;font-size:0.72rem;font-weight:700;color:#475569;">
          {snap && <span>🏠 {snap.floors} Lantai · {snap.rooms} Kamar · {snap.commonCount} Fasilitas</span>}
          {social?.hasWarnet && <span style="color:#0f766e;">🖥️ Juragan Multi-Usaha</span>}
          {(social?.kudosCount ?? 0) > 0 && <span style="color:#b45309;">👍 {social!.kudosCount} Jempol</span>}
        </div>
      )}
    </div>
  );
}

function kudosKey(userId: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `nge-kost:kudos:${day}:${userId}`;
}

export function OnlineSheet({
  initialTab = 'peringkat',
  onClose,
  embedded = false,
}: {
  initialTab?: 'peringkat' | 'cloud' | 'akun';
  onClose?: () => void;
  embedded?: boolean;
}) {
  const s = useStore();
  const g = s.state;
  const user = s.online.currentUser();

  const [tab, setTab] = useState<'peringkat' | 'cloud' | 'akun'>(initialTab);
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Mode Auth
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [cityId, setCityId] = useState<CityId>('bandung');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editUsername, setEditUsername] = useState(user?.username ?? '');
  const [editCityId, setEditCityId] = useState<CityId>(user?.cityId ?? 'bandung');
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<(LeaderboardEntry & { rank: number }) | null>(null);
  const [visitSocial, setVisitSocial] = useState<SocialProfileData | null>(null);
  const [visiting, setVisiting] = useState<Omit<VisitKostProps, 'onClose'> | null>(null);
  const [mySocial, setMySocial] = useState<SocialProfileData | null>(null);
  const [kudosTick, setKudosTick] = useState(0);

  // Muat snapshot bangunan asli + jumlah jempol saat mengunjungi profil juragan lain
  useEffect(() => {
    if (!selectedEntry) { setVisitSocial(null); return; }
    let live = true;
    fetch(`/api/social/profile?userId=${encodeURIComponent(selectedEntry.userId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SocialProfileData | null) => { if (live && d) setVisitSocial(d); })
      .catch(() => { /* fallback visual tetap jalan */ });
    return () => { live = false; };
  }, [selectedEntry?.userId]);

  // Muat status sosial milik sendiri (total jempol diterima, lencana komunitas, sinergi Warnet cloud)
  useEffect(() => {
    const token = readAccessToken();
    if (!token || !user || user.isGuest) return;
    let live = true;
    fetch('/api/social/profile?me=1', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SocialProfileData | null) => {
        if (!live || !d) return;
        setMySocial(d);
        try { window.localStorage?.setItem('nge-kost:warnet-cloud', d.hasWarnet ? '1' : '0'); } catch { /* abaikan */ }
      })
      .catch(() => { /* abaikan */ });
  }, [user?.id, tab]);

  // Tutup dengan tombol Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const refreshCloud = async () => {
    if (!user || user.isGuest) { setCloudSaves([]); return; }
    setLoading(true);
    const r = await s.online.listCloudSaves();
    setLoading(false);
    if (r.ok) setCloudSaves(r.data ?? []);
  };

  useEffect(() => {
    if (tab === 'cloud') void refreshCloud();
  }, [tab, user?.id]);

  useEffect(() => {
    // Deteksi jika pengguna membuka tautan reset kata sandi dari email
    const adapter = s.online as unknown as { hasRecoverySession?: () => boolean };
    if (adapter.hasRecoverySession?.()) {
      setAuthMode('reset');
      setMsg(t('auth.reset_title'));
    }
  }, []);

  const handleAuth = async (e: Event) => {
    e.preventDefault();
    setErr('');
    setMsg('');

    if (authMode === 'register') {
      const cleanUname = username.trim();
      if (cleanUname.length < 3 || cleanUname.length > 20) {
        setErr('Nama Juragan harus antara 3 hingga 20 karakter.');
        return;
      }
      if (containsProfanity(cleanUname)) {
        setErr('Nama Juragan mengandung kata yang tidak diperbolehkan. Mohon gunakan nama yang santun.');
        return;
      }
    }

    setLoading(true);
    const r = authMode === 'register'
      ? await s.online.signUp(email, password, username.trim(), cityId)
      : await s.online.signIn(email, password);
    setLoading(false);
    if (!r.ok) {
      setErr(t(r.error ?? 'err.auth_wrong'));
      return;
    }
    setPassword('');
    if (authMode === 'register' && !s.online.currentUser()) {
      // Server meminta konfirmasi email: belum ada sesi, jadi arahkan pemain untuk memeriksa email lalu masuk.
      setAuthMode('login');
      setMsg(t('auth.confirm_email'));
      return;
    }
    setMsg(t('auth.welcome', { name: r.data?.username ?? '' }));
    s.notifyOnline();
  };

  const handleGoogleLogin = async () => {
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.signInWithOAuth?.('google');
    setLoading(false);
    if (r && !r.ok) {
      setErr(t(r.error ?? 'err.network'));
    } else if (r?.data && typeof r.data === 'object' && 'username' in r.data) {
      setMsg(t('auth.welcome', { name: (r.data as { username: string }).username }));
      s.notifyOnline();
    }
  };

  const handleForgotPassword = async (e: Event) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.resetPassword?.(email);
    setLoading(false);
    if (!r?.ok) {
      setErr(t(r?.error ?? 'err.network'));
      return;
    }
    setMsg(t('auth.forgot_sent'));
  };

  const handleResetPassword = async (e: Event) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.updatePassword?.(newPassword);
    setLoading(false);
    if (!r?.ok) {
      setErr(t(r?.error ?? 'err.network'));
      return;
    }
    setMsg(t('auth.reset_success'));
    setNewPassword('');
    setAuthMode('login');
  };

  const [delOpen, setDelOpen] = useState(false);
  const [delName, setDelName] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState('');

  /** Unduh semua data milik pemain yang tersimpan: profil dan simpanan Cloud (hak akses data pribadi). */
  const handleExportData = async () => {
    const slots = ['auto', '1', '2', '3'];
    const saves: Record<string, unknown> = {};
    for (const sl of slots) {
      const r = await s.online.downloadCloudSave(sl);
      if (r.ok && r.data) saves[sl] = r.data;
    }
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), username: user?.username ?? '', saves }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nge-kost-data-saya.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleDeleteAccount = async () => {
    const u = (await s.online.ensureValidSession?.()) ?? s.online.currentUser();
    if (!u || u.isGuest || !u.accessToken) { setDelErr('Sesi berakhir. Masuk lagi lalu coba ulang.'); return; }
    setDelBusy(true); setDelErr('');
    try {
      const r = await fetch('/api/account/delete', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.accessToken}` }, body: JSON.stringify({ confirm: delName }) });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) { setDelErr(d.error || 'Gagal menghapus akun.'); setDelBusy(false); return; }
      track('account_deleted');
      await s.online.signOut();
      s.quit();
      setDelOpen(false);
      setMsg('Akunmu sudah dihapus. Terima kasih sudah bermain!');
      s.notifyOnline();
    } catch { setDelErr('Koneksi terputus.'); }
    setDelBusy(false);
  };

  const handleLogout = async () => {
    await s.online.signOut();
    setMsg(t('auth.logged_out'));
    s.notifyOnline();
  };

  const handleSaveProfile = async (e: Event) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const clean = editUsername.trim();
    if (clean.length < 2 || clean.length > 24) {
      setErr(t('err.auth_username'));
      return;
    }
    if (containsProfanity(clean)) {
      setErr(t('err.auth_profanity'));
      return;
    }
    setLoading(true);
    const r = await s.online.updateProfile?.(clean, editCityId);
    setLoading(false);
    if (!r?.ok) {
      setErr(t(r?.error ?? 'err.network'));
      return;
    }
    setEditingProfile(false);
    setMsg(t('auth.profile_saved'));
    s.notifyOnline();
  };

  const handleUpload = async (slot: string) => {
    if (!g) return;
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.syncCloud(slot);
    setLoading(false);
    if (!r.ok) setErr(t(r.error ?? 'err.network'));
    else {
      setMsg(t('cloud.uploaded', { slot }));
      await refreshCloud();
    }
  };

  const handleDownload = async (slot: string) => {
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.downloadCloudSave(slot);
    setLoading(false);
    if (!r.ok || !r.data) {
      setErr(t(r.error ?? 'err.cloud_missing'));
      return;
    }
    s.loadState(r.data, { slot, updatedAt: cloudSaves.find((c) => c.slot === slot)?.updatedAt ?? '' });
    onClose?.();
  };

  const handleDelete = async (slot: string) => {
    setErr('');
    const r = await s.online.deleteCloudSave(slot);
    if (r.ok) await refreshCloud();
  };

  const formatScore = (c: LeaderboardCategory, v: number): string => {
    if (c === 'net_worth') return formatRupiah(v);
    return t('lb.pts', { n: v });
  };

  const getJuraganHonorTitle = (score: number) => {
    if (score >= 1_000_000_000) return { title: 'Konglomerat Kos Nusantara', badge: '🏆 Legenda', bg: '#fef3c7', color: '#92400e' };
    if (score >= 500_000_000) return { title: 'Sultan Kos Metropolitan', badge: '💎 Sultan', bg: '#ccfbf1', color: '#0f766e' };
    if (score >= 250_000_000) return { title: 'Juragan Kos Elit', badge: '⭐ Elit', bg: '#e0f2fe', color: '#0369a1' };
    if (score >= 100_000_000) return { title: 'Juragan Kos Sukses', badge: '🚀 Mapan', bg: '#dcfce7', color: '#15803d' };
    if (score >= 40_000_000) return { title: 'Pengusaha Kos Berkembang', badge: '📈 Aktif', bg: '#ffedd5', color: '#b45309' };
    return { title: 'Juragan Kos Rintisan', badge: '🌱 Rintisan', bg: '#f1f5f9', color: '#475569' };
  };

  // Validasi real-time username saat mendaftar
  const usernameIsProfane = authMode === 'register' && username.trim().length > 0 && containsProfanity(username.trim());

  // 1. Tampilan Standalone Welcome Dialog / Gerbang Login Wajib jika pengguna belum login
  const needGate = !user || user.isGuest;
  if (needGate) {
    const card = (
      <div class={`online-welcome-card ${embedded ? 'embedded-gate' : ''}`} onClick={(e) => e.stopPropagation()}>
        {!embedded && (
          <button
            type="button"
            class="online-modal-close"
            onClick={onClose}
            aria-label={t('ui.close')}
          >
            ✕
          </button>
        )}

        {msg && <div class="online-alert pos">{msg}</div>}
        {err && <div class="online-alert neg">{err}</div>}

          {/* Modal Info Tambahan: Tentang atau Kebijakan Privasi */}
          {infoModal === 'about' ? (
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <b style="font-size:1.15rem;color:#0f172a;display:block;margin-bottom:0.4rem;">
                Tentang Nge Kost Simulator
              </b>
              <p style="font-size:0.88rem;color:#475569;line-height:1.55;margin:0 0 0.8rem;">
                <b>Nge Kost Simulator</b> adalah game simulasi juragan kos-kosan gratis buatan Indonesia. Bangun kos dari kamar sederhana, terima penghuni unik, hadapi pungli dan drama sehari-hari, ekspansi bisnis, dan capai puncak kejayaan di papan peringkat nasional!
              </p>
              <p style="font-size:0.82rem;color:#64748b;margin:0 0 1.2rem;">
                Versi 1.3.0 · Dibuat dengan cinta menggunakan Preact, TypeScript, dan Supabase Cloud.
              </p>
              <button
                type="button"
                class="auth-btn-code"
                style="min-height:44px;"
                onClick={() => setInfoModal(null)}
              >
                ← Kembali
              </button>
            </div>
          ) : infoModal === 'privacy' ? (
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <b style="font-size:1.15rem;color:#0f172a;display:block;margin-bottom:0.4rem;">
                Kebijakan Privasi
              </b>
              <p style="font-size:0.88rem;color:#475569;line-height:1.55;margin:0 0 0.6rem;">
                Keamanan dan privasi juragan adalah prioritas kami:
              </p>
              <ul style="font-size:0.85rem;color:#475569;line-height:1.5;padding-left:1.2rem;margin:0 0 1.2rem;">
                <li>Akun Google / Email hanya digunakan untuk autentikasi dan menyimpan progres kosan di Cloud Save.</li>
                <li>Nama Juragan dan skor leaderboard ditampilkan secara publik pada peringkat.</li>
                <li>Kami tidak membagikan atau menjual data pribadi Anda kepada pihak ketiga manapun.</li>
                <li>Kata sandi dienkripsi dengan standar industri oleh Supabase Auth.</li>
              </ul>
              <button
                type="button"
                class="auth-btn-code"
                style="min-height:44px;"
                onClick={() => setInfoModal(null)}
              >
                ← Kembali
              </button>
            </div>
          ) : authMode === 'forgot' ? (
            /* Sub-tampilan Lupa Password */
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <b style="font-size:1.2rem;color:#0f172a;display:block;margin-bottom:0.25rem;">
                {t('auth.forgot_title')}
              </b>
              <p style="font-size:0.88rem;color:#64748b;margin:0 0 1.2rem;line-height:1.45;">
                {t('auth.forgot_desc')}
              </p>
              <form class="stack" onSubmit={handleForgotPassword}>
                <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                  {t('auth.email')}
                  <input
                    type="email"
                    required
                    value={email}
                    placeholder="nama@email.com"
                    onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                  />
                </label>
                <button
                  type="submit"
                  class="primary"
                  style="min-height:48px;font-weight:700;margin-top:0.6rem;"
                  disabled={loading}
                >
                  {t('auth.forgot_btn')}
                </button>
                <button
                  type="button"
                  class="btn-link"
                  style="margin-top:0.8rem;text-align:center;color:#64748b;font-weight:600;"
                  onClick={() => { setAuthMode('login'); setErr(''); setMsg(''); }}
                >
                  ← {t('auth.back')}
                </button>
              </form>
            </div>
          ) : authMode === 'reset' ? (
            /* Sub-tampilan Atur Sandi Baru */
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <b style="font-size:1.2rem;color:#0f172a;display:block;margin-bottom:0.25rem;">
                {t('auth.reset_title')}
              </b>
              <form class="stack" onSubmit={handleResetPassword}>
                <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                  {t('auth.new_password')}
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onInput={(e) => setNewPassword((e.target as HTMLInputElement).value)}
                  />
                </label>
                <button
                  type="submit"
                  class="primary"
                  style="min-height:48px;font-weight:700;margin-top:0.6rem;"
                  disabled={loading}
                >
                  {t('auth.reset_btn')}
                </button>
                <button
                  type="button"
                  class="btn-link"
                  style="margin-top:0.8rem;text-align:center;color:#64748b;font-weight:600;"
                  onClick={() => { setAuthMode('login'); setErr(''); setMsg(''); }}
                >
                  ← {t('auth.back')}
                </button>
              </form>
            </div>
          ) : (
            /* Tampilan Utama: Masuk / Daftar via Google atau Email */
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <div style="text-align:center;margin-bottom:1.1rem;">
                <div class="auth-hero-icon" aria-hidden="true" style="margin-bottom:4px;"><HudIcon name="kos" size={56} /></div>
                <h2 class="auth-hero-title" style="margin:0 0 6px!important;">{t('auth.hero_title')}</h2>
                <p class="auth-hero-subtitle" style="margin:0 auto 10px;">{t('auth.hero_subtitle')}</p>
              </div>

              <button
                type="button"
                class="auth-btn-google"
                disabled={loading}
                onClick={() => void handleGoogleLogin()}
                style="margin-bottom:0.8rem;"
              >
                <GoogleIcon />
                <span>{t('auth.btn_google')}</span>
              </button>

              <div class="auth-divider-line-label">
                <span>{t('auth.or_divider')}</span>
              </div>

              <div style="display:flex;justify-content:center;margin-bottom:0.9rem;">
                <div class="auth-seg-toggle">
                  <button
                    type="button"
                    class={authMode === 'login' ? 'active' : ''}
                    onClick={() => { setAuthMode('login'); setErr(''); }}
                  >
                    {t('auth.login')}
                  </button>
                  <button
                    type="button"
                    class={authMode === 'register' ? 'active' : ''}
                    onClick={() => { setAuthMode('register'); setErr(''); }}
                  >
                    {t('auth.register')}
                  </button>
                </div>
              </div>

              <form class="stack" onSubmit={handleAuth} style="margin-top:0.2rem;">
                {authMode === 'register' && (
                  <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                    {t('auth.username')}
                    <input
                      required
                      value={username}
                      placeholder="Contoh: Juragan Bambang"
                      onInput={(e) => setUsername((e.target as HTMLInputElement).value)}
                    />
                    {usernameIsProfane && (
                      <small style="color:#dc2626;font-size:0.78rem;margin-top:2px;display:block;">
                        ⚠️ Mengandung kata tidak pantas. Gunakan nama yang santun.
                      </small>
                    )}
                  </label>
                )}

                <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                  {t('auth.email')}
                  <input
                    type="email"
                    required
                    value={email}
                    placeholder="nama@email.com"
                    onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                  />
                </label>

                <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                  {t('auth.password')}
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    placeholder="Minimal 6 karakter"
                    onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                  />
                </label>

                {authMode === 'login' && (
                  <div class="row right" style="margin-top:-0.2rem;">
                    <button
                      type="button"
                      class="btn-link"
                      style="font-size:0.82rem;color:#0284c7;"
                      onClick={() => { setAuthMode('forgot'); setErr(''); setMsg(''); }}
                    >
                      {t('auth.forgot_pwd')}
                    </button>
                  </div>
                )}

                {authMode === 'register' && (
                  <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                    {t('start.city')}
                    <select
                      value={cityId}
                      onChange={(e) => setCityId((e.target as HTMLSelectElement).value as CityId)}
                    >
                      {CITIES.map((c) => (
                        <option value={c.id}>{t(`city.${c.id}`)}</option>
                      ))}
                    </select>
                  </label>
                )}

                <button
                  type="submit"
                  class="primary"
                  style="margin-top:0.6rem;min-height:48px;font-weight:700;"
                  disabled={loading || (authMode === 'register' && usernameIsProfane)}
                >
                  {authMode === 'register' ? t('auth.register_btn') : t('auth.login_btn')}
                </button>
              </form>

              <hr class="auth-divider-line" />

              <div class="auth-hero-footer">
                <p class="auth-footer-text">
                  <strong>Nge Kost Simulator</strong> {t('auth.about_desc')}
                </p>
                <div class="auth-footer-links">
                  <button
                    type="button"
                    class="link-btn"
                    onClick={() => setInfoModal('about')}
                  >
                    {t('auth.about_link')}
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    class="link-btn"
                    onClick={() => setInfoModal('privacy')}
                  >
                    {t('auth.privacy_link')}
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>
    );
    if (embedded) return card;
    return (
      <div class="online-modal-backdrop" onClick={onClose}>
        {card}
      </div>
    );
  }

  // 2. Tampilan Penuh Online & Papan Peringkat (Pengguna Sudah Masuk atau Melihat Peringkat)
  return (
    <div class="online-modal-backdrop" onClick={onClose}>
      <div class="online-sheet-card" onClick={(e) => e.stopPropagation()}>
        {/* Header Modal */}
        <header class="online-sheet-header">
          <div class="row" style="gap:8px;">
            <b style="font-size:1.15rem;color:#0f172a;letter-spacing:-0.01em;">
              {t('online.title')}
            </b>
            <span class="online-user-pill">👑 {user.username}</span>
          </div>
          <button
            type="button"
            class="online-modal-close"
            onClick={onClose}
            aria-label={t('ui.close')}
          >
            ✕
          </button>
        </header>

        {/* Tab Navigasi Modern */}
        <div class="online-tabs-bar">
          <button
            type="button"
            class={`online-tab-btn ${tab === 'peringkat' ? 'active' : ''}`}
            onClick={() => setTab('peringkat')}
          >
            🏆 {t('online.tab_lb')}
          </button>
          <button
            type="button"
            class={`online-tab-btn ${tab === 'cloud' ? 'active' : ''}`}
            onClick={() => setTab('cloud')}
          >
            ☁️ {t('online.tab_cloud')}
          </button>
          <button
            type="button"
            class={`online-tab-btn ${tab === 'akun' ? 'active' : ''}`}
            onClick={() => setTab('akun')}
          >
            👤 {t('online.tab_auth')}
          </button>
        </div>

        {/* Konten Tab Scrollable */}
        <div class="online-sheet-body">
          {msg && <div class="online-alert pos">{msg}</div>}
          {err && <div class="online-alert neg">{err}</div>}

          {/* TAB 1: PERINGKAT */}
          {tab === 'peringkat' && <LeaderboardTab onOpen={(e) => setSelectedEntry(e)} onLogin={() => setTab('akun')} onVisit={(v) => { setVisiting({ ...v }); }} />}

          {/* TAB 2: CLOUD SAVE */}
          {tab === 'cloud' && (
            <section class="stack" style="gap:12px;">
              {g && (
                <div class="online-card stack">
                  <b style="color:#0f172a;">{t('cloud.upload_title')}</b>
                  <div class="row wrap" style="gap:8px;margin-top:4px;">
                    {['auto', '1', '2', '3'].map((slot) => (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleUpload(slot)}
                        style="flex:1;min-width:70px;font-size:0.85rem;font-weight:600;"
                      >
                        {t('cloud.save_slot', { slot: t(`slot.${slot}`, { n: slot }) })}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cloudSaves.length === 0 ? (
                <p style="text-align:center;color:#64748b;padding:1.5rem 0;">{t('cloud.empty')}</p>
              ) : (
                <ul class="plain" style="gap:8px;">
                  {cloudSaves.map((cs) => (
                    <li class="online-card row between">
                      <div>
                        <b style="color:#0f172a;font-size:0.95rem;">
                          {t(`slot.${cs.slot}`, { n: cs.slot })} · {cs.kostName}
                        </b>
                        <div style="font-size:0.8rem;color:#64748b;margin-top:2px;">
                          {t(`city.${cs.cityId}`)} · {formatDateShort(parseIso(cs.gameDate))} · {formatRupiah(cs.netWorth)}
                        </div>
                      </div>
                      <div class="row" style="gap:6px;">
                        <button
                          type="button"
                          class="primary btn-sm"
                          disabled={loading}
                          onClick={() => void handleDownload(cs.slot)}
                        >
                          {t('save.load')}
                        </button>
                        <button
                          type="button"
                          class="danger btn-sm"
                          disabled={loading}
                          onClick={() => void handleDelete(cs.slot)}
                        >
                          {t('save.delete')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* TAB 3: AKUN JURAGAN */}
          {tab === 'akun' && (
            <section class="stack" style="gap:12px;">
              <div class="online-card stack" style="text-align:center;padding:1.8rem 1.2rem;">
                <div style="font-size:3.5rem;line-height:1;margin-bottom:0.4rem;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.1));">
                  👑
                </div>
                <b style="font-size:1.35rem;color:#0f172a;margin:0;">
                  {user.username}
                </b>
                <div style="font-size:0.88rem;color:#64748b;">
                  {user.email || 'Akun Online'} · {t(`city.${user.cityId}`)}
                </div>

                {!editingProfile ? (
                  <button
                    type="button"
                    style="align-self:center;margin-top:0.6rem;padding:6px 14px;font-size:0.86rem;"
                    onClick={() => {
                      setEditUsername(user.username);
                      setEditCityId(user.cityId);
                      setEditingProfile(true);
                      setErr('');
                      setMsg('');
                    }}
                  >
                    ✏️ {t('auth.edit_profile')}
                  </button>
                ) : (
                  <form class="stack" onSubmit={handleSaveProfile} style="text-align:left;margin-top:0.9rem;padding-top:0.9rem;border-top:1px solid #e2e8f0;">
                    <label style="color:#334155;font-weight:600;font-size:0.85rem;">
                      {t('auth.username')}
                      <input
                        required
                        minLength={2}
                        maxLength={24}
                        value={editUsername}
                        onInput={(e) => setEditUsername((e.target as HTMLInputElement).value)}
                      />
                      {containsProfanity(editUsername) && (
                        <small style="color:#dc2626;font-size:0.78rem;margin-top:2px;display:block;">
                          ⚠️ Mengandung kata tidak pantas. Gunakan nama yang santun.
                        </small>
                      )}
                    </label>
                    <label style="color:#334155;font-weight:600;font-size:0.85rem;">
                      {t('start.city')}
                      <select
                        value={editCityId}
                        onChange={(e) => setEditCityId((e.target as HTMLSelectElement).value as CityId)}
                      >
                        {CITIES.map((c) => (
                          <option value={c.id}>{t(`city.${c.id}`)}</option>
                        ))}
                      </select>
                    </label>
                    <div class="row" style="gap:8px;margin-top:4px;">
                      <button
                        type="submit"
                        class="primary"
                        style="flex:1;"
                        disabled={loading || containsProfanity(editUsername)}
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingProfile(false); setErr(''); }}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}

                {/* Event Komunitas Online Bulanan & Apresiasi Diterima */}
                {(() => {
                  const monthKey = mySocial?.monthKey ?? new Date().toISOString().slice(0, 7);
                  const rooms = g ? allRooms(g) : [];
                  const occPct = rooms.length ? Math.round((rooms.filter((r) => r.tenantId).length / rooms.length) * 100) : 0;
                  const rep = Math.round(g?.reputation ?? 0);
                  const eligible = rep >= 70 && occPct >= 80;
                  const badges = mySocial?.communityBadges ?? [];
                  const claimed = badges.includes(monthKey);
                  const claimCommunity = async () => {
                    const token = readAccessToken();
                    if (!token) return;
                    const r = await fetch('/api/social/profile', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ action: 'claim_community', badgeKey: monthKey }),
                    });
                    if (r.ok) {
                      const d = (await r.json()) as { communityBadges?: string[] };
                      setMySocial((prev) => ({
                        snapshot: prev?.snapshot ?? null,
                        hasWarnet: prev?.hasWarnet ?? false,
                        kudosCount: prev?.kudosCount ?? 0,
                        monthKey,
                        communityBadges: d.communityBadges ?? [...badges, monthKey],
                      }));
                      setMsg('🎖️ Lencana Event Komunitas bulan ini resmi disimpan di akunmu!');
                    }
                  };
                  return (
                    <div class="online-card stack" style="text-align:left;margin-top:12px;">
                      <div class="row between">
                        <b style="color:#0f172a;">🌟 Event Komunitas ({monthKey})</b>
                        <span class="tag gold">👍 {mySocial?.kudosCount ?? 0} Jempol</span>
                      </div>
                      <small style="color:#475569;">
                        Tantangan bersama bulan ini: pertahankan <b>Reputasi ≥ 70</b> ({rep}/70) dan <b>Hunian ≥ 80%</b> ({occPct}%/80%) untuk lencana profil eksklusif di cloud.
                      </small>
                      {badges.length > 0 && (
                        <div class="row wrap" style="gap:4px;">
                          {badges.map((b) => <span key={b} class="online-badge-pill">🎖️ Juara Komunitas {b}</span>)}
                        </div>
                      )}
                      {mySocial?.hasWarnet && (
                        <span class="online-badge-pill verified">🖥️ Juragan Multi-Usaha (Terkoneksi dengan Warnet)</span>
                      )}
                      <button
                        type="button"
                        class="primary"
                        disabled={claimed || !eligible}
                        onClick={() => void claimCommunity()}
                      >
                        {claimed ? '✓ Lencana Bulan Ini Sudah Diklaim' : eligible ? '🎖️ Klaim Lencana Komunitas' : 'Capai Reputasi 70 & Hunian 80% dulu'}
                      </button>
                    </div>
                  );
                })()}

                <div style="margin-top:1.2rem;border-top:1px solid #e2e8f0;padding-top:1.2rem;">
                  <button
                    type="button"
                    class="danger"
                    style="width:100%;min-height:44px;font-weight:700;"
                    onClick={() => void handleLogout()}
                  >
                    🚪 {t('auth.logout')}
                  </button>
                  <div style="display:grid;gap:8px;margin-top:14px;">
                    <button type="button" style="width:100%;min-height:40px;font-weight:700;" onClick={() => void handleExportData()}>⬇ Unduh data saya</button>
                    {!delOpen ? (
                      <button type="button" style="width:100%;min-height:40px;font-weight:700;color:#b91c1c;" onClick={() => setDelOpen(true)}>Hapus akun saya</button>
                    ) : (
                      <div class="card" style="display:grid;gap:8px;border-color:#fca5a5;">
                        <small class="hint" style="color:#b91c1c;font-weight:700;">Semua progres, simpanan Cloud, dan peringkatmu akan dihapus permanen dan tidak bisa dikembalikan. Ketik username <b>{user?.username}</b> untuk mengonfirmasi.</small>
                        <input type="text" value={delName} maxLength={40} placeholder="Ketik username" onInput={(e) => setDelName((e.target as HTMLInputElement).value)} />
                        {delErr && <small class="hint" style="color:#b91c1c;font-weight:700;">{delErr}</small>}
                        <div class="row" style="gap:8px;">
                          <button type="button" style="flex:1;" onClick={() => { setDelOpen(false); setDelName(''); setDelErr(''); }}>Batal</button>
                          <button type="button" class="danger" style="flex:1;font-weight:800;" disabled={delBusy || delName.trim().length < 2} onClick={() => void handleDeleteAccount()}>{delBusy ? 'Menghapus…' : 'Hapus permanen'}</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Modal Inspeksi Profil Publik Juragan */}
        {selectedEntry && (() => {
          const honor = getJuraganHonorTitle(selectedEntry.score);
          const medal = selectedEntry.rank === 1 ? '🥇' : selectedEntry.rank === 2 ? '🥈' : selectedEntry.rank === 3 ? '🥉' : `#${selectedEntry.rank}`;
          const isMine = user && selectedEntry.userId === user.id;
          const repStars = Math.min(5, Math.max(1, Math.round((selectedEntry.reputation / 100) * 5)));
          const estRooms = Math.max(4, selectedEntry.level * 2);
          const rankTier = selectedEntry.rank === 1 ? 'rank-1' : selectedEntry.rank === 2 ? 'rank-2' : selectedEntry.rank === 3 ? 'rank-3' : '';

          return (
            <div
              class="online-modal-backdrop"
              style="z-index:1100;background:rgba(15,23,42,0.8);"
              onClick={() => setSelectedEntry(null)}
            >
              <div
                class="juragan-profile-card"
                style={(visitSocial?.snapshot?.goldenFrame || (isMine && s.state?.decor.goldenFrame))
                  ? 'border:2px solid #eab308;box-shadow:0 0 24px rgba(234,179,8,0.45);background:linear-gradient(180deg,#fffbeb,#ffffff 32%);'
                  : undefined}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  class="online-modal-close"
                  onClick={() => setSelectedEntry(null)}
                  aria-label={t('ui.close')}
                >
                  ✕
                </button>

                {/* Avatar & Medali */}
                <div class={`juragan-avatar-wrap ${rankTier}`}>
                  <span>{isMine ? '👑' : selectedEntry.rank <= 3 ? '🏆' : '👤'}</span>
                  {selectedEntry.rank <= 3 && (
                    <span class="juragan-medal-badge">{medal}</span>
                  )}
                </div>

                <div class="row" style="justify-content:center;gap:6px;align-items:center;">
                  <b style={(visitSocial?.snapshot?.goldenFrame || (isMine && s.state?.decor.goldenFrame))
                    ? 'font-size:1.35rem;color:#92400e;letter-spacing:-0.01em;'
                    : 'font-size:1.35rem;color:#0f172a;letter-spacing:-0.01em;'}
                  >
                    {(visitSocial?.snapshot?.goldenFrame || (isMine && s.state?.decor.goldenFrame)) ? '✨ ' : ''}{selectedEntry.username}
                  </b>
                  {(visitSocial?.snapshot?.supporterBadge || (isMine && s.state?.decor.supporterBadge)) && (
                    <span class="tag gold" style="font-size:0.72rem;">👑 Sultan</span>
                  )}
                  {selectedEntry.verified && (
                    <span
                      title="Skor terverifikasi engine simulasi anti-cheat"
                      style="color:#0284c7;font-size:1.1rem;font-weight:bold;"
                    >
                      ✓
                    </span>
                  )}
                  {isMine && <span class="tag-mine">Akun Anda</span>}
                </div>

                {/* Gelar Kehormatan */}
                <div style="margin-top:2px;">
                  <span
                    class="juragan-title-tag"
                    style={{ background: honor.bg, color: honor.color }}
                  >
                    {honor.title}
                  </span>
                </div>

                <div style="font-size:0.88rem;color:#64748b;margin-top:6px;">
                  🏠 <b>{selectedEntry.kostName}</b> · 📍 {t(`city.${selectedEntry.cityId}`)}
                </div>

                {/* Mode Kunjungi: Pratinjau Visual Bangunan Kost Asli */}
                <VisitKostPreview entry={selectedEntry} social={visitSocial} />

                {/* Badges Prestasi */}
                <div class="row wrap" style="justify-content:center;gap:6px;margin-top:10px;">
                  <span class="online-badge-pill">
                    {selectedEntry.rank === 1
                      ? '🥇 Juara 1 Nasional'
                      : selectedEntry.rank === 2
                      ? '🥈 Runner-Up 1'
                      : selectedEntry.rank === 3
                      ? '🥉 Runner-Up 2'
                      : selectedEntry.rank <= 10
                      ? '🎖️ Top 10 Juragan'
                      : '🏅 Peserta Peringkat'}
                  </span>
                  <span class="online-badge-pill verified">
                    🛡️ Terverifikasi Anti-Cheat
                  </span>
                </div>

                {/* Grid Statistik Bisnis */}
                <div class="juragan-stat-grid">
                  <div class="juragan-stat-box">
                    <small>💰 {t(`lb.cat.${selectedEntry.category}`)}</small>
                    <b style="color:#0f766e;">
                      {formatScore(selectedEntry.category, selectedEntry.score)}
                    </b>
                  </div>
                  <div class="juragan-stat-box">
                    <small>⭐ Reputasi Kos</small>
                    <b>
                      {selectedEntry.reputation}/100{' '}
                      <span style="color:#eab308;font-size:0.8rem;">
                        {'★'.repeat(repStars)}{'☆'.repeat(5 - repStars)}
                      </span>
                    </b>
                  </div>
                  <div class="juragan-stat-box">
                    <small>🏢 Tingkat Properti</small>
                    <b>Level {selectedEntry.level} (~{estRooms} Kamar)</b>
                  </div>
                  <div class="juragan-stat-box">
                    <small>⏱️ Masa Operasional</small>
                    <b>{selectedEntry.elapsedDays} Hari Bertahan</b>
                  </div>
                </div>

                {/* Fasilitas & Karakteristik Kota */}
                <div class="juragan-snapshot-box">
                  <b style="font-size:0.82rem;color:#0f766e;display:block;margin-bottom:4px;">
                    📋 Snapshot Bisnis Juragan
                  </b>
                  <p style="font-size:0.8rem;color:#475569;margin:0 0 6px;line-height:1.45;">
                    {t(`citydesc.${selectedEntry.cityId}`)}
                  </p>
                  <small style="font-size:0.75rem;color:#64748b;display:block;">
                    🕒 Skor terakhir tercatat: {formatDateShort(parseIso(selectedEntry.updatedAt))}
                  </small>
                </div>

                {/* Tombol Aksi */}
                {isMine ? (
                  <div class="stack" style="gap:8px;">
                    <button
                      type="button"
                      class="primary"
                      style="width:100%;min-height:46px;font-weight:800;"
                      onClick={() => {
                        const target = {
                          targetUserId: selectedEntry.userId,
                          username: selectedEntry.username,
                          kostName: selectedEntry.kostName,
                          cityId: selectedEntry.cityId,
                          rank: selectedEntry.rank,
                        };
                        setSelectedEntry(null);
                        setVisiting(target);
                      }}
                    >
                      📖 Lihat Buku Tamu & Interior Kost Saya
                    </button>
                    <button
                      type="button"
                      class="auth-btn-code"
                      style="width:100%;min-height:42px;font-weight:700;"
                      onClick={() => {
                        setSelectedEntry(null);
                        setTab('akun');
                      }}
                    >
                      👑 Kelola Akun Saya
                    </button>
                  </div>
                ) : (() => {
                  const key = kudosKey(selectedEntry.userId);
                  let praised = false;
                  void kudosTick;
                  try { praised = !!window.localStorage?.getItem(key); } catch { praised = false; }
                  const giveKudos = async () => {
                    try { window.localStorage?.setItem(key, '1'); } catch { /* abaikan */ }
                    setKudosTick((v) => v + 1);
                    const token = readAccessToken();
                    if (!token) return;
                    try {
                      const r = await fetch('/api/social/profile', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ action: 'kudos', targetUserId: selectedEntry.userId }),
                      });
                      if (r.ok) {
                        const d = (await r.json()) as { kudosCount?: number };
                        setVisitSocial((prev) => prev ? { ...prev, kudosCount: d.kudosCount ?? prev.kudosCount + 1 } : { snapshot: null, hasWarnet: false, kudosCount: d.kudosCount ?? 1, communityBadges: [] });
                      }
                    } catch { /* fallback lokal tetap aktif */ }
                  };
                  return (
                    <div class="stack" style="gap:8px;">
                      <button
                        type="button"
                        class="primary"
                        style="width:100%;min-height:46px;font-weight:800;background:linear-gradient(135deg,#0f766e,#14b8a6);border:none;"
                        onClick={() => {
                          const target = {
                            targetUserId: selectedEntry.userId,
                            username: selectedEntry.username,
                            kostName: selectedEntry.kostName,
                            cityId: selectedEntry.cityId,
                            rank: selectedEntry.rank,
                          };
                          rememberVisit({ targetUserId: target.targetUserId, username: target.username, kostName: target.kostName, cityId: target.cityId });
                          setSelectedEntry(null);
                          setVisiting(target);
                        }}
                      >
                        🚪 Masuk & Kunjungi {selectedEntry.kostName}
                      </button>
                      <button
                        type="button"
                        class="auth-btn-code"
                        disabled={praised}
                        style="width:100%;min-height:42px;font-weight:700;"
                        onClick={() => void giveKudos()}
                      >
                        {praised ? `👍 Apresiasi Terkirim (${visitSocial?.kudosCount ?? 1})` : `👍 Beri Jempol ke ${selectedEntry.kostName}`}
                      </button>
                      <button
                        type="button"
                        class="auth-btn-code"
                        style="width:100%;min-height:40px;"
                        onClick={() => setSelectedEntry(null)}
                      >
                        Tutup Profil
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })()}
      </div>
      {visiting && <VisitKostView {...visiting} onClose={() => setVisiting(null)} />}
    </div>
  );
}
