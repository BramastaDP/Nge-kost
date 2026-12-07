import { allRooms, book, clamp, fail, livingTenants, OK, type CommandResult } from '../engine/helpers';
import type { GameState, Tenant } from '../engine/types';
import { BUILDING_TIERS, DECOR_BY_ID, FACADE_BY_ID, FACADE_COST, ROOM_THEME_BY_ID, ROOM_THEME_COST, SIGN_BY_ID, SIGN_COST, RENAME_KOST_COST, tierOf } from '../data/decor';
import { levelOf } from '../data/progress';
import { addJournal } from './journal';
import { buildingRentPremium } from './market';
import { repriceAll } from './reprice';
import { inflationFactor } from '../data/economy';
import { gateOpen } from '../data/progress';
import { containsProfanity } from '../online/profanity';

const money = (state: GameState, base: number): number => Math.round((base * inflationFactor(state.clock.elapsedDays)) / 1000) * 1000;

export const decorCost = (state: GameState, id: string): number => money(state, DECOR_BY_ID[id]?.cost ?? 0);
export const facadeCost = (state: GameState): number => money(state, FACADE_COST);
export const signCost = (state: GameState): number => money(state, SIGN_COST);
export const roomThemeCost = (state: GameState): number => Math.round((ROOM_THEME_COST * inflationFactor(state.clock.elapsedDays)) / 10_000) * 10_000;
export const renameKostCost = (state: GameState): number => money(state, RENAME_KOST_COST);
export const hasDecor = (state: GameState, id: string): boolean => state.decor.owned.includes(id);
export const hasFacade = (state: GameState, color: string): boolean =>
  color === 'mint' || state.decor.facade === color || (state.decor.ownedFacades ?? []).includes(color);
export const hasSign = (state: GameState, style: string): boolean =>
  style === 'klasik' || state.decor.sign === style || (state.decor.ownedSigns ?? []).includes(style);
export const hasRoomTheme = (state: GameState, theme: string): boolean =>
  theme === 'polos' || (state.decor.ownedThemes ?? []).includes(theme) || allRooms(state).some((r) => r.theme === theme);

export interface DecorEffects {
  appeal: number;
  prospectMult: number;
  securityMult: number;
  sat: number;
}

export function decorEffects(state: GameState): DecorEffects {
  const out: DecorEffects = { appeal: 0, prospectMult: 1, securityMult: 1, sat: 0 };
  for (const id of state.decor.owned) {
    const d = DECOR_BY_ID[id];
    if (!d) continue;
    out.appeal += d.appeal;
    out.sat += d.sat;
    out.prospectMult *= d.prospect ?? 1;
    out.securityMult *= d.security ?? 1;
  }
  const tier = tierOf(state.properties[0]?.tier);
  out.appeal += tier.appeal; out.prospectMult *= tier.prospect; out.sat += tier.sat;
  if (state.decor.facade !== 'mint') { out.appeal += 1; out.sat += 0.3; }
  if (state.decor.sign !== 'klasik') { out.appeal += 0.5; out.prospectMult *= 1.03; out.sat += 0.3; }
  // Batas wajar agar koleksi dekor banyak tetap seimbang dan tidak merusak keadilan peringkat.
  out.appeal = Math.min(25, out.appeal);
  out.prospectMult = Math.min(1.45, out.prospectMult);
  out.securityMult = Math.max(0.7, out.securityMult);
  return out;
}

/** Kepuasan penghuni dari hiasan kost. */
export const decorSatisfaction = (state: GameState, _t: Tenant): number => clamp(decorEffects(state).sat, 0, 4);

function gate(state: GameState): string | null {
  return gateOpen(state.progress.xp, 'hias') ? null : 'err.need_level';
}

export function buyDecor(state: GameState, id: string): CommandResult {
  const d = DECOR_BY_ID[id];
  if (!d) return fail('err.bad_decor');
  if (d.exclusive) return fail('err.diamond_only');
  const g = gate(state);
  if (g) return fail(g);
  if (hasDecor(state, id)) return fail('err.already_has');
  const cost = decorCost(state, id);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: id });
  state.decor.owned.push(id);
  // Poster aturan langsung mengingatkan semua penghuni.
  if (id === 'poster_aturan') for (const t of livingTenants(state)) t.compliance = clamp(t.compliance + 5, 5, 100);
  return OK;
}

export function setFacade(state: GameState, color: string): CommandResult {
  const def = FACADE_BY_ID[color];
  if (!def) return fail('err.bad_decor');
  const g = gate(state);
  if (g) return fail(g);
  if (state.decor.facade === color) return fail('err.already_has');
  const owned = hasFacade(state, color);
  if (!owned) {
    if (def.exclusive) return fail('err.diamond_only');
    const cost = facadeCost(state);
    if (state.finance.cash < cost) return fail('err.no_cash');
    book(state, { kind: 'expense', category: 'hias', amount: cost, note: `cat_${color}` });
    const prev = state.decor.facade;
    const list = (state.decor.ownedFacades ??= ['mint']);
    if (!list.includes(prev)) list.push(prev);
    if (!list.includes(color)) list.push(color);
  }
  state.decor.facade = color;
  return OK;
}

export function setSign(state: GameState, style: string): CommandResult {
  const def = SIGN_BY_ID[style];
  if (!def) return fail('err.bad_decor');
  const g = gate(state);
  if (g) return fail(g);
  if (state.decor.sign === style) return fail('err.already_has');
  const owned = hasSign(state, style);
  if (!owned) {
    if (def.exclusive) return fail('err.diamond_only');
    const cost = signCost(state);
    if (state.finance.cash < cost) return fail('err.no_cash');
    book(state, { kind: 'expense', category: 'hias', amount: cost, note: `papan_${style}` });
    const prev = state.decor.sign;
    const list = (state.decor.ownedSigns ??= ['klasik']);
    if (!list.includes(prev)) list.push(prev);
    if (!list.includes(style)) list.push(style);
  }
  state.decor.sign = style;
  return OK;
}

export function renameKost(state: GameState, name: string): CommandResult {
  const clean = name.trim();
  if (clean.length < 3 || clean.length > 30) return fail('err.name_length');
  if (containsProfanity(clean)) return fail('err.profanity');
  const prop = state.properties[0];
  if (!prop) return fail('err.generic');
  if (prop.name === clean) return fail('err.already_has');
  const cost = renameKostCost(state);
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'hias', amount: cost, note: `ganti_nama_${clean}` });
  prop.name = clean;
  return OK;
}

/** Naikkan tingkat bangunan satu tingkat (Sederhana → Nyaman → Premium); dibayar dan butuh level tertentu. */
export function upgradeBuilding(state: GameState): CommandResult {
  const prop = state.properties[0];
  if (!prop) return fail('err.no_room');
  const next = (prop.tier ?? 0) + 1;
  const def = BUILDING_TIERS[next];
  if (!def) return fail('err.max_tier');
  if (levelOf(state.progress.xp) < def.level) return fail('err.need_level');
  const cost = Math.round((def.cost * inflationFactor(state.clock.elapsedDays)) / 100_000) * 100_000;
  if (state.finance.cash < cost) return fail('err.no_cash');
  book(state, { kind: 'expense', category: 'renovasi', amount: cost, note: `tier_${def.id}`, capex: true });
  const before = buildingRentPremium(state);
  prop.tier = next;
  repriceAll(state, (1 + buildingRentPremium(state)) / (1 + before));
  addJournal(state, { kind: 'bangunan', textKey: 'journal.upgrade_building', params: { tier: `tier.${def.id}` } });
  return OK;
}

/** Biaya naik ke tingkat berikutnya (null bila sudah tertinggi). */
export function nextTierCost(state: GameState): number | null {
  const def = BUILDING_TIERS[(state.properties[0]?.tier ?? 0) + 1];
  return def ? Math.round((def.cost * inflationFactor(state.clock.elapsedDays)) / 100_000) * 100_000 : null;
}

/** Pasang tema kamar. Beli sekali untuk membuka tema — setelah dimiliki, gratis dipasang di kamar mana saja. */
export function setRoomTheme(state: GameState, roomId: string, theme: string): CommandResult {
  const room = state.properties[0]?.rooms.find((r) => r.id === roomId);
  if (!room) return fail('err.no_room');
  const def = ROOM_THEME_BY_ID[theme];
  if (!def) return fail('err.bad_decor');
  if ((room.theme ?? 'polos') === theme) return fail('err.already_has');
  const owned = hasRoomTheme(state, theme);
  if (!owned) {
    if (def.exclusive) return fail('err.diamond_only');
    const cost = roomThemeCost(state);
    if (state.finance.cash < cost) return fail('err.no_cash');
    book(state, { kind: 'expense', category: 'hias', amount: cost, note: `tema_${roomId}_${theme}` });
    const list = (state.decor.ownedThemes ??= ['polos']);
    if (!list.includes(theme)) list.push(theme);
  }
  room.theme = theme;
  return OK;
}

/** Bonus kepuasan dari tema kamar: +0,8 untuk kamar bertema; +1,6 tambahan bila sifat penghuni cocok. */
export function themeSatisfaction(room: { theme?: string }, traits: readonly string[]): number {
  const th = room.theme ? ROOM_THEME_BY_ID[room.theme] : undefined;
  if (!th || th.id === 'polos') return 0;
  return 0.8 + (th.likes.some((l) => traits.includes(l)) ? 1.6 : 0);
}

export const MAX_DECOR_PRESETS = 3;

/** Simpan kombinasi cat fasad + papan nama + tema kamar saat ini ke slot preset (butuh Slot Preset Tema dari Toko Berlian). */
export function saveDecorPreset(state: GameState, slot: number, name?: string): CommandResult {
  if (!state.decor.presetsUnlocked) return fail('err.preset_locked');
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_DECOR_PRESETS) return fail('err.bad_decor');
  const rooms = allRooms(state);
  const firstTheme = rooms.find((r) => r.theme && r.theme !== 'polos')?.theme ?? 'polos';
  const cleanName = (name ?? '').trim().slice(0, 20) || `Preset ${slot + 1}`;
  if (containsProfanity(cleanName)) return fail('err.profanity');
  const list = (state.decor.presets ??= Array.from({ length: MAX_DECOR_PRESETS }, () => null));
  while (list.length < MAX_DECOR_PRESETS) list.push(null);
  list[slot] = { name: cleanName, facade: state.decor.facade, sign: state.decor.sign, roomTheme: firstTheme };
  return OK;
}

/** Terapkan preset tampilan kost dalam 1 klik (hanya memakai fasad/papan/tema yang sudah dimiliki). */
export function applyDecorPreset(state: GameState, slot: number): CommandResult {
  if (!state.decor.presetsUnlocked) return fail('err.preset_locked');
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_DECOR_PRESETS) return fail('err.bad_decor');
  const preset = state.decor.presets?.[slot];
  if (!preset) return fail('err.no_preset');
  if (FACADE_BY_ID[preset.facade] && hasFacade(state, preset.facade)) {
    state.decor.facade = preset.facade;
  }
  if (SIGN_BY_ID[preset.sign] && hasSign(state, preset.sign)) {
    state.decor.sign = preset.sign;
  }
  if (preset.roomTheme && ROOM_THEME_BY_ID[preset.roomTheme] && hasRoomTheme(state, preset.roomTheme)) {
    for (const r of allRooms(state)) r.theme = preset.roomTheme;
  }
  return OK;
}
