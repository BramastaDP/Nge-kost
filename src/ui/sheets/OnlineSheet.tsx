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
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [cityId, setCityId] = useState<CityId>('bandung');
  const [guestName, setGuestName] = useState('Tamu Juragan');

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
      <div class="row between">
        <small class="hint">{s.online.mode === 'supabase' ? t('online.mode_cloud') : t('online.mode_local')}</small>
        {user && <span class="tag alt">{user.username}{user.isGuest ? ` · ${t('auth.guest_tag')}` : ''}</span>}
      </div>
      {msg && <p class="pos"><small>{msg}</small></p>}
      {err && <p class="neg"><small>{err}</small></p>}

      {tab === 'peringkat' && (
        <section class="stack">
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
            <div class="card">
              <p>{t('cloud.need_account')}</p>
              <button class="primary" onClick={() => setTab('akun')}>{t('online.go_auth')}</button>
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
            <div class="card stack">
              <h3>{user.username}</h3>
              <small class="hint">{user.email ?? t('auth.guest_mode_note')}</small>
              <small class="hint">{t('start.city')}: {t(`city.${user.cityId}`)}</small>
              <button class="danger" onClick={() => void handleLogout()}>{t('auth.logout')}</button>
            </div>
          ) : authMode === 'forgot' ? (
            <form class="card stack" onSubmit={handleForgotPassword}>
              <b>{t('auth.forgot_title')}</b>
              <small class="hint">{t('auth.forgot_desc')}</small>
              <label>
                {t('auth.email')}
                <input type="email" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
              </label>
              <button type="submit" class="primary" disabled={loading}>{t('auth.forgot_btn')}</button>
              <button
                type="button"
                class="btn-link"
                onClick={() => { setAuthMode('login'); setErr(''); setMsg(''); }}
              >
                ← {t('auth.back_to_login')}
              </button>
            </form>
          ) : authMode === 'reset' ? (
            <form class="card stack" onSubmit={handleResetPassword}>
              <b>{t('auth.reset_title')}</b>
              <label>
                {t('auth.new_password')}
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onInput={(e) => setNewPassword((e.target as HTMLInputElement).value)}
                />
              </label>
              <button type="submit" class="primary" disabled={loading}>{t('auth.reset_btn')}</button>
              <button
                type="button"
                class="btn-link"
                onClick={() => { setAuthMode('login'); setErr(''); setMsg(''); }}
              >
                ← {t('auth.back_to_login')}
              </button>
            </form>
          ) : (
            <>
              <div class="seg">
                <button type="button" class={authMode === 'login' ? 'on' : ''} onClick={() => setAuthMode('login')}>{t('auth.login')}</button>
                <button type="button" class={authMode === 'register' ? 'on' : ''} onClick={() => setAuthMode('register')}>{t('auth.register')}</button>
              </div>
              <div class="card stack">
                <button type="button" class="btn-oauth" disabled={loading} onClick={() => void handleGoogleLogin()}>
                  🌐 {t('auth.google_btn')}
                </button>
                <div class="auth-divider">{t('auth.or_divider')}</div>
                <form class="stack" onSubmit={handleAuth}>
                  {authMode === 'register' && (
                    <label>{t('auth.username')}<input required value={username} onInput={(e) => setUsername((e.target as HTMLInputElement).value)} /></label>
                  )}
                  <label>{t('auth.email')}<input type="email" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} /></label>
                  <label>{t('auth.password')}<input type="password" required minLength={6} value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} /></label>
                  {authMode === 'login' && (
                    <div class="row right">
                      <button
                        type="button"
                        class="btn-link"
                        onClick={() => { setAuthMode('forgot'); setErr(''); setMsg(''); }}
                      >
                        {t('auth.forgot_pwd')}
                      </button>
                    </div>
                  )}
                  {authMode === 'register' && (
                    <label>
                      {t('start.city')}
                      <select value={cityId} onChange={(e) => setCityId((e.target as HTMLSelectElement).value as CityId)}>
                        {CITIES.map((c) => <option value={c.id}>{t(`city.${c.id}`)}</option>)}
                      </select>
                    </label>
                  )}
                  <button type="submit" class="primary" disabled={loading}>
                    {authMode === 'register' ? t('auth.register_btn') : t('auth.login_btn')}
                  </button>
                </form>
              </div>
              <div class="card stack">
                <b>{t('auth.guest_title')}</b>
                <small class="hint">{t('auth.guest_desc')}</small>
                <span class="row">
                  <input value={guestName} onInput={(e) => setGuestName((e.target as HTMLInputElement).value)} />
                  <button type="button" onClick={() => void handleGuest()}>{t('auth.guest_btn')}</button>
                </span>
              </div>
            </>
          )}
        </section>
      )}
    </Tabs>
  );
}
