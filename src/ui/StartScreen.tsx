import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { formatDateShort, formatRupiah } from '../i18n/format';
import { parseIso } from '../engine/calendar';
import { CHALLENGES } from '../data/challenges';
import { CITIES, CITY_BY_ID } from '../data/cities';
import type { ChallengeId, CityId, Difficulty, GameMode, PlayerGender, RoomType } from '../engine/types';
import { weeklyChallengeInfo } from '../online';
import { useInstallPrompt } from './pwa';
import { OnlineSheet } from './sheets/OnlineSheet';
import { store, useStore } from './store';

function randomSeed(): string {
  return `KOST-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function StartBackdrop() {
  return (
    <>
      <div class="start-clouds" aria-hidden="true">
        <svg class="cloud" style="top:6%;animation-duration:150s;animation-delay:-20s" viewBox="0 0 120 50" width="130" height="54">
          <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" />
          <ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" />
          <ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
        </svg>
        <svg class="cloud" style="top:14%;animation-duration:190s;animation-delay:-95s" viewBox="0 0 120 50" width="96" height="40">
          <ellipse cx={34} cy={32} rx={28} ry={14} fill="#fff" />
          <ellipse cx={62} cy={24} rx={26} ry={18} fill="#fff" />
          <ellipse cx={88} cy={33} rx={24} ry={13} fill="#fff" />
        </svg>
      </div>
      <svg class="start-backdrop" viewBox="0 0 1440 280" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* siluet gedung kota jauh */}
        <g fill="#4a5d6e" opacity={0.14}>
          <rect x={40} y={85} width={90} height={155} />
          <rect x={150} y={55} width={110} height={185} />
          <rect x={280} y={105} width={75} height={135} />
          <rect x={1070} y={90} width={85} height={150} />
          <rect x={1180} y={48} width={120} height={192} />
          <rect x={1325} y={95} width={80} height={145} />
        </g>

        {/* rumput hijau seragam dengan Peta */}
        <rect y={210} width={1440} height={24} fill="#9bd37a" />
        <rect y={222} width={1440} height={12} fill="#93cb72" />

        {/* rumah warga kiri (atap limas) */}
        <g transform="translate(88,234)">
          <rect x={0} y={-68} width={108} height={68} fill="#f1e3c8" stroke="#cbb99b" stroke-width={1.2} />
          <polygon points="-8,-68 54,-98 116,-68" fill="#8e6bbf" stroke="#6c4d99" stroke-width={1.2} />
          <rect x={16} y={-50} width={20} height={20} rx={2} fill="#ffe08a" stroke="#fff" stroke-width={1.5} />
          <rect x={72} y={-50} width={20} height={20} rx={2} fill="#7fa8c4" stroke="#fff" stroke-width={1.5} />
          <rect x={46} y={-32} width={16} height={32} fill="#6b4a33" />
        </g>

        {/* bangunan kost ilustratif kanan (seragam dengan KostBuilding) */}
        <g transform="translate(1060,234)">
          {/* atap dak + listplang seng + tandon + unit AC */}
          <rect x={-8} y={-146} width={226} height={9} rx={2} fill="#f3f1ea" stroke="#cfc9b8" stroke-width={1.2} />
          <rect x={-10} y={-139} width={230} height={11} rx={1.5} fill="#5b7c99" stroke="#415d78" stroke-width={1.2} />
          <rect x={22} y={-156} width={18} height={10} rx={1} fill="#d7dde2" />
          <rect x={176} y={-166} width={14} height={16} fill="#7da0b8" />
          <ellipse cx={183} cy={-166} rx={7} ry={3} fill="#a9c4d6" />

          {/* dinding fasad mint */}
          <rect x={0} y={-128} width={210} height={128} fill="#b9e6da" stroke="#1f7a70" stroke-width={2} />
          <rect x={0} y={-68} width={210} height={7} fill="#f4f1e8" stroke="#cfc9b8" stroke-width={1} />
          {/* jendela-jendela */}
          {[0, 1, 2].map((c) => (
            <g key={c}>
              <rect x={18 + c * 66} y={-112} width={38} height={30} rx={2.5} fill={c === 1 ? '#cfe9f5' : '#ffe08a'} stroke="#5a3a24" stroke-width={1.5} />
              <line x1={37 + c * 66} y1={-112} x2={37 + c * 66} y2={-82} stroke="#fff" stroke-width={1.3} />
              <rect x={18 + c * 66} y={-48} width={38} height={30} rx={2.5} fill={c === 2 ? '#ffe08a' : '#cfe9f5'} stroke="#5a3a24" stroke-width={1.5} />
              <line x1={37 + c * 66} y1={-48} x2={37 + c * 66} y2={-18} stroke="#fff" stroke-width={1.3} />
            </g>
          ))}
        </g>

        {/* pohon & lampu jalan */}
        {[35, 250, 995, 1320].map((tx, i) => (
          <g key={tx} transform={`translate(${tx},234) scale(${0.85 + (i % 2) * 0.15})`}>
            <ellipse cx={0} cy={1} rx={14} ry={4} fill="#00000020" />
            <rect x={-2.5} y={-28} width={5} height={28} fill="#7a5233" />
            <ellipse cx={0} cy={-42} rx={16} ry={18} fill="#3f9a5b" />
            <ellipse cx={-5} cy={-47} rx={9} ry={11} fill="#52b36e" />
          </g>
        ))}
        {[335, 925, 1385].map((lx) => (
          <g key={lx} transform={`translate(${lx},234)`}>
            <rect x={-1.2} y={-46} width={2.4} height={46} fill="#4a525c" />
            <rect x={-1.2} y={-47.5} width={11} height={2.2} fill="#4a525c" />
            <circle cx={9} cy={-45.5} r={3} fill="#fff3c4" stroke="#4a525c" stroke-width={0.8} />
          </g>
        ))}

        {/* trotoar & jalan aspal */}
        <rect y={234} width={1440} height={14} fill="#ebe6d8" />
        <rect y={234} width={1440} height={1.5} fill="#d7d1c1" />
        <rect y={248} width={1440} height={32} fill="#4b4f58" />
        <path d="M0 264 H1440" stroke="#fff" stroke-width={2} stroke-dasharray="16 14" opacity={0.7} />
      </svg>
    </>
  );
}

export function StartScreen() {
  const s = useStore();
  const archive = s.legacy.load();
  const [gender, setGender] = useState<PlayerGender>('ibu');
  const [name, setName] = useState('Sri');
  const [kost, setKost] = useState('Kost Melati');
  const [type, setType] = useState<RoomType>('putri');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [mode, setMode] = useState<GameMode>('cerita');
  const [cityId, setCityId] = useState<CityId>('bandung');
  const [challengeId, setChallengeId] = useState<ChallengeId>('kost_sepi');
  const [seed, setSeed] = useState(randomSeed());
  const [useLegacy, setUseLegacy] = useState(archive.unlockedPerks.length > 0);
  const [showOnline, setShowOnline] = useState(false);
  const [err, setErr] = useState('');
  const slots = s.saves.list();
  const pwa = useInstallPrompt();
  const weekly = weeklyChallengeInfo();
  const onlineUser = s.online.currentUser();

  const titlePrefix = gender === 'ibu' ? 'Bu' : 'Pak';
  const displayKost = (kost.trim() || 'Kost Tanpa Nama').toUpperCase();
  const displayOwner = `${titlePrefix} ${name.trim() || '...'}`;

  const start = () => {
    store.newGame({
      seed: seed.trim() || randomSeed(),
      playerName: displayOwner,
      playerGender: gender,
      kostName: kost.trim() || 'Kost Tanpa Nama',
      kostType: type,
      difficulty,
      mode,
      cityId,
      generation: archive.generations + 1,
      legacyPerks: useLegacy ? archive.unlockedPerks : [],
      challengeId: mode === 'tantangan' ? challengeId : undefined,
    });
  };

  const importFile = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      store.loadState(store.saves.importJson(await f.text()));
    } catch (x) {
      setErr((x as Error).message);
    }
  };

  const opt = <T extends string>(cur: T, set: (v: T) => void, values: T[], prefix: string) => (
    <div class="seg" role="radiogroup">
      {values.map((v) => (
        <button type="button" role="radio" aria-checked={cur === v} class={cur === v ? 'on' : ''} onClick={() => set(v)}>
          {t(`${prefix}.${v}`)}
        </button>
      ))}
    </div>
  );

  return (
    <div class="start-screen">
      <StartBackdrop />
      <main class="start">
        <header class="start-hero">
          <div class="start-emblem">
            <h1>{t('app.title').toUpperCase()}</h1>
          </div>
          <p class="tagline">{t('app.tagline')}</p>
        </header>

        <div class="start-grid">
          <section class="card start-card">
            <div class="row between">
              <h2>{t('start.new')}</h2>
              <span class="tag gold">{displayOwner}</span>
            </div>

            <div class="sign-preview" aria-hidden="true">
              <b>{displayKost}</b>
              <small>{t('scene.sign', { type: t(`roomtype.${type}`).toUpperCase() })}</small>
            </div>

            <div class="start-fields">
              <label>{t('start.you_are')}{opt(gender, setGender, ['ibu', 'bapak'], 'player')}</label>
              <label>{t('start.kost_type')}{opt(type, setType, ['putri', 'putra', 'campur'], 'roomtype')}</label>
            </div>

            <div class="start-fields">
              <label>{t('start.name')}<input value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
              <label>{t('start.kost_name')}<input value={kost} onInput={(e) => setKost((e.target as HTMLInputElement).value)} /></label>
            </div>

            <div class="start-fields">
              <label>{t('start.mode')}{opt(mode, setMode, ['cerita', 'bebas', 'tantangan'], 'mode')}</label>
              <label>{t('start.difficulty')}{opt(difficulty, setDifficulty, ['mudah', 'normal', 'sulit'], 'difficulty')}</label>
            </div>

            <div class="start-subcard">
              <div class="row between">
                <b>📍 {t('start.city')}</b>
                <span class="tag alt">{CITY_BY_ID[cityId].district}</span>
              </div>
              {opt(cityId, setCityId, CITIES.map((c) => c.id), 'city')}
              <small class="hint">{t(`citydesc.${cityId}`)}</small>
            </div>

            {mode === 'tantangan' && (
              <div class="start-subcard">
                <b>🏁 {t('challenge.pick')}</b>
                <div class="seg" role="radiogroup">
                  {CHALLENGES.map((c) => (
                    <button type="button" role="radio" aria-checked={challengeId === c.id} class={challengeId === c.id ? 'on' : ''} onClick={() => setChallengeId(c.id)}>
                      {t(`challenge.${c.id}`)}
                    </button>
                  ))}
                </div>
                <small class="hint">{t(`challengedesc.${challengeId}`)}</small>
                <small><b>{t(`challengegoal.${challengeId}`, { days: CHALLENGES.find((x) => x.id === challengeId)!.deadlineDay })}</b></small>
              </div>
            )}

            <label>
              {t('start.seed')}
              <span class="row">
                <input value={seed} onInput={(e) => setSeed((e.target as HTMLInputElement).value)} />
                <button type="button" onClick={() => setSeed(randomSeed())}>{t('start.seed_random')}</button>
              </span>
            </label>

            <button class="primary start-cta" onClick={start}>{t('start.go')}</button>
          </section>

          <div class="start-side">
            <section class="card start-card">
              <h2>{t('start.continue')}</h2>
              {slots.length === 0 && <p class="hint">{t('start.no_saves')}</p>}
              <ul class="plain">
                {slots.map((s) => (
                  <li class="save-item">
                    <div>
                      <b>🏠 {s.kostName}</b>
                      <small class="hint">
                        {formatDateShort(parseIso(s.date))} · {t(`slot.${s.slot}`, { n: s.slot })}
                      </small>
                    </div>
                    <button class="primary" onClick={() => { const st = store.saves.load(s.slot); if (st) store.loadState(st); }}>
                      {t('save.load')}
                    </button>
                  </li>
                ))}
              </ul>
              <label class="file-btn">
                <span>📂 {t('save.import')}</span>
                <input type="file" class="sr-only" accept=".json,application/json" onChange={importFile} />
              </label>
              {pwa.canInstall && (
                <button type="button" class="primary" onClick={() => void pwa.install()}>
                  📲 {t('pwa.install')}
                </button>
              )}
              <small class="hint">{pwa.installed ? `✅ ${t('pwa.installed')}` : t('pwa.offline_ready')}</small>
              {err && <p class="error">{err}</p>}
            </section>

            <section class="card start-card stack">
              <div class="row between">
                <h2>{t('online.title')}</h2>
                <span class="tag alt">{onlineUser ? onlineUser.username : t('auth.not_logged_in')}</span>
              </div>
              <small class="hint">{t('weekly.info', { week: weekly.weekKey, seed: weekly.seed, city: t(`city.${weekly.cityId}`) })}</small>
              <div class="row wrap">
                <button type="button" onClick={() => setShowOnline(true)}>🏆 {t('online.open_btn')}</button>
                <button
                  type="button"
                  class="primary"
                  onClick={() => store.newGame({
                    seed: weekly.seed,
                    playerName: displayOwner,
                    playerGender: gender,
                    kostName: kost.trim() || 'Kost Pekanan',
                    kostType: type,
                    difficulty: 'normal',
                    mode: 'bebas',
                    cityId: weekly.cityId,
                  })}
                >
                  📅 {t('weekly.play_btn')}
                </button>
              </div>
            </section>

            {archive.generations > 0 && (
              <section class="card start-card legacy-card">
                <div class="row between">
                  <h2>{t('legacy.family_title')}</h2>
                  <span class="tag gold">{t('legacy.generation', { n: archive.generations + 1 })}</span>
                </div>
                <small class="hint">{t('legacy.family_best', { score: archive.bestScore })}</small>
                {archive.unlockedPerks.length > 0 && (
                  <label class="row">
                    <input type="checkbox" checked={useLegacy} onChange={(e) => setUseLegacy((e.target as HTMLInputElement).checked)} />
                    <span>{t('legacy.use_perks')}</span>
                  </label>
                )}
                {archive.unlockedPerks.length > 0 && (
                  <div class="tags">
                    {archive.unlockedPerks.map((p) => (
                      <span class="tag alt" title={t(`perkdesc.${p}`)}>{t(`perk.${p}`)}</span>
                    ))}
                  </div>
                )}
                {archive.history.length > 0 && (
                  <details>
                    <summary>{t('legacy.history_title')} ({archive.history.length})</summary>
                    <ul class="plain">
                      {archive.history.map((h) => (
                        <li class="row between">
                          <small><b>Gen {h.generation}: {h.kostName}</b> · {t(`grade.${h.grade}`)} · {formatRupiah(h.netWorth)}</small>
                          <small><b>{h.score}</b></small>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
      {showOnline && (
        <div
          class="sheet-backdrop"
          style={{ position: 'fixed', inset: 0, zIndex: 40, justifyContent: 'center', alignItems: 'center', padding: '16px' }}
          onClick={() => setShowOnline(false)}
        >
          <div
            class="sheet"
            style={{ maxWidth: '460px', maxHeight: '90vh', borderRadius: '24px', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div class="sheet-head" style={!onlineUser ? { borderBottom: 'none', padding: '10px 14px 0' } : undefined}>
              <h2>{onlineUser ? t('online.title') : ''}</h2>
              <button class="close" aria-label={t('ui.close')} onClick={() => setShowOnline(false)}>✕</button>
            </div>
            <div class="sheet-body" style={!onlineUser ? { padding: '4px 14px 18px' } : undefined}>
              <OnlineSheet onClose={() => setShowOnline(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
