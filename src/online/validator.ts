import { applyCommand } from '../engine/commands';
import { advanceDay } from '../engine/game';
import { allRooms } from '../engine/helpers';
import { createNewGame } from '../engine/newGame';
import type { GameState } from '../engine/types';
import { levelOf, MAX_LEVEL } from '../data/progress';
import { netWorth } from '../systems/invest';
import { containsProfanity } from './profanity';
import { sanitizeGrants, type GrantTruth } from './grants';
import { ENGINE_REV } from '../engine/rev';

export type { GrantTruth } from './grants';
export { hasGrants } from './grants';
import type {
  LeaderboardCategory,
  ReplayLog,
  SubmitScoreRequest,
  ValidationResult,
} from './types';

export const MAX_REPLAY_DAYS = 3650; // 10 tahun game (pemutaran di server ± 1-6 dtk; ada batas waktu di bawah)
export const MAX_REPLAY_ACTIONS = 4500;
/** Batas waktu pemutaran ulang di server (fungsi Vercel maksimal 30 dtk). Bila terlampaui, skor diterima tanpa tanda ✓, bukan ditolak. */
export const REPLAY_BUDGET_MS = 20_000;

/**
 * Validasi kewajaran di server untuk menolak manipulasi nilai ekstrem dari client.
 */
export function validateSanity(req: SubmitScoreRequest): ValidationResult {
  if (!req.kostName || req.kostName.trim().length < 2 || req.kostName.length > 40) {
    return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  }
  if (containsProfanity(req.kostName)) {
    return { ok: false, verified: false, reason: 'err.auth_profanity' };
  }
  if (!Number.isFinite(req.score) || !Number.isFinite(req.elapsedDays) || req.elapsedDays < 0) {
    return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  }
  if (!Number.isFinite(req.roomsCount) || req.roomsCount < 1 || req.roomsCount > 25) {
    return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  }
  if (req.reputation < 0 || req.reputation > 100 || req.level < 1 || req.level > MAX_LEVEL) {
    return { ok: false, verified: false, reason: 'err.cheat_sanity' };
  }

  // Hanya kategori kekayaan; kategori lain (mis. peringkat lama) ditolak.
  if ((req.category as string) !== 'net_worth') return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };

  switch (req.category) {
    case 'net_worth': {
      // Plafon kekayaan logis: modal + pinjaman + apresiasi lahan/cabang/proyek landmark wajar per hari-kamar.
      const maxPlausible = 150_000_000 + req.elapsedDays * req.roomsCount * 650_000;
      if (req.score < -50_000_000 || req.score > maxPlausible) {
        return { ok: false, verified: false, reason: 'err.cheat_sanity' };
      }
      return { ok: true, verified: false };
    }
  }
}

/**
 * Putar ulang simulasi deterministik dari seed + log aksi pemain untuk memverifikasi skor asli.
 */
export function verifyReplay(req: SubmitScoreRequest, truth?: GrantTruth, budgetMs = REPLAY_BUDGET_MS): ValidationResult {
  const replay = req.replay;
  if (!replay) return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  if (
    replay.targetDays < 0 ||
    replay.targetDays > MAX_REPLAY_DAYS ||
    replay.actions.length > MAX_REPLAY_ACTIONS
  ) {
    return { ok: false, verified: false, reason: 'err.cheat_sanity' };
  }

  // Hadiah luar-mesin (absen, hadiah admin, redeem, kunjungan) dicocokkan dengan catatan resmi server.
  const actions = sanitizeGrants(replay.actions, truth);
  if (!actions) return { ok: false, verified: false, reason: 'err.replay_mismatch' };

  const state = createNewGame(replay.options);
  const byDay = new Map<number, typeof replay.actions>();
  for (const a of actions) {
    const list = byDay.get(a.day);
    if (list) list.push(a);
    else byDay.set(a.day, [a]);
  }

  for (const a of byDay.get(0) ?? []) applyCommand(state, a.cmd);
  const t0 = Date.now();
  for (let d = 1; d <= replay.targetDays; d++) {
    if (d % 50 === 0 && Date.now() - t0 > budgetMs) return { ok: true, verified: false, reason: 'replay_timeout' };
    advanceDay(state);
    for (const a of byDay.get(d) ?? []) applyCommand(state, a.cmd);
  }

  const computedScore = Math.round(netWorth(state));
  const tol = 5_000;
  if (Math.abs(computedScore - req.score) > tol) {
    return {
      ok: false,
      verified: false,
      reason: 'err.replay_mismatch',
      computedScore,
    };
  }
  return { ok: true, verified: true, computedScore };
}

export function validateSubmission(req: SubmitScoreRequest, truth?: GrantTruth): ValidationResult {
  const sanity = validateSanity(req);
  if (!sanity.ok) return sanity;
  // Rekaman dari mesin yang berbeda (game diperbarui sejak dimainkan) tak bisa dibuktikan: terima tanpa label verifikasi.
  if (req.replay && req.replay.rev === ENGINE_REV) return verifyReplay(req, truth);
  return sanity;
}

export function buildSubmissionFromState(
  state: GameState,
  category: LeaderboardCategory,
  replay?: ReplayLog,
): SubmitScoreRequest {
  const prop = state.properties[0]!;
  const roomsCount = allRooms(state).length;
  const level = levelOf(state.progress.xp);
  const reputation = Math.round(state.reputation);

  const scopeKey: string = state.meta.cityId;
  const score = Math.round(netWorth(state));

  const canAttachReplay =
    !!replay &&
    replay.options.seed === state.meta.seed &&
    replay.targetDays === state.clock.elapsedDays &&
    replay.targetDays <= MAX_REPLAY_DAYS &&
    replay.actions.length <= MAX_REPLAY_ACTIONS;

  return {
    category,
    scopeKey,
    kostName: prop.name,
    cityId: state.meta.cityId,
    seed: state.meta.seed,
    score,
    elapsedDays: state.clock.elapsedDays,
    roomsCount,
    level,
    reputation,
    ...(canAttachReplay ? { replay } : {}),
  };
}
