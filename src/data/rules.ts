import type { HabitId, RuleId, RuleSet } from '../engine/types';

export interface RuleOption {
  id: string;
  /** Seberapa ketat: 0 longgar, 1 sedang, 2 ketat. */
  level: 0 | 1 | 2;
}

export interface RuleDef {
  id: RuleId;
  options: RuleOption[];
  /** Kebiasaan penghuni yang diatur (dan bisa dilanggar) oleh aturan ini. */
  habits: HabitId[];
}

export const RULES: RuleDef[] = [
  {
    id: 'tamu', habits: ['bawa_tamu'],
    options: [{ id: 'bebas', level: 0 }, { id: 'batas_jam', level: 1 }, { id: 'dilarang_menginap', level: 2 }],
  },
  {
    id: 'jam_malam', habits: ['main_gitar_malam', 'musik_keras'],
    options: [{ id: 'tidak', level: 0 }, { id: 'jam_23', level: 1 }, { id: 'jam_22', level: 2 }],
  },
  {
    id: 'rokok', habits: ['merokok'],
    options: [{ id: 'bebas', level: 0 }, { id: 'di_luar', level: 1 }, { id: 'dilarang', level: 2 }],
  },
  {
    id: 'hewan', habits: ['kucing_diam_diam'],
    options: [{ id: 'kucing_ok', level: 0 }, { id: 'dilarang', level: 2 }],
  },
  {
    id: 'masak', habits: ['masak_di_kamar'],
    options: [{ id: 'bebas', level: 0 }, { id: 'dilarang', level: 1 }],
  },
];

export const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r])) as Record<RuleId, RuleDef>;

export const DEFAULT_RULES: RuleSet = {
  tamu: 'batas_jam', jam_malam: 'tidak', rokok: 'di_luar', hewan: 'dilarang', masak: 'bebas',
};

/** Jumlah tingkat keketatan pada aturan bawaan; pengali calon penghuni = 1 pada nilai ini. */
export const DEFAULT_STRICTNESS = 4;

export function ruleLevel(rules: RuleSet, id: RuleId): 0 | 1 | 2 {
  return RULE_BY_ID[id].options.find((o) => o.id === rules[id])?.level ?? 0;
}

export function totalStrictness(rules: RuleSet): number {
  return RULES.reduce((a, r) => a + ruleLevel(rules, r.id), 0);
}

/** Aturan yang membatasi sebuah kebiasaan, dengan tingkatnya (hanya yang > 0). */
export function rulesAgainst(rules: RuleSet, habit: HabitId): { rule: RuleId; level: 1 | 2 }[] {
  return RULES.filter((r) => r.habits.includes(habit))
    .map((r) => ({ rule: r.id, level: ruleLevel(rules, r.id) }))
    .filter((x): x is { rule: RuleId; level: 1 | 2 } => x.level > 0);
}

/** Pengali kedatangan calon penghuni: aturan longgar menarik lebih banyak, ketat lebih sedikit. */
export function ruleProspectMult(rules: RuleSet): number {
  return Math.min(1.2, Math.max(0.75, 1 - 0.04 * (totalStrictness(rules) - DEFAULT_STRICTNESS)));
}
