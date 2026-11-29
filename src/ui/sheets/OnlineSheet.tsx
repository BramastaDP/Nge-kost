import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { CHALLENGES } from '../../data/challenges';
import { CITIES } from '../../data/cities';
import { parseIso } from '../../engine/calendar';
import type { CityId } from '../../engine/types';
import { containsProfanity } from '../../online/profanity';
import {
  buildSubmissionFromState,
  weeklyChallengeInfo,
  type CloudSaveMeta,
  type LeaderboardCategory,
  type LeaderboardEntry,
} from '../../online';
import { useStore } from '../store';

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

export function OnlineSheet({
  initialTab = 'peringkat',
  onClose,
}: {
  initialTab?: 'peringkat' | 'cloud' | 'akun';
  onClose?: () => void;
}) {
  const s = useStore();
  const g = s.state;
  const user = s.online.currentUser();
  const weekly = weeklyChallengeInfo();

  const [tab, setTab] = useState<'peringkat' | 'cloud' | 'akun'>(initialTab);
  const [cat, setCat] = useState<LeaderboardCategory>('net_worth');
  const [scope, setScope] = useState<string>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Mode Auth
  const [authMode, setAuthMode] = useState<'hero' | 'login' | 'register' | 'forgot' | 'reset'>('hero');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [cityId, setCityId] = useState<CityId>('bandung');
  const [guestName] = useState('Tamu Juragan');
  const [browseWithoutLogin, setBrowseWithoutLogin] = useState(false);
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<(LeaderboardEntry & { rank: number }) | null>(null);

  const effectiveScope =
    cat === 'weekly' ? weekly.weekKey : cat === 'legacy_score' ? 'all' : cat === 'challenge' && scope === 'all' ? 'kost_sepi' : scope;

  // Tutup dengan tombol Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const refreshLeaderboard = async () => {
    setLoading(true);
    setErr('');
    const r = await s.online.fetchLeaderboard(cat, effectiveScope);
    setLoading(false);
    if (!r.ok) setErr(t(r.error ?? 'err.network'));
    else setEntries(r.data ?? []);
  };

  const refreshCloud = async () => {
    if (!user || user.isGuest) { setCloudSaves([]); return; }
    setLoading(true);
    const r = await s.online.listCloudSaves();
    setLoading(false);
    if (r.ok) setCloudSaves(r.data ?? []);
  };

  useEffect(() => {
    if (tab === 'peringkat') void refreshLeaderboard();
    else if (tab === 'cloud') void refreshCloud();
  }, [tab, cat, effectiveScope, user?.id]);

  useEffect(() => {
    // Deteksi jika pengguna membuka tautan reset kata sandi dari email
    const adapter = s.online as unknown as { hasRecoverySession?: () => boolean };
    if (adapter.hasRecoverySession?.()) {
      setAuthMode('reset');
      setMsg(t('auth.reset_title'));
    }
  }, []);

  const handleSubmitScore = async () => {
    if (!g) return;
    setMsg('');
    setErr('');
    let submitCat: LeaderboardCategory = cat;
    if (submitCat === 'weekly' && !g.meta.seed.startsWith('PEKAN-')) submitCat = 'net_worth';
    if (submitCat === 'challenge' && g.challenge?.status !== 'won') submitCat = 'net_worth';

    const req = buildSubmissionFromState(g, submitCat, s.getReplayLog(), weekly.weekKey);
    setLoading(true);
    const r = await s.online.submitScore(req);
    setLoading(false);
    if (!r.ok) {
      setErr(t(r.error ?? 'err.cheat_sanity'));
      return;
    }
    setMsg(r.data?.verified ? t('lb.submitted_verified') : t('lb.submitted'));
    setCat(submitCat);
    setScope(submitCat === 'legacy_score' ? 'all' : req.scopeKey);
    await refreshLeaderboard();
  };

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

  const handleGuest = async () => {
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.signInGuest(guestName);
    setLoading(false);
    if (r.ok) {
      s.notifyOnline();
      // Langsung tutup modal agar pemain bisa lanjut bermain sebagai tamu
      onClose?.();
    }
  };

  const handleLogout = async () => {
    await s.online.signOut();
    setMsg(t('auth.logged_out'));
    setBrowseWithoutLogin(false);
    s.notifyOnline();
  };

  const handleUpload = async (slot: string) => {
    if (!g) return;
    setErr('');
    setMsg('');
    setLoading(true);
    const r = await s.online.uploadCloudSave(slot, g);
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
    s.loadState(r.data);
    onClose?.();
  };

  const handleDelete = async (slot: string) => {
    setErr('');
    const r = await s.online.deleteCloudSave(slot);
    if (r.ok) await refreshCloud();
  };

  const formatScore = (c: LeaderboardCategory, v: number): string => {
    if (c === 'net_worth' || c === 'weekly') return formatRupiah(v);
    if (c === 'challenge') return t('lb.days', { n: v });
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

  // 1. Tampilan Standalone Welcome Dialog (100% Sesuai Gambar Referensi Papi Kos) jika pengguna belum login
  if (!user && !browseWithoutLogin) {
    return (
      <div class="online-modal-backdrop" onClick={onClose}>
        <div class="online-welcome-card" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            class="online-modal-close"
            onClick={onClose}
            aria-label={t('ui.close')}
          >
            ✕
          </button>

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
          ) : authMode === 'hero' ? (
            /* Dialog Referensi Asli Papi Kos */
            <>
              <div class="auth-hero-icon" aria-hidden="true">🏠</div>
              <h2 class="auth-hero-title">{t('auth.hero_title')}</h2>
              <p class="auth-hero-subtitle">{t('auth.hero_subtitle')}</p>

              <div class="auth-hero-actions">
                <button
                  type="button"
                  class="auth-btn-google"
                  disabled={loading}
                  onClick={() => void handleGoogleLogin()}
                >
                  <GoogleIcon />
                  <span>{t('auth.btn_google')}</span>
                </button>

                <button
                  type="button"
                  class="auth-btn-code"
                  disabled={loading}
                  onClick={() => { setAuthMode('login'); setErr(''); setMsg(''); }}
                >
                  <span style="font-size:1.15rem;line-height:1">🔢</span>
                  <span>{t('auth.btn_code')}</span>
                </button>

                <button
                  type="button"
                  class="auth-btn-guest"
                  disabled={loading}
                  onClick={() => void handleGuest()}
                >
                  <span>👤</span>
                  <span>{t('auth.btn_guest')}</span>
                </button>

                <button
                  type="button"
                  class="auth-btn-browse"
                  onClick={() => { setBrowseWithoutLogin(true); setTab('peringkat'); }}
                >
                  🏆 {t('auth.browse_lb')} →
                </button>
              </div>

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
            </>
          ) : (
            /* Formulir Masuk / Daftar via Email */
            <div style="text-align:left;animation:fadeIn 0.15s ease;">
              <div class="row between" style="margin-bottom:1rem;">
                <button
                  type="button"
                  class="btn-link"
                  style="font-size:0.9rem;font-weight:600;color:#64748b;"
                  onClick={() => { setAuthMode('hero'); setErr(''); setMsg(''); }}
                >
                  ← {t('auth.back')}
                </button>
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

              <button
                type="button"
                class="auth-btn-google"
                disabled={loading}
                onClick={() => void handleGoogleLogin()}
                style="margin-bottom:1rem;"
              >
                <GoogleIcon />
                <span>{t('auth.btn_google')}</span>
              </button>

              <div class="auth-divider-line-label">
                <span>{t('auth.or_divider')}</span>
              </div>

              <form class="stack" onSubmit={handleAuth} style="margin-top:0.8rem;">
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
                  disabled={loading || usernameIsProfane}
                >
                  {authMode === 'register' ? t('auth.register_btn') : t('auth.login_btn')}
                </button>
              </form>
            </div>
          )}
        </div>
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
            {user ? (
              <span class={`online-user-pill ${user.isGuest ? 'guest' : ''}`}>
                {user.isGuest ? `👤 ${user.username}` : `👑 ${user.username}`}
              </span>
            ) : (
              <span class="online-user-pill guest">👀 Tamu</span>
            )}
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
          {tab === 'peringkat' && (
            <section class="stack" style="gap:10px;">
              {!user && (
                <div class="online-banner-guest">
                  <small style="color:#1e293b;font-weight:600;">{t('auth.guest_browsing')}</small>
                  <button
                    type="button"
                    class="primary btn-sm"
                    onClick={() => setBrowseWithoutLogin(false)}
                  >
                    🔑 {t('auth.login')}
                  </button>
                </div>
              )}

              {/* Pemilih Kategori */}
              <div class="online-cat-seg">
                {(['net_worth', 'legacy_score', 'challenge', 'weekly'] as LeaderboardCategory[]).map((c) => (
                  <button
                    type="button"
                    class={cat === c ? 'active' : ''}
                    onClick={() => {
                      setCat(c);
                      setScope(c === 'challenge' ? 'kost_sepi' : 'all');
                    }}
                  >
                    {t(`lb.cat.${c}`)}
                  </button>
                ))}
              </div>

              {cat === 'net_worth' && (
                <label class="stack-label" style="font-size:0.85rem;color:#475569;font-weight:600;">
                  {t('lb.filter_city')}
                  <select
                    value={scope}
                    onChange={(e) => setScope((e.target as HTMLSelectElement).value)}
                    style="margin-top:3px;"
                  >
                    <option value="all">{t('lb.all_cities')}</option>
                    {CITIES.map((c) => (
                      <option value={c.id}>{t(`city.${c.id}`)}</option>
                    ))}
                  </select>
                </label>
              )}

              {cat === 'challenge' && (
                <label class="stack-label" style="font-size:0.85rem;color:#475569;font-weight:600;">
                  {t('lb.filter_challenge')}
                  <select
                    value={scope === 'all' ? 'kost_sepi' : scope}
                    onChange={(e) => setScope((e.target as HTMLSelectElement).value)}
                    style="margin-top:3px;"
                  >
                    {CHALLENGES.map((c) => (
                      <option value={c.id}>{t(`challenge.${c.id}`)}</option>
                    ))}
                  </select>
                </label>
              )}

              {cat === 'weekly' && (
                <div class="online-callout-box">
                  <small style="color:#0369a1;line-height:1.4;display:block;">
                    📅 {t('weekly.info', {
                      week: weekly.weekKey,
                      seed: weekly.seed,
                      city: t(`city.${weekly.cityId}`),
                    })}
                  </small>
                </div>
              )}

              {/* Tombol Kirim Skor */}
              {g && (
                <button
                  type="button"
                  class="primary"
                  style="min-height:44px;font-weight:700;margin-top:2px;"
                  disabled={!user || loading || (user.isGuest && s.online.mode === 'supabase')}
                  onClick={() => void handleSubmitScore()}
                >
                  🚀 {user ? t('lb.submit_btn') : t('lb.login_to_submit')}
                </button>
              )}

              {loading && <div style="text-align:center;color:#64748b;padding:1rem;"><small>{t('online.loading')}</small></div>}
              {!loading && entries.length === 0 && <p style="text-align:center;color:#64748b;padding:1.5rem 0;">{t('lb.empty')}</p>}

              {/* Daftar Peserta Peringkat */}
              <div class="row between" style="margin-top:4px;">
                <small style="color:#64748b;font-size:0.78rem;">
                  👆 Ketuk baris juragan untuk mengintip profil kosan juara
                </small>
                <small style="color:#0f766e;font-size:0.78rem;font-weight:600;">
                  Total: {entries.length} Juragan
                </small>
              </div>

              <ul class="plain" style="gap:8px;margin-top:2px;">
                {entries.map((e, i) => {
                  const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
                  const mine = user && e.userId === user.id;
                  const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : '';
                  return (
                    <li
                      class={`online-lb-row ${rankClass} ${mine ? 'mine' : ''}`}
                      style="cursor:pointer;"
                      onClick={() => setSelectedEntry({ ...e, rank: i + 1 })}
                    >
                      <div class="row between" style="align-items:flex-start;">
                        <div class="row" style="gap:8px;">
                          <span class="online-lb-rank">{medal}</span>
                          <div>
                            <b style="color:#0f172a;font-size:0.95rem;">
                              {e.username} {e.verified && <span title={t('lb.verified_hint')} style="color:#0284c7;font-weight:bold;">✓</span>}
                              {mine && <span class="tag-mine">Saya</span>}
                            </b>
                            <div style="font-size:0.78rem;color:#64748b;margin-top:1px;">
                              {e.kostName} · {t(`city.${e.cityId}`)} · Lv {e.level} · {e.elapsedDays}h
                            </div>
                          </div>
                        </div>
                        <b style="color:#0f766e;font-size:1rem;text-align:right;white-space:nowrap;margin-left:8px;">
                          {formatScore(e.category, e.score)}
                        </b>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* TAB 2: CLOUD SAVE */}
          {tab === 'cloud' && (
            <section class="stack" style="gap:12px;">
              {!user || user.isGuest ? (
                <div class="online-card-empty stack" style="text-align:center;padding:2rem 1.2rem;">
                  <div style="font-size:2.8rem;line-height:1;margin-bottom:0.4rem;">☁️</div>
                  <b style="font-size:1.1rem;color:#0f172a;">Cloud Save Membutuhkan Akun</b>
                  <p style="font-size:0.88rem;color:#64748b;margin:0 0 1rem;line-height:1.5;">
                    {t('cloud.need_account')}
                  </p>
                  <button
                    type="button"
                    class="primary"
                    style="align-self:center;min-height:44px;padding:0 1.5rem;font-weight:700;"
                    onClick={() => setBrowseWithoutLogin(false)}
                  >
                    🔑 {t('auth.login')} / {t('auth.register')}
                  </button>
                </div>
              ) : (
                <>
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
                </>
              )}
            </section>
          )}

          {/* TAB 3: AKUN JURAGAN */}
          {tab === 'akun' && (
            <section class="stack" style="gap:12px;">
              {user ? (
                <div class="online-card stack" style="text-align:center;padding:1.8rem 1.2rem;">
                  <div style="font-size:3.5rem;line-height:1;margin-bottom:0.4rem;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.1));">
                    {user.isGuest ? '👤' : '👑'}
                  </div>
                  <b style="font-size:1.35rem;color:#0f172a;margin:0;">
                    {user.username}
                  </b>
                  <div style="font-size:0.88rem;color:#64748b;">
                    {user.email || t('auth.guest_tag')} · {t(`city.${user.cityId}`)}
                  </div>

                  {user.isGuest && (
                    <div class="online-warning-card">
                      <b style="color:#92400e;font-size:0.95rem;display:block;margin-bottom:4px;">
                        ⚠️ {t('auth.guest_warning_title')}
                      </b>
                      <p style="font-size:0.84rem;color:#78350f;margin:0 0 10px;line-height:1.45;">
                        {t('auth.guest_warning_desc')}
                      </p>
                      <button
                        type="button"
                        class="auth-btn-google"
                        style="min-height:44px;font-size:0.92rem;"
                        disabled={loading}
                        onClick={() => void handleGoogleLogin()}
                      >
                        <GoogleIcon />
                        <span>{t('auth.link_google')}</span>
                      </button>
                    </div>
                  )}

                  <div style="margin-top:1.2rem;border-top:1px solid #e2e8f0;padding-top:1.2rem;">
                    <button
                      type="button"
                      class="danger"
                      style="width:100%;min-height:44px;font-weight:700;"
                      onClick={() => void handleLogout()}
                    >
                      🚪 {t('auth.logout')}
                    </button>
                  </div>
                </div>
              ) : (
                <div class="online-card stack" style="text-align:center;padding:2rem 1.2rem;">
                  <p style="color:#64748b;margin:0 0 1rem;">{t('auth.not_logged_in')}</p>
                  <button
                    type="button"
                    class="primary"
                    style="align-self:center;min-height:44px;padding:0 1.5rem;font-weight:700;"
                    onClick={() => setBrowseWithoutLogin(false)}
                  >
                    🔑 {t('auth.login')} / {t('auth.register')}
                  </button>
                </div>
              )}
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
              <div class="juragan-profile-card" onClick={(e) => e.stopPropagation()}>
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
                  <b style="font-size:1.35rem;color:#0f172a;letter-spacing:-0.01em;">
                    {selectedEntry.username}
                  </b>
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
                  <button
                    type="button"
                    class="primary"
                    style="width:100%;min-height:46px;font-weight:700;"
                    onClick={() => {
                      setSelectedEntry(null);
                      setTab('akun');
                    }}
                  >
                    👑 Kelola Akun Saya
                  </button>
                ) : (
                  <button
                    type="button"
                    class="auth-btn-code"
                    style="width:100%;min-height:46px;"
                    onClick={() => setSelectedEntry(null)}
                  >
                    Tutup Profil
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
