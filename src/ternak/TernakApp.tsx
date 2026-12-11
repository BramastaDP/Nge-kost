import { useEffect, useRef, useState } from 'preact/hooks';
import {
  ANIMALS, GOODS, levelById, LEVELS, PROCESSORS, PRODUCTION_CHAINS, TROPHIES, TROPHY_ORDER, UPGRADE_ORDER, UPGRADES,
} from './catalog';
import {
  buyAnimal, collectDrop, createEndlessState, createLevelState, fulfillVipOrder, goalProgress, interactProcessor,
  refillWell, sellAllWarehouse, sellAnimal, sendTruck, stepFarm, tapPest, upgradeProcessor, warehouseUsed, waterAt,
  type SimEvent,
} from './engine';
import {
  buyUpgrade, loadTernakSave, persistTernakSave, recordEndlessRun, recordLevelWin, telemetryFromState,
} from './save';
import { playTernakSfx, setTernakBgmMuted, setTernakMuted, startTernakBgm, stopTernakBgm } from './audio';
import { FarmScene } from './FarmScene';
import { AnimalIconSvg, GoodIconSvg, UpgradePreviewSvg } from './FarmSprites';
import { CampaignMap } from './CampaignMap';
import type { AnimalKind, FarmState, GoodId, Medal, ProcessorId, TernakSave, TrophyId, UpgradeId } from './types';

type Screen = 'map' | 'shop' | 'trophies' | 'play';

const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const MEDAL_ICON: Record<Medal, string> = { gold: '🥇', silver: '🥈', bronze: '🥉' };
const MEDAL_LABEL: Record<Medal, string> = { gold: 'Medali Emas', silver: 'Medali Perak', bronze: 'Medali Perunggu' };

export function TernakApp() {
  const [save, setSave] = useState<TernakSave>(() => {
    const s = loadTernakSave();
    setTernakMuted(s.muted);
    setTernakBgmMuted(s.bgmMuted);
    return s;
  });
  const [screen, setScreen] = useState<Screen>('map');
  const [paused, setPaused] = useState(false);
  const [fast, setFast] = useState(false);
  const [sellMode, setSellMode] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [cargoPick, setCargoPick] = useState<Partial<Record<GoodId, number>>>({});
  const [winSummary, setWinSummary] = useState<{
    medal: Medal; elapsed: number; starsAwarded: number; levelId: number; unlockedTrophies: TrophyId[]; trophyStars: number;
  } | null>(null);
  const [endlessSummary, setEndlessSummary] = useState<{
    score: number; elapsed: number; starsAwarded: number; isNewBest: boolean; unlockedTrophies: TrophyId[]; trophyStars: number;
  } | null>(null);

  const stateRef = useRef<FarmState | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const [, setTick] = useState(0);
  const recordedEndRef = useRef(false);

  const commitSave = (next: TernakSave): void => {
    saveRef.current = next;
    setSave(next);
    persistTernakSave(next);
  };

  const flushEvents = (events: SimEvent[]): void => {
    for (const ev of events) playTernakSfx(ev.kind);
  };

  // Kelola BGM desa: otomatis main saat berada di arena dan berhenti saat keluar
  useEffect(() => {
    if (screen === 'play' && !save.muted && !save.bgmMuted && !paused) {
      startTernakBgm();
    } else {
      stopTernakBgm();
    }
    return () => stopTernakBgm();
  }, [screen, save.muted, save.bgmMuted, paused]);

  const startLevel = (levelId: number): void => {
    recordedEndRef.current = false;
    setWinSummary(null);
    setEndlessSummary(null);
    setMarketOpen(false);
    setGuideOpen(false);
    setSellMode(false);
    setPaused(false);
    stateRef.current = createLevelState(levelId, saveRef.current.upgrades);
    setScreen('play');
    setTick((v) => v + 1);
  };

  const startEndless = (): void => {
    recordedEndRef.current = false;
    setWinSummary(null);
    setEndlessSummary(null);
    setMarketOpen(false);
    setGuideOpen(false);
    setSellMode(false);
    setPaused(false);
    stateRef.current = createEndlessState(saveRef.current.upgrades);
    setScreen('play');
    setTick((v) => v + 1);
  };

  const finalizeEndless = (st: FarmState): void => {
    if (recordedEndRef.current) return;
    recordedEndRef.current = true;
    const finalScore = Math.round(st.score);
    const res = recordEndlessRun(
      saveRef.current,
      finalScore,
      st.elapsed,
      st.coinsEarned,
      st.pestsCaught,
      telemetryFromState(st),
    );
    commitSave(res.next);
    if (res.unlockedTrophies.length > 0) playTernakSfx('trophy');
    setEndlessSummary({
      score: finalScore,
      elapsed: st.elapsed,
      starsAwarded: res.starsAwarded,
      isNewBest: res.isNewBest,
      unlockedTrophies: res.unlockedTrophies,
      trophyStars: res.trophyStars,
    });
  };

  const finalizeCampaignWin = (st: FarmState): void => {
    if (!st.medal || recordedEndRef.current) return;
    recordedEndRef.current = true;
    const res = recordLevelWin(
      saveRef.current,
      st.levelId,
      st.medal,
      st.elapsed,
      st.starsEarned,
      st.coinsEarned,
      st.pestsCaught,
      telemetryFromState(st),
    );
    commitSave(res.next);
    if (res.unlockedTrophies.length > 0) playTernakSfx('trophy');
    setWinSummary({
      medal: st.medal,
      elapsed: st.elapsed,
      starsAwarded: res.starsAwarded,
      levelId: st.levelId,
      unlockedTrophies: res.unlockedTrophies,
      trophyStars: res.trophyStars,
    });
  };

  const toggleMute = (): void => {
    const nextMuted = !save.muted;
    setTernakMuted(nextMuted);
    commitSave({ ...save, muted: nextMuted });
  };

  const toggleBgm = (): void => {
    const nextBgm = !save.bgmMuted;
    setTernakBgmMuted(nextBgm);
    commitSave({ ...save, bgmMuted: nextBgm });
  };

  const handleUpgrade = (id: UpgradeId): void => {
    const next = buyUpgrade(save, id);
    if (!next) return;
    playTernakSfx('coin');
    commitSave(next);
  };

  const act = (fn: (st: FarmState, evs: SimEvent[]) => void): void => {
    const st = stateRef.current;
    if (!st) return;
    const evs: SimEvent[] = [];
    fn(st, evs);
    if (evs.length > 0) flushEvents(evs);
    if (st.status === 'won') finalizeCampaignWin(st);
    setTick((v) => v + 1);
  };

  // Loop permainan 30 FPS ringan
  useEffect(() => {
    if (screen !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number): void => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      if (st && !paused && !marketOpen && !guideOpen && st.status === 'playing') {
        const events: SimEvent[] = [];
        stepFarm(st, dt * (fast ? 1.5 : 1), events);
        if (events.length > 0) flushEvents(events);
        const curStatus = st.status as FarmState['status'];
        if (curStatus === 'won') finalizeCampaignWin(st);
        if (curStatus === 'lost' && st.mode === 'endless') finalizeEndless(st);
        acc += dt;
        if (acc >= 0.033 || curStatus !== 'playing') {
          acc = 0;
          setTick((v) => v + 1);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen, paused, fast, marketOpen, guideOpen]);

  // Shortcut Keyboard (Desktop): Space jeda, R sumur, S jual cepat, 1/2/3 beli ternak, F kecepatan
  useEffect(() => {
    if (screen !== 'play') return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === ' ') { e.preventDefault(); setPaused((v) => !v); return; }
      if (key === 'f') { setFast((v) => !v); return; }
      if (key === 'r') { act((s, ev) => { refillWell(s, ev); }); return; }
      if (key === 's') { act((s, ev) => { sellAllWarehouse(s, ev); }); return; }
      if (key === '1') { act((s, ev) => { buyAnimal(s, 'ayam', ev); }); return; }
      if (key === '2') { act((s, ev) => { buyAnimal(s, 'bebek', ev); }); return; }
      if (key === '3') { act((s, ev) => { buyAnimal(s, 'sapi', ev); }); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // Modal Panduan Rantai Produksi (bisa dibuka dari Peta maupun dari Arena!)
  const renderChainGuide = () => guideOpen && (
    <div class="tk-overlay" onClick={() => setGuideOpen(false)}>
      <div class="tk-modal guide" onClick={(e) => e.stopPropagation()}>
        <div class="tk-modal-head">
          <h2>📖 Rantai Produksi Nusantara</h2>
          <button type="button" class="tk-btn sm ghost" onClick={() => setGuideOpen(false)}>✕</button>
        </div>
        <p>Setiap ternak bisa diolah bertingkat hingga 2× pabrik agar harga jual melonjak drastis! Pabrik juga bisa di-upgrade (⬆ Lv 1→3) di dalam level untuk mengolah 2–3 bahan sekaligus.</p>
        <div class="tk-chain-list">
          {PRODUCTION_CHAINS.map((ch) => {
            const raw = GOODS[ch.rawGood];
            return (
              <div key={ch.animal} class="tk-chain-card">
                <div class="tk-chain-title">{ch.title}</div>
                <div class="tk-chain-flow">
                  <div class="tk-chain-node">
                    <AnimalIconSvg kind={ch.animal} size={34} />
                    <b>{ANIMALS[ch.animal].name.split(' ')[0]}</b>
                    <small>Beli {ANIMALS[ch.animal].cost}</small>
                  </div>
                  <span class="tk-chain-arrow">→</span>
                  <div class="tk-chain-node">
                    <GoodIconSvg good={ch.rawGood} size={28} />
                    <b>{raw.name}</b>
                    <small>Rp {raw.price}</small>
                  </div>
                  {ch.steps.map((step) => {
                    const pDef = PROCESSORS[step.processor];
                    const out = GOODS[step.output];
                    return (
                      <div key={step.processor} class="tk-chain-seg">
                        <span class="tk-chain-arrow">
                          <i>{pDef.shortName}</i>
                          →
                        </span>
                        <div class="tk-chain-node hi">
                          <GoodIconSvg good={step.output} size={28} />
                          <b>{out.name}</b>
                          <small>Rp {out.price}</small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div class="tk-modal-btns">
          <button type="button" class="tk-btn primary" onClick={() => setGuideOpen(false)}>Mengerti!</button>
        </div>
      </div>
    </div>
  );

  if (screen === 'map') {
    const cleared = Object.keys(save.records).length;
    return (
      <div class="tk-shell">
        <header class="tk-top">
          <div class="tk-brand">
            <a class="tk-back" href="/">← Pilih Game</a>
            <h1>🐄 Nge-Ternak</h1>
            <small>Arcade Peternakan Nusantara · ala Farm Frenzy</small>
          </div>
          <div class="tk-pills">
            <span class="tk-pill star">⭐ {save.stars} Bintang</span>
            <span class="tk-pill">🏆 {cleared}/{LEVELS.length}</span>
            <button type="button" class="tk-btn ghost" onClick={() => setGuideOpen(true)}>📖 Rantai</button>
            <button type="button" class="tk-btn ghost" onClick={() => setScreen('trophies')}>
              🏅 Piala {save.trophies.length}/{TROPHY_ORDER.length}
            </button>
            <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Upgrade</button>
            <button type="button" class="tk-btn ghost" onClick={toggleBgm} title="Musik Desa">
              {save.bgmMuted ? '🎵✕' : '🎵'}
            </button>
            <button type="button" class="tk-btn ghost" onClick={toggleMute} aria-label="Suara">
              {save.muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <section class="tk-intro">
          <div>
            <strong>Kelola peternakan desa secara cepat — 3 Rantai Produksi Penuh!</strong>
            <p>Usap padang rumput untuk menyiram & menyapu panen, olah bertingkat (Telur → Telur Asin → Kue Bolu, Adonan → Martabak, Susu → Mentega → Keju), lalu kirim ke pasar!</p>
          </div>
          <div class="tk-intro-btns">
            <button type="button" class="tk-btn primary big" onClick={() => startLevel(save.highestUnlocked)}>
              ▶ Main Level {save.highestUnlocked}
            </button>
            <button type="button" class="tk-btn endless big" onClick={startEndless}>
              ♾️ Mode Endless {save.endlessBestScore > 0 ? `(Rekor ${save.endlessBestScore})` : ''}
            </button>
          </div>
        </section>

        <CampaignMap save={save} onStartLevel={startLevel} />
        {renderChainGuide()}
      </div>
    );
  }

  if (screen === 'shop') {
    return (
      <div class="tk-shell">
        <header class="tk-top">
          <div class="tk-brand">
            <button type="button" class="tk-back" onClick={() => setScreen('map')}>← Peta Level</button>
            <h1>🛠️ Toko Upgrade Ternak</h1>
            <small>Belanjakan Bintang hasil panen untuk memperkuat peternakan di semua level & Mode Endless!</small>
          </div>
          <div class="tk-pills">
            <span class="tk-pill star">⭐ {save.stars} Bintang</span>
          </div>
        </header>

        <main class="tk-shop-grid">
          {UPGRADE_ORDER.map((id) => {
            const def = UPGRADES[id];
            const cur = save.upgrades[id];
            const maxed = cur >= def.maxLevel;
            const costIdx = id === 'kucing' || id === 'anjing' ? cur : cur - 1;
            const cost = maxed ? 0 : (def.costs[costIdx] ?? 0);
            const canBuy = !maxed && save.stars >= cost;
            return (
              <div key={id} class={`tk-up-card ${maxed ? 'maxed' : ''}`}>
                <div class="tk-up-head">
                  <UpgradePreviewSvg id={id} level={Math.min(def.maxLevel, Math.max(1, cur))} />
                  <div>
                    <strong>{def.name}</strong>
                    <small>Level {cur} / {def.maxLevel}</small>
                  </div>
                </div>
                <p>{def.desc}</p>
                <div class="tk-up-cur">{def.detail(cur)}</div>
                <div class="tk-up-bars">
                  {Array.from({ length: def.maxLevel }, (_, i) => (
                    <i key={i} class={i < cur ? 'on' : ''} />
                  ))}
                </div>
                <button type="button" class={`tk-btn ${canBuy ? 'primary' : 'ghost'}`} disabled={!canBuy} onClick={() => handleUpgrade(id)}>
                  {maxed ? '✓ Maksimal' : `Upgrade ⭐ ${cost}`}
                </button>
              </div>
            );
          })}
        </main>
      </div>
    );
  }

  if (screen === 'trophies') {
    const owned = new Set(save.trophies);
    const goldCount = Object.values(save.records).filter((r) => r.medal === 'gold').length;
    return (
      <div class="tk-shell">
        <header class="tk-top">
          <div class="tk-brand">
            <button type="button" class="tk-back" onClick={() => setScreen('map')}>← Peta Level</button>
            <h1>🏅 Ruang Piala Peternak</h1>
            <small>Kumpulkan 10 piala bergengsi dan raih bonus ⭐ Bintang otomatis!</small>
          </div>
          <div class="tk-pills">
            <span class="tk-pill star">⭐ {save.stars} Bintang</span>
            <span class="tk-pill">🏅 {save.trophies.length}/{TROPHY_ORDER.length}</span>
          </div>
        </header>

        <section class="tk-stats-strip">
          <span>🥇 Emas: <b>{goldCount}/15</b></span>
          <span>♾️ Rekor Endless: <b>{save.endlessBestScore}</b></span>
          <span>🪤 Hama Dikurung: <b>{save.stats.pestsCaught}</b></span>
          <span>⚡ Kombo Max: <b>×{save.stats.maxCombo}</b></span>
          <span>🏭 Upgrade Pabrik: <b>{save.stats.factoriesUpgraded}</b></span>
          <span>💚 Menang Sempurna: <b>{save.stats.perfectWins}</b></span>
        </section>

        <main class="tk-shop-grid">
          {TROPHY_ORDER.map((tid) => {
            const def = TROPHIES[tid];
            const has = owned.has(tid);
            return (
              <div key={tid} class={`tk-trophy-card ${has ? 'got' : 'locked'}`}>
                <div class="tk-trophy-ico">{def.icon}</div>
                <div class="tk-trophy-body">
                  <strong>{def.name}</strong>
                  <p>{def.desc}</p>
                  <span class={`tk-trophy-badge ${has ? 'got' : ''}`}>
                    {has ? `✓ Terbuka (+⭐ ${def.rewardStars})` : `Hadiah ⭐ +${def.rewardStars}`}
                  </span>
                </div>
              </div>
            );
          })}
        </main>
      </div>
    );
  }

  const st = stateRef.current!;
  const lv = levelById(st.levelId);
  const whUsed = warehouseUsed(st);
  const whList = (Object.entries(st.warehouse) as [GoodId, number][]).filter(([, q]) => q > 0);
  const cargoSelectedSlots = (Object.entries(cargoPick) as [GoodId, number][]).reduce((s, [id, q]) => s + q * GOODS[id].size, 0);
  const cargoSelectedVal = (Object.entries(cargoPick) as [GoodId, number][]).reduce((s, [id, q]) => s + q * GOODS[id].price, 0);
  const vipReady = st.vipOrder ? (st.warehouse[st.vipOrder.good] ?? 0) >= st.vipOrder.qty : false;

  return (
    <div class="tk-play-wrap">
      {/* HUD Atas */}
      <header class="tk-hud">
        <div class="tk-hud-left">
          <span class="tk-lv-tag">{st.mode === 'endless' ? '♾️ Endless' : `Lv ${lv.id} · ${lv.name}`}</span>
          <span class="tk-coin">💰 {st.coins}</span>
          {st.mode === 'endless' ? (
            <span class="tk-timer gold">🏆 {Math.round(st.score)} <small>· {fmtTime(st.elapsed)}</small></span>
          ) : (
            <span class={`tk-timer ${st.elapsed <= lv.goldSec ? 'gold' : st.elapsed <= lv.silverSec ? 'silver' : ''}`}>
              ⏱ {fmtTime(st.elapsed)} <small>(🥇{fmtTime(lv.goldSec)})</small>
              <i class="tk-time-track">
                <b
                  class={st.elapsed <= lv.goldSec ? 'gold' : st.elapsed <= lv.silverSec ? 'silver' : 'bronze'}
                  style={{ width: `${Math.max(4, Math.min(100, (1 - st.elapsed / lv.silverSec) * 100)).toFixed(0)}%` }}
                />
              </i>
            </span>
          )}
          {st.combo >= 2 && <span class="tk-combo-pill">⚡ ×{st.combo}</span>}
        </div>

        <div class="tk-goals-bar">
          {st.mode === 'endless' ? (
            <span class="tk-goal">🌊 Gelombang {st.endlessWave} · 🪤 {st.pestsCaught}</span>
          ) : (
            lv.goals.map((g, i) => {
              const cur = goalProgress(st, g);
              const done = cur >= g.target;
              const icon = g.kind === 'coins' ? '💰' : g.kind === 'animal' ? ANIMALS[g.animal!].icon : GOODS[g.good!].icon;
              return (
                <span key={i} class={`tk-goal ${done ? 'done' : ''}`}>
                  {icon} {Math.min(cur, g.target)}/{g.target} {done ? '✓' : ''}
                </span>
              );
            })
          )}
        </div>

        <div class="tk-hud-right">
          <button type="button" class="tk-btn sm ghost" onClick={() => setGuideOpen(true)} title="Rantai Produksi">📖</button>
          <button type="button" class={`tk-btn sm ${fast ? 'accent' : 'ghost'}`} onClick={() => setFast((v) => !v)}>{fast ? '1.5×' : '1×'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={() => setPaused((v) => !v)}>{paused ? '▶' : '⏸'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={toggleBgm} title="Musik">{save.bgmMuted ? '🎵✕' : '🎵'}</button>
          <button type="button" class="tk-btn sm ghost" onClick={toggleMute}>{save.muted ? '🔇' : '🔊'}</button>
          {st.mode === 'endless' ? (
            <button type="button" class="tk-btn sm accent" onClick={() => finalizeEndless(st)}>🏁 Simpan</button>
          ) : (
            <button type="button" class="tk-btn sm ghost" onClick={() => startLevel(lv.id)} title="Ulangi">↺</button>
          )}
          <button type="button" class="tk-btn sm ghost" onClick={() => setScreen('map')}>Peta</button>
        </div>
      </header>

      {/* Bar Beli Hewan + Jual Ternak + Jual Cepat */}
      <div class="tk-action-bar">
        <div class="tk-buy-row">
          {(['ayam', 'bebek', 'sapi'] as AnimalKind[]).filter((k) => lv.unlockedAnimals.includes(k)).map((k, idx) => {
            const def = ANIMALS[k];
            const ok = st.coins >= def.cost && st.status === 'playing';
            return (
              <button
                key={k}
                type="button"
                class={`tk-buy-btn ${ok ? '' : 'off'}`}
                disabled={!ok}
                title={`Shortcut [${idx + 1}]`}
                onClick={() => act((s, e) => { buyAnimal(s, k, e); })}
              >
                <AnimalIconSvg kind={k} size={26} />
                <b>{def.name.split(' ')[0]}</b>
                <em>{def.cost}</em>
              </button>
            );
          })}
          <button
            type="button"
            class={`tk-btn sm ${sellMode ? 'danger' : 'ghost'}`}
            onClick={() => setSellMode((v) => !v)}
            title="Klik ternak di arena untuk menjualnya (60% harga beli)"
          >
            {sellMode ? '✓ Selesai Jual' : '💰 Jual Ternak'}
          </button>
        </div>

        <div class="tk-quick-row">
          <button
            type="button"
            class="tk-btn sm primary"
            disabled={st.truck.status !== 'idle' || whUsed === 0}
            title="Shortcut [S]"
            onClick={() => act((s, e) => { sellAllWarehouse(s, e); })}
          >
            🚚 Jual Cepat ({whUsed}/{st.warehouseCap})
          </button>
          <button
            type="button"
            class="tk-btn sm accent"
            disabled={st.truck.status !== 'idle' || whUsed === 0}
            onClick={() => { setCargoPick({}); setMarketOpen(true); }}
          >
            📦 Pilih Jual
          </button>
        </div>
      </div>

      {/* Banner Event Tengah Level: Hama / Pesanan Kilat VIP / Hujan Berkah / Tip */}
      {st.pestBanner ? (
        <div class="tk-pest-banner" role="alert">
          🚨 AWAS! {st.pestBanner.kind === 'babi' ? 'BABI HUTAN' : 'MUSANG'} MASUK KANDANG — TAP CEPAT UNTUK MENGURUNG!
        </div>
      ) : st.vipOrder ? (
        <div class={`tk-vip-banner ${vipReady ? 'ready' : ''}`}>
          <span class="tk-vip-info">
            ⚡ <b>Pesanan Kilat {st.vipOrder.buyer}:</b>
            <GoodIconSvg good={st.vipOrder.good} size={20} />
            <b>{st.vipOrder.qty}× {GOODS[st.vipOrder.good].name}</b>
            → 💰 +{st.vipOrder.reward} ({Math.ceil(st.vipOrder.timeLeft)} dtk)
          </span>
          <button
            type="button"
            class={`tk-btn sm ${vipReady ? 'primary' : 'ghost'}`}
            disabled={!vipReady}
            onClick={() => act((s, e) => { fulfillVipOrder(s, e); })}
          >
            {vipReady ? '⚡ Kirim Sekarang!' : `Stok ${st.warehouse[st.vipOrder.good] ?? 0}/${st.vipOrder.qty}`}
          </button>
        </div>
      ) : st.rainTimer > 0 ? (
        <div class="tk-rain-banner">
          🌧️ HUJAN BERKAH ({Math.ceil(st.rainTimer)} dtk) — Rumput tumbuh subur & sumur terisi otomatis!
        </div>
      ) : sellMode ? (
        <div class="tk-tip">💰 Mode Jual Ternak aktif: klik hewan di padang rumput untuk menjualnya (60% harga beli).</div>
      ) : lv.tip && st.elapsed < 18 ? (
        <div class="tk-tip">💡 {lv.tip}</div>
      ) : null}

      {/* Arena Padang Rumput Interaktif */}
      <div class="tk-stage">
        <FarmScene
          state={st}
          sellMode={sellMode}
          onWater={(x, y) => act((s, e) => { waterAt(s, x, y, e); })}
          onRefillWell={() => act((s, e) => { refillWell(s, e); })}
          onCollectDrop={(id) => act((s, e) => { collectDrop(s, id, e); })}
          onTapPest={(id) => act((s, e) => { tapPest(s, id, e); })}
          onSellAnimal={(id) => act((s, e) => { sellAnimal(s, id, e); })}
          onProcessor={(pid: ProcessorId) => act((s, e) => { interactProcessor(s, pid, e); })}
          onUpgradeProcessor={(pid: ProcessorId) => act((s, e) => { upgradeProcessor(s, pid, e); })}
          onOpenMarket={() => { setCargoPick({}); setMarketOpen(true); }}
          onQuickSell={() => act((s, e) => { sellAllWarehouse(s, e); })}
        />
        {paused && (
          <div class="tk-overlay">
            <div class="tk-modal">
              <h2>⏸ Permainan Dijeda</h2>
              <small>Shortcut PC: [Space] Jeda · [R] Sumur · [S] Jual · [1/2/3] Beli Ternak · [F] 1.5×</small>
              <div class="tk-modal-btns">
                <button type="button" class="tk-btn primary" onClick={() => setPaused(false)}>▶ Lanjut</button>
                <button type="button" class="tk-btn accent" onClick={() => { setPaused(false); setGuideOpen(true); }}>📖 Rantai Produksi</button>
                <button type="button" class="tk-btn ghost" onClick={() => (st.mode === 'endless' ? startEndless() : startLevel(lv.id))}>↺ Ulangi</button>
                <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Pasar (dengan ikon vektor kustom!) */}
      {marketOpen && (
        <div class="tk-overlay" onClick={() => setMarketOpen(false)}>
          <div class="tk-modal market" onClick={(e) => e.stopPropagation()}>
            <div class="tk-modal-head">
              <h2>🚚 Muat Kendaraan ke Pasar</h2>
              <button type="button" class="tk-btn sm ghost" onClick={() => setMarketOpen(false)}>✕</button>
            </div>
            <small>Kapasitas muatan: {cargoSelectedSlots} / {st.truckCapacity} slot · Estimasi: 💰 {cargoSelectedVal}</small>
            {whList.length === 0 ? (
              <p>Gudang masih kosong. Pungut telur, susu, atau hasil olahan dulu!</p>
            ) : (
              <div class="tk-market-list">
                {whList.map(([id, qty]) => {
                  const def = GOODS[id];
                  const picked = cargoPick[id] ?? 0;
                  const canAdd = picked < qty && cargoSelectedSlots + def.size <= st.truckCapacity;
                  return (
                    <div key={id} class="tk-market-row">
                      <span class="tk-market-good">
                        <GoodIconSvg good={id} size={24} />
                        <span><b>{def.name}</b> <small>(Rp {def.price} · {def.size} slot)</small></span>
                      </span>
                      <div class="tk-stepper">
                        <button type="button" disabled={picked <= 0} onClick={() => setCargoPick({ ...cargoPick, [id]: Math.max(0, picked - 1) })}>−</button>
                        <b>{picked}/{qty}</b>
                        <button type="button" disabled={!canAdd} onClick={() => setCargoPick({ ...cargoPick, [id]: picked + 1 })}>+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div class="tk-modal-btns">
              <button
                type="button"
                class="tk-btn primary"
                disabled={cargoSelectedVal <= 0}
                onClick={() => {
                  act((s, e) => { sendTruck(s, cargoPick, e); });
                  setMarketOpen(false);
                }}
              >
                🚚 Kirim Pilihan (💰 {cargoSelectedVal})
              </button>
              <button
                type="button"
                class="tk-btn accent"
                disabled={whList.length === 0}
                onClick={() => {
                  act((s, e) => { sellAllWarehouse(s, e); });
                  setMarketOpen(false);
                }}
              >
                ⚡ Jual Terbanyak Otomatis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Menang Kampanye + Konfeti + Piala Baru */}
      {winSummary && (
        <div class="tk-overlay">
          <div class="tk-modal win">
            <div class="tk-confetti" aria-hidden="true">
              {['#facc15', '#22c55e', '#38bdf8', '#fb923c', '#f472b6', '#fde047', '#4ade80', '#f87171'].map((col, i) => (
                <i key={i} style={{ left: `${10 + i * 11}%`, background: col, animationDelay: `${(i % 4) * 0.14}s` }} />
              ))}
            </div>
            <div class="tk-win-medal">{MEDAL_ICON[winSummary.medal]}</div>
            <h2>Level {winSummary.levelId} Selesai!</h2>
            <p><b>{MEDAL_LABEL[winSummary.medal]}</b> · Waktu {fmtTime(winSummary.elapsed)}</p>
            <div class="tk-reward-pill">⭐ +{winSummary.starsAwarded} Bintang (Total: ⭐ {save.stars})</div>
            {winSummary.unlockedTrophies.length > 0 && (
              <div class="tk-trophy-toast">
                🏅 Piala Terbuka: {winSummary.unlockedTrophies.map((t) => `${TROPHIES[t].icon} ${TROPHIES[t].name}`).join(', ')} (+⭐ {winSummary.trophyStars}!)
              </div>
            )}
            <div class="tk-modal-btns">
              {winSummary.levelId < LEVELS.length && (
                <button type="button" class="tk-btn primary" onClick={() => startLevel(winSummary.levelId + 1)}>
                  ▶ Level {winSummary.levelId + 1}
                </button>
              )}
              <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Toko Upgrade</button>
              <button type="button" class="tk-btn ghost" onClick={() => startLevel(winSummary.levelId)}>↺ Ulangi</button>
              <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ringkasan Mode Endless */}
      {endlessSummary && (
        <div class="tk-overlay">
          <div class="tk-modal win">
            <div class="tk-win-medal">{endlessSummary.isNewBest ? '👑' : '♾️'}</div>
            <h2>{endlessSummary.isNewBest ? 'Rekor Endless Baru!' : 'Sesi Endless Selesai!'}</h2>
            <p>Skor: <b>{endlessSummary.score}</b> · Bertahan {fmtTime(endlessSummary.elapsed)}</p>
            <div class="tk-reward-pill">⭐ +{endlessSummary.starsAwarded} Bintang (Rekor: 🏆 {save.endlessBestScore})</div>
            {endlessSummary.unlockedTrophies.length > 0 && (
              <div class="tk-trophy-toast">
                🏅 Piala Terbuka: {endlessSummary.unlockedTrophies.map((t) => `${TROPHIES[t].icon} ${TROPHIES[t].name}`).join(', ')} (+⭐ {endlessSummary.trophyStars}!)
              </div>
            )}
            <div class="tk-modal-btns">
              <button type="button" class="tk-btn primary" onClick={startEndless}>♾️ Main Endless Lagi</button>
              <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Toko Upgrade</button>
              <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kalah Kampanye */}
      {st.status === 'lost' && st.mode === 'campaign' && (
        <div class="tk-overlay">
          <div class="tk-modal">
            <h2>😢 Peternakan Kehabisan Ternak</h2>
            <p>Jangan khawatir! Coba lagi dengan menjaga rumput tetap hijau dan cepat mengurung Musang/Babi Hutan.</p>
            <div class="tk-modal-btns">
              <button type="button" class="tk-btn primary" onClick={() => startLevel(lv.id)}>↺ Coba Lagi</button>
              <button type="button" class="tk-btn accent" onClick={() => setScreen('shop')}>🛠️ Beli Upgrade</button>
              <button type="button" class="tk-btn ghost" onClick={() => setScreen('map')}>🗺️ Peta</button>
            </div>
          </div>
        </div>
      )}

      {renderChainGuide()}
    </div>
  );
}
