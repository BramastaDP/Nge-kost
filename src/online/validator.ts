import { applyCommand } from '../engine/commands';
import { advanceDay } from '../engine/game';
import { allRooms } from '../engine/helpers';
import { createNewGame } from '../engine/newGame';
import type { GameState } from '../engine/types';
import { CHALLENGE_BY_ID } from '../data/challenges';
import { levelOf, MAX_LEVEL } from '../data/progress';
import { netWorth } from '../systems/invest';
import { legacySummary } from '../systems/legacy';
import { containsProfanity } from './profanity';
import type {
  LeaderboardCategory,
  ReplayLog,
  SubmitScoreRequest,
  ValidationResult,
} from './types';

export const MAX_REPLAY_DAYS = 730;
export const MAX_REPLAY_ACTIONS = 2000;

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
  if (!Number.isFinite(req.roomsCount) || req.roomsCount < 1 || req.roomsCount > 15) {
    return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  }
  if (req.reputation < 0 || req.reputation > 100 || req.level < 1 || req.level > MAX_LEVEL) {
    return { ok: false, verified: false, reason: 'err.cheat_sanity' };
  }

  switch (req.category) {
    case 'net_worth': {
      // Plafon kekayaan logis: modal + pinjaman/warisan + apresiasi lahan/cabang wajar per hari-kamar.
      const maxPlausible = 45_000_000 + req.elapsedDays * req.roomsCount * 400_000;
      if (req.score < -50_000_000 || req.score > maxPlausible) {
        return { ok: false, verified: false, reason: 'err.cheat_sanity' };
      }
      return { ok: true, verified: false };
    }
    case 'legacy_score': {
      if (req.score < 0 || req.score > 1000) {
        return { ok: false, verified: false, reason: 'err.cheat_sanity' };
      }
      if (req.elapsedDays < 365 && req.level < 6) {
        return { ok: false, verified: false, reason: 'err.cheat_requirement' };
      }
      return { ok: true, verified: false };
    }
    case 'challenge': {
      const ch = req.challengeId ? CHALLENGE_BY_ID[req.challengeId] : undefined;
      if (!ch || req.challengeStatus !== 'won') {
        return { ok: false, verified: false, reason: 'err.cheat_requirement' };
      }
      if (req.elapsedDays < 1 || req.elapsedDays > ch.deadlineDay || req.score !== req.elapsedDays) {
        return { ok: false, verified: false, reason: 'err.cheat_sanity' };
      }
      return { ok: true, verified: false };
    }
    case 'weekly': {
      if (!req.seed.startsWith('PEKAN-') || req.elapsedDays < 30 || req.elapsedDays > 365) {
        return { ok: false, verified: false, reason: 'err.cheat_requirement' };
      }
      const maxPlausible = 45_000_000 + req.elapsedDays * req.roomsCount * 400_000;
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
export function verifyReplay(req: SubmitScoreRequest): ValidationResult {
  const replay = req.replay;
  if (!replay) return { ok: false, verified: false, reason: 'err.cheat_invalid_payload' };
  if (
    replay.targetDays < 0 ||
    replay.targetDays > MAX_REPLAY_DAYS ||
    replay.actions.length > MAX_REPLAY_ACTIONS
  ) {
    return { ok: false, verified: false, reason: 'err.cheat_sanity' };
  }

  const state = createNewGame(replay.options);
  const byDay = new Map<number, typeof replay.actions>();
  for (const a of replay.actions) {
    const list = byDay.get(a.day);
    if (list) list.push(a);
    else byDay.set(a.day, [a]);
  }

  for (const a of byDay.get(0) ?? []) applyCommand(state, a.cmd);
  for (let d = 1; d <= replay.targetDays; d++) {
    advanceDay(state);
    for (const a of byDay.get(d) ?? []) applyCommand(state, a.cmd);
  }

  let computedScore = 0;
  if (req.category === 'net_worth' || req.category === 'weekly') {
    computedScore = Math.round(netWorth(state));
  } else if (req.category === 'legacy_score') {
    computedScore = legacySummary(state).score;
  } else if (req.category === 'challenge') {
    if (state.challenge?.status !== 'won') {
      return { ok: false, verified: false, reason: 'err.replay_mismatch' };
    }
    computedScore = state.clock.elapsedDays;
  }

  const tol = req.category === 'net_worth' || req.category === 'weekly' ? 5_000 : 0;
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

export function validateSubmission(req: SubmitScoreRequest): ValidationResult {
  const sanity = validateSanity(req);
  if (!sanity.ok) return sanity;
  if (req.replay) return verifyReplay(req);
  return sanity;
}

export function buildSubmissionFromState(
  state: GameState,
  category: LeaderboardCategory,
  replay?: ReplayLog,
  weeklyScopeKey?: string,
): SubmitScoreRequest {
  const prop = state.properties[0]!;
  const roomsCount = allRooms(state).length;
  const level = levelOf(state.progress.xp);
  const reputation = Math.round(state.reputation);

  let scopeKey: string = state.meta.cityId;
  let score = Math.round(netWorth(state));
  if (category === 'legacy_score') {
    scopeKey = 'all';
    score = legacySummary(state).score;
  } else if (category === 'challenge') {
    scopeKey = state.challenge?.id ?? 'none';
    score = state.clock.elapsedDays;
  } else if (category === 'weekly') {
    scopeKey = weeklyScopeKey ?? state.meta.seed;
    score = Math.round(netWorth(state));
  }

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
    challengeId: state.challenge?.id,
    challengeStatus: state.challenge?.status,
    ...(canAttachReplay ? { replay } : {}),
  };
}
