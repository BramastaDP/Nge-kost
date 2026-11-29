import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatDateShort, formatRupiah } from '../../i18n/format';
import { CHALLENGES } from '../../data/challenges';
import { CITIES } from '../../data/cities';
import { parseIso } from '../../engine/calendar';
import type { CityId } from '../../engine/types';
import {
  buildSubmissionFromState,
  weeklyChallengeInfo,
  type CloudSaveMeta,
  type LeaderboardCategory,
  type LeaderboardEntry,
} from '../../online';
import { Tabs } from '../Tabs';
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

  const [tab, setTab] = useState<string>(initialTab);
  const [cat, setCat] = useState<LeaderboardCategory>('net_worth');
  const [scope, setScope] = useState<string>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [cloudSaves, setCloudSaves] = useState<CloudSaveMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Form auth
  const [authMode, setAuthMode] = useState<'hero' | 'login' | 'register' | 'forgot' | 'reset'>('hero');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [cityId, setCityId] = useState<CityId>('bandung');
  const [guestName] = useState('Tamu Juragan');
  const [browseWithoutLogin, setBrowseWithoutLogin] = useState(false);

  const effectiveScope =
    cat === 'weekly' ? weekly.weekKey : cat === 'legacy_score' ? 'all' : cat === 'challenge' && scope === 'all' ? 'kost_sepi' : scope;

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
    // Deteksi jika pengguna baru saja membuka tautan reset kata sandi dari email
    const adapter = s.online as unknown as { hasRecoverySession?: () => boolean };
    if (adapter.hasRecoverySession?.()) {
      setTab('akun');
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
    setLoading(true);
    const r = authMode === 'register'
      ? await s.online.signUp(email, password, username, cityId)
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
    const r = await s.online.signInGuest(guestName);
    if (r.ok) {
      setMsg(t('auth.welcome', { name: r.data?.username ?? '' }));
      s.notifyOnline();
    }
  };

  const handleLogout = async () => {
    await s.online.signOut();
    setMsg(t('auth.logged_out'));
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

  // 1. Tampilan Masuk / Welcome Dialog Bersih (Sesuai Referensi Papi Kos) jika pengguna belum login
  if (!user && !browseWithoutLogin) {
    return (
      <div style="max-width:440px;margin:0 auto;width:100%;">
        {msg && <p class="pos" style="text-align:center;margin-bottom:0.5rem;"><small>{msg}</small></p>}
        {err && <p class="neg" style="text-align:center;margin-bottom:0.5rem;"><small>{err}</small></p>}

        {authMode === 'forgot' ? (
          <div class="auth-hero-card" style="text-align:left;align-items:stretch;">
            <b style="font-size:1.15rem;color:#0f172a;margin-bottom:0.2rem;">{t('auth.forgot_title')}</b>
            <p style="font-size:0.85rem;color:#64748b;margin:0 0 1rem;">{t('auth.forgot_desc')}</p>
            <form class="stack" onSubmit={handleForgotPassword}>
              <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                {t('auth.email')}
                <input type="email" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
              </label>
              <button type="submit" class="primary" style="min-height:46px;margin-top:0.4rem;" disabled={loading}>{t('auth.forgot_btn')}</button>
              <button
                type="button"
                class="btn-link"
                style="margin-top:0.5rem;text-align:center;"
                onClick={() => { setAuthMode('hero'); setErr(''); setMsg(''); }}
              >
                ← {t('auth.back')}
              </button>
            </form>
          </div>
        ) : authMode === 'reset' ? (
          <div class="auth-hero-card" style="text-align:left;align-items:stretch;">
            <b style="font-size:1.15rem;color:#0f172a;margin-bottom:0.2rem;">{t('auth.reset_title')}</b>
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
              <button type="submit" class="primary" style="min-height:46px;margin-top:0.4rem;" disabled={loading}>{t('auth.reset_btn')}</button>
              <button
                type="button"
                class="btn-link"
                style="margin-top:0.5rem;text-align:center;"
                onClick={() => { setAuthMode('hero'); setErr(''); setMsg(''); }}
              >
                ← {t('auth.back')}
              </button>
            </form>
          </div>
        ) : authMode === 'hero' ? (
          /* Dialog Referensi Asli (Papi Kos) */
          <div class="auth-hero-card">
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
                class="btn-link"
                style="margin-top:0.3rem;color:#64748b;font-size:0.82rem;"
                onClick={() => { setBrowseWithoutLogin(true); setTab('peringkat'); }}
              >
                👀 {t('auth.browse_lb')} →
              </button>
            </div>

            <div class="auth-hero-footer">
              <p>
                <b>Nge Kost Simulator</b> {t('auth.about_desc')}
              </p>
              <div class="links">
                <span class="link" onClick={() => { setBrowseWithoutLogin(true); setTab('peringkat'); }}>
                  {t('auth.about_link')}
                </span>
                <span>·</span>
                <span class="link" onClick={() => { setBrowseWithoutLogin(true); setTab('peringkat'); }}>
                  {t('auth.privacy_link')}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Formulir Masuk / Daftar via Email */
          <div class="auth-hero-card" style="text-align:left;align-items:stretch;">
            <div class="row between" style="margin-bottom:0.8rem;">
              <button
                type="button"
                class="btn-link"
                style="font-size:0.88rem;"
                onClick={() => { setAuthMode('hero'); setErr(''); setMsg(''); }}
              >
                ← {t('auth.back')}
              </button>
              <div class="seg">
                <button type="button" class={authMode === 'login' ? 'on' : ''} onClick={() => setAuthMode('login')}>{t('auth.login')}</button>
                <button type="button" class={authMode === 'register' ? 'on' : ''} onClick={() => setAuthMode('register')}>{t('auth.register')}</button>
              </div>
            </div>

            <button type="button" class="auth-btn-google" disabled={loading} onClick={() => void handleGoogleLogin()}>
              <GoogleIcon />
              <span>{t('auth.btn_google')}</span>
            </button>

            <div class="auth-divider" style="margin:0.8rem 0;">{t('auth.or_divider')}</div>

            <form class="stack" onSubmit={handleAuth}>
              {authMode === 'register' && (
                <label style="color:#334155;font-weight:600;font-size:0.88rem;">{t('auth.username')}<input required value={username} onInput={(e) => setUsername((e.target as HTMLInputElement).value)} /></label>
              )}
              <label style="color:#334155;font-weight:600;font-size:0.88rem;">{t('auth.email')}<input type="email" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} /></label>
              <label style="color:#334155;font-weight:600;font-size:0.88rem;">{t('auth.password')}<input type="password" required minLength={6} value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} /></label>
              {authMode === 'login' && (
                <div class="row right">
                  <button
                    type="button"
                    class="btn-link"
                    style="font-size:0.82rem;"
                    onClick={() => { setAuthMode('forgot'); setErr(''); setMsg(''); }}
                  >
                    {t('auth.forgot_pwd')}
                  </button>
                </div>
              )}
              {authMode === 'register' && (
                <label style="color:#334155;font-weight:600;font-size:0.88rem;">
                  {t('start.city')}
                  <select value={cityId} onChange={(e) => setCityId((e.target as HTMLSelectElement).value as CityId)}>
                    {CITIES.map((c) => <option value={c.id}>{t(`city.${c.id}`)}</option>)}
                  </select>
                </label>
              )}
              <button type="submit" class="primary" style="margin-top:0.4rem;min-height:46px;" disabled={loading}>
                {authMode === 'register' ? t('auth.register_btn') : t('auth.login_btn')}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 2. Tampilan Penuh dengan Tab jika Pengguna Sudah Masuk (atau Memilih Melihat Peringkat)
  return (
    <Tabs
      active={tab}
      onChange={setTab}
      tabs={[
        { id: 'peringkat', label: t('online.tab_lb') },
        { id: 'cloud', label: t('online.tab_cloud') },
        { id: 'akun', label: t('online.tab_auth') },
      ]}
    >
      <div class="row between" style="margin-bottom:0.4rem;">
        <small class="hint">{s.online.mode === 'supabase' ? t('online.mode_cloud') : t('online.mode_local')}</small>
        {user ? (
          <span class="tag alt">{user.username}{user.isGuest ? ` · ${t('auth.guest_tag')}` : ''}</span>
        ) : (
          <button class="btn-link" onClick={() => setBrowseWithoutLogin(false)}>
            🔑 {t('auth.login')}
          </button>
        )}
      </div>
      {msg && <p class="pos"><small>{msg}</small></p>}
      {err && <p class="neg"><small>{err}</small></p>}

      {tab === 'peringkat' && (
        <section class="stack">
          {!user && (
            <div class="card row between" style="background:var(--card);border:1px solid var(--line);">
              <small>{t('auth.guest_browsing')}</small>
              <button class="primary" style="min-height:30px;padding:2px 10px;font-size:0.8rem;" onClick={() => setBrowseWithoutLogin(false)}>
                {t('auth.login')}
              </button>
            </div>
          )}

          <div class="seg" role="tablist">
            {(['net_worth', 'legacy_score', 'challenge', 'weekly'] as LeaderboardCategory[]).map((c) => (
              <button
                type="button"
                class={cat === c ? 'on' : ''}
                onClick={() => { setCat(c); setScope(c === 'challenge' ? 'kost_sepi' : 'all'); }}
              >
                {t(`lb.cat.${c}`)}
              </button>
            ))}
          </div>

          {cat === 'net_worth' && (
            <label class="stack-label">
              {t('lb.filter_city')}
              <select value={scope} onChange={(e) => setScope((e.target as HTMLSelectElement).value)}>
                <option value="all">{t('lb.all_cities')}</option>
                {CITIES.map((c) => <option value={c.id}>{t(`city.${c.id}`)}</option>)}
              </select>
            </label>
          )}
          {cat === 'challenge' && (
            <label class="stack-label">
              {t('lb.filter_challenge')}
              <select value={scope === 'all' ? 'kost_sepi' : scope} onChange={(e) => setScope((e.target as HTMLSelectElement).value)}>
                {CHALLENGES.map((c) => <option value={c.id}>{t(`challenge.${c.id}`)}</option>)}
              </select>
            </label>
          )}
          {cat === 'weekly' && (
            <small class="hint">{t('weekly.info', { week: weekly.weekKey, seed: weekly.seed, city: t(`city.${weekly.cityId}`) })}</small>
          )}

          {g && (
            <button
              class="primary"
              disabled={!user || loading || (user.isGuest && s.online.mode === 'supabase')}
              onClick={() => void handleSubmitScore()}
            >
              {user ? t('lb.submit_btn') : t('lb.login_to_submit')}
            </button>
          )}

          {loading && <small class="hint">{t('online.loading')}</small>}
          {!loading && entries.length === 0 && <p class="hint">{t('lb.empty')}</p>}
          <ul class="plain">
            {entries.map((e, i) => {
              const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
              const mine = user && e.userId === user.id;
              return (
                <li class={`card ${mine ? 'active' : ''}`}>
                  <div class="row between">
                    <b>{medal} {e.username} {e.verified && <span title={t('lb.verified_hint')}>✓</span>}</b>
                    <b>{formatScore(e.category, e.score)}</b>
                  </div>
                  <div class="row between">
                    <small class="hint">{e.kostName} · {t(`city.${e.cityId}`)}</small>
                    <small class="hint">Lv {e.level} · {e.elapsedDays}h</small>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === 'cloud' && (
        <section class="stack">
          {!user || user.isGuest ? (
            <div class="card stack" style="text-align:center;padding:1.4rem;">
              <div style="font-size:2.2rem;line-height:1;margin-bottom:0.4rem;">☁️</div>
              <p style="margin:0 0 0.8rem;">{t('cloud.need_account')}</p>
              <button class="primary" style="align-self:center;" onClick={() => setBrowseWithoutLogin(false)}>
                {t('auth.login')} / {t('auth.register')}
              </button>
            </div>
          ) : (
            <>
              {g && (
                <div class="card stack">
                  <b>{t('cloud.upload_title')}</b>
                  <div class="row wrap">
                    {['auto', '1', '2', '3'].map((slot) => (
                      <button disabled={loading} onClick={() => void handleUpload(slot)}>
                        {t('cloud.save_slot', { slot: t(`slot.${slot}`, { n: slot }) })}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {cloudSaves.length === 0 ? (
                <p class="hint">{t('cloud.empty')}</p>
              ) : (
                <ul class="plain">
                  {cloudSaves.map((cs) => (
                    <li class="card row between">
                      <div>
                        <b>{t(`slot.${cs.slot}`, { n: cs.slot })} · {cs.kostName}</b>
                        <br />
                        <small class="hint">
                          {t(`city.${cs.cityId}`)} · {formatDateShort(parseIso(cs.gameDate))} · {formatRupiah(cs.netWorth)}
                        </small>
                      </div>
                      <span class="row">
                        <button class="primary" disabled={loading} onClick={() => void handleDownload(cs.slot)}>{t('save.load')}</button>
                        <button class="danger" disabled={loading} onClick={() => void handleDelete(cs.slot)}>{t('save.delete')}</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {tab === 'akun' && (
        <section class="stack">
          {user ? (
            <div class="card stack" style="text-align:center;padding:1.5rem 1rem;">
              <div style="font-size:3rem;line-height:1;margin-bottom:0.2rem;">
                {user.isGuest ? '👤' : '👑'}
              </div>
              <h2 style="margin:0 0 0.2rem;font-size:1.35rem;font-weight:800;">{user.username}</h2>
              <span class="hint">{user.email ?? t('auth.guest_mode_note')}</span>
              <span class="tag alt" style="align-self:center;margin:0.5rem 0;">
                {t('start.city')}: {t(`city.${user.cityId}`)}
              </span>

              {user.isGuest && (
                <div class="card stack" style="background:#f0fdfa;border:1px solid #99f6e4;color:#0f766e;text-align:left;margin:0.8rem 0;padding:1rem;">
                  <b style="color:#0f766e;font-size:0.95rem;">🔒 {t('auth.guest_warning_title')}</b>
                  <p style="margin:0.2rem 0 0.6rem;font-size:0.82rem;color:#134e4a;">
                    {t('auth.guest_warning_desc')}
                  </p>
                  <button type="button" class="auth-btn-google" style="min-height:44px;font-size:0.9rem;" onClick={() => void handleGoogleLogin()}>
                    <GoogleIcon />
                    <span>{t('auth.link_google')}</span>
                  </button>
                </div>
              )}

              <button class="danger" style="margin-top:0.8rem;align-self:center;min-width:140px;" onClick={() => void handleLogout()}>
                {t('auth.logout')}
              </button>
            </div>
          ) : (
            <div class="card stack" style="text-align:center;padding:1.5rem 1rem;">
              <p>{t('cloud.need_account')}</p>
              <button class="primary" style="align-self:center;" onClick={() => setBrowseWithoutLogin(false)}>
                {t('auth.login')}
              </button>
            </div>
          )}
        </section>
      )}
    </Tabs>
  );
}
