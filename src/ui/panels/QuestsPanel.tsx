import { formatRupiah } from '../../i18n/format';
import { challengeStatuses, SERIES, seriesStatus, THEME_BONUS_XP, THEME_DAILY_CAP, weeklyTheme } from '../../systems/quests';
import type { GameState } from '../../engine/types';
import { OnceHint } from '../OnceHint';
import { store } from '../store';

/** Seri misi bercerita, tantangan sukarela, dan tema pekan ini. */
export function QuestsPanel({ g }: { g: GameState }) {
  const theme = weeklyTheme(g);
  const series = seriesStatus(g);
  const done = g.missions.series?.done ?? 0;
  const challenges = challengeStatuses(g);
  return (
    <section class="stack">
      <OnceHint id="quests_intro" title="Seri dan tantangan">
        Seri misi adalah rangkaian langkah bercerita yang dikerjakan berurutan. Tantangan adalah target jangka panjang yang bisa kamu coba kapan saja. Tema pekan memberi XP tambahan untuk tindakan tertentu.
      </OnceHint>
      <div class="card">
        <div class="row between"><b>🎯 {theme.title}</b><span class="tag gold">+{THEME_BONUS_XP} XP</span></div>
        <small class="hint">{theme.desc} (maksimal {THEME_DAILY_CAP} kali per hari, berganti tiap 7 hari.)</small>
      </div>
      <div class="card">
        <div class="row between"><b>📖 Seri Misi</b><span class="tag">{done}/{SERIES.length} tuntas</span></div>
        {series ? (
          <>
            <b style="display:block;margin-top:6px;">{series.def.title} · langkah {series.step + 1}/{series.total}</b>
            <small class="hint">{series.def.intro}</small>
            <p style="margin:6px 0;">{series.text}</p>
            <div class="bar wide"><span>{series.value}/{series.goal}</span><i><b style={{ width: `${Math.round((series.value / Math.max(1, series.goal)) * 100)}%` }} /></i></div>
            {series.done && <button class="primary" onClick={() => store.dispatch({ type: 'claim_series' })}>Klaim langkah ini</button>}
          </>
        ) : <small class="hint">Semua seri tuntas. Seri baru akan menyusul di pembaruan berikutnya.</small>}
      </div>
      <div class="card">
        <b>🏅 Tantangan Sukarela</b>
        <ul class="plain" style="display:grid;gap:10px;margin-top:8px;">
          {challenges.map((c) => (
            <li key={c.def.id}>
              <div class="row between"><span>{c.claimed ? '✅ ' : ''}<b>{c.def.title}</b></span><small>{formatRupiah(c.def.cash)} · {c.def.diamonds} 💎</small></div>
              <small class="hint">{c.def.desc}</small>
              <div class="bar wide"><span>{c.streak}/{c.def.days} hari</span><i><b style={{ width: `${Math.round((c.streak / c.def.days) * 100)}%` }} /></i></div>
              {c.done && !c.claimed && <button class="primary" onClick={() => store.dispatch({ type: 'claim_challenge', id: c.def.id })}>Klaim hadiah</button>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
