import { book, clamp, fail, nextId, OK, type CommandResult } from '../engine/helpers';
import type { Campaign, GameState, OccupationId } from '../engine/types';
import { CHANNEL_BY_ID, MARKETING_CAP, type ChannelDef } from '../data/marketing';
import { inflationFactor } from '../data/economy';
import { reviewAverage, roomScore } from './reputation';
import type { System } from './types';

export const channelCost = (state: GameState, ch: ChannelDef): number =>
  Math.round((ch.cost * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

/** Efektivitas saluran 0.4-1.3: iklan di aplikasi bergantung pada kamar dan ulasan. */
export function channelQuality(state: GameState, ch: ChannelDef): number {
  if (!ch.quality) return 1;
  const stars = reviewAverage(state) ?? 3.5;
  return clamp(0.4 + roomScore(state) / 100 + (stars - 3) * 0.1, 0.4, 1.3);
}

/** Pengali kedatangan efektif satu saluran. */
export const channelEffect = (state: GameState, ch: ChannelDef): number =>
  1 + (ch.mult - 1) * channelQuality(state, ch);

export function activeCampaigns(state: GameState): Campaign[] {
  return state.campaigns.filter((c) => c.untilDay > state.clock.elapsedDays);
}

/** Pengali kedatangan calon penghuni dari semua iklan yang aktif. */
export function marketingMult(state: GameState): number {
  let m = 1;
  for (const c of activeCampaigns(state)) {
    const ch = CHANNEL_BY_ID[c.channel];
    if (ch) m *= channelEffect(state, ch);
  }
  return Math.min(MARKETING_CAP, m);
}

/** Pengali bobot pekerjaan dari iklan yang menyasar segmen tertentu. */
export function occupationMults(state: GameState): Partial<Record<OccupationId, number>> {
  const out: Partial<Record<OccupationId, number>> = {};
  for (const c of activeCampaigns(state)) {
    for (const [occ, m] of Object.entries(CHANNEL_BY_ID[c.channel]?.occ ?? {}) as [OccupationId, number][]) {
      out[occ] = (out[occ] ?? 1) * m;
    }
  }
  return out;
}

/** Sumber calon penghuni: saluran iklan sebanding dengan sumbangannya, atau datang sendiri (undefined). */
export function pickSource(state: GameState, roll: number): string | undefined {
  const act = activeCampaigns(state);
  if (act.length === 0) return undefined;
  const w = act.map((c) => [c.channel, Math.max(0, channelEffect(state, CHANNEL_BY_ID[c.channel]!) - 1)] as const);
  const total = 1 + w.reduce((a, [, v]) => a + v, 0); // 1 = bobot "datang sendiri"
  let x = roll * total;
  for (const [id, v] of w) {
    x -= v;
    if (x < 0) return id;
  }
  return undefined;
}

export const marketingSystem: System = {
  id: 'marketing',
  onDay(state) {
    // Buang iklan yang sudah berakhir.
    state.campaigns = state.campaigns.filter((c) => c.untilDay > state.clock.elapsedDays);
  },
};

export function startCampaign(state: GameState, channel: string): CommandResult {
  const ch = CHANNEL_BY_ID[channel];
  if (!ch) return fail('err.bad_channel');
  if (activeCampaigns(state).some((c) => c.channel === channel)) return fail('err.campaign_active');
  const cost = channelCost(state, ch);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'pemasaran', amount: cost, note: channel });
  state.campaigns.push({ id: nextId(state, 'cmp'), channel, untilDay: state.clock.elapsedDays + ch.days });
  return OK;
}

export function stopCampaign(state: GameState, id: string): CommandResult {
  const i = state.campaigns.findIndex((c) => c.id === id);
  if (i < 0) return fail('err.no_campaign');
  state.campaigns.splice(i, 1);
  return OK;
}
