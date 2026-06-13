import { calcDamage } from './damage';
import { BattleMove, Combatant, SynergyBundle } from './types';

const emptySynergy: SynergyBundle = {
  typeAttackBonus: {},
  typeDamageTakenBonus: {},
  globalAttackMultiplier: 1,
  globalSpeedMultiplier: 1,
  globalHpMultiplier: 1,
  hpMultipliers: {},
  speedMultipliers: {},
  statMultipliers: {},
  activeSynergies: [],
};

function mkCombatant(
  over: Partial<Combatant['pokemon']> & { level?: number },
): Combatant {
  return {
    pokemon: {
      id: 1,
      name: 'test',
      types: ['Fire'],
      bst: 300,
      stage: 1,
      generation: 1,
      abilities: [],
      stats: { hp: 50, atk: 100, def: 100, spAtk: 100, spDef: 100, speed: 50 },
      ...over,
    },
    level: over.level ?? 50,
    maxHp: 210,
    currentHp: 210,
    moves: [],
    status: null,
    modifiers: { attack: 1, speed: 1 },
  };
}

const move: BattleMove = {
  id: 53,
  name: 'flamethrower',
  power: 90,
  accuracy: 100,
  type: 'Fire',
  damageClass: 'special',
  meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 0 },
};

// Factory para criar RNGs: primeiro valor = crítico (0.99 => sem crit), segundo = variância (0 => 85%)
const mkRng = (...values: number[]) => {
  const v = [...values];
  return () => v.shift() ?? 0;
};

describe('calcDamage', () => {
  it('aplica fórmula base + STAB + efetividade + variância mínima', () => {
    const atk = mkCombatant({ types: ['Fire'] });
    const def = mkCombatant({ types: ['Grass'] });
    // base = ((2*50/5+2)*90*(100/100))/50+2 = 41.6
    // STAB 1.5 => 62.4 | efetividade 2 => 124.8 | sem crit | variância 85% => 106.08
    const r = calcDamage(atk, def, move, emptySynergy, mkRng(0.99, 0));
    expect(r.damage).toBe(106);
    expect(r.crit).toBe(false);
    expect(r.effectiveness).toBe(2);
  });

  it('crítico multiplica por 1.5', () => {
    const atk = mkCombatant({ types: ['Fire'] });
    const def = mkCombatant({ types: ['Grass'] });
    const r = calcDamage(atk, def, move, emptySynergy, mkRng(0, 0));
    expect(r.crit).toBe(true);
    expect(r.damage).toBe(159); // floor(124.8 * 1.5 * 0.85) = floor(159.12)
  });

  it('imunidade zera o dano', () => {
    const atk = mkCombatant({ types: ['Electric'] });
    const def = mkCombatant({ types: ['Ground'] });
    const eMove = { ...move, type: 'Electric' };
    const r = calcDamage(atk, def, eMove, emptySynergy, mkRng(0.99, 0));
    expect(r.damage).toBe(0);
    expect(r.effectiveness).toBe(0);
  });

  it('aplica bônus de sinergia por tipo e modificador de ataque', () => {
    const syn = { ...emptySynergy, typeAttackBonus: { Fire: 1.15 } };
    const atk = mkCombatant({ types: ['Fire'] });
    atk.modifiers.attack = 0.85; // ex.: debuff de assinatura
    const def = mkCombatant({ types: ['Grass'] });
    const r = calcDamage(atk, def, move, syn, mkRng(0.99, 0));
    expect(r.damage).toBe(Math.floor(106.08 * 1.15 * 0.85));
  });

  it('burn corta dano físico pela metade', () => {
    const atk = mkCombatant({ types: ['Fire'] });
    atk.status = { kind: 'burn', counter: 0 };
    const def = mkCombatant({ types: ['Grass'] });
    const phys = { ...move, damageClass: 'physical' as const };
    const r = calcDamage(atk, def, phys, emptySynergy, mkRng(0.99, 0));
    expect(r.damage).toBe(53); // floor(106.08 * 0.5)
  });
});
