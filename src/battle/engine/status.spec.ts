import {
  tryInflictStatus,
  canAct,
  effectiveSpeed,
  tickEndOfRound,
} from './status';
import { BattleMove, Combatant } from './types';

function mk(speed = 100): Combatant {
  return {
    pokemon: {
      id: 1,
      name: 't',
      types: ['Normal'],
      bst: 300,
      stage: 1,
      generation: 1,
      abilities: [],
      stats: { hp: 50, atk: 80, def: 80, spAtk: 80, spDef: 80, speed },
    },
    level: 50,
    maxHp: 210,
    currentHp: 210,
    moves: [],
    status: null,
    modifiers: { attack: 1, speed: 1 },
  };
}

const mkMove = (ailment: string, chance: number): BattleMove => ({
  id: 1,
  name: 'm',
  power: 40,
  accuracy: 100,
  type: 'Normal',
  damageClass: 'physical',
  meta: { ailment, ailmentChance: chance, critRate: 0, drain: 0 },
});

describe('status', () => {
  it('inflige status quando rng < chance e alvo está limpo', () => {
    const target = mk();
    const inflicted = tryInflictStatus(
      target,
      mkMove('paralysis', 30),
      () => 0.1,
    );
    expect(inflicted).toBe('paralysis');
    expect(target.status).toEqual({ kind: 'paralysis', counter: 0 });
  });

  it('não sobrescreve status existente', () => {
    const target = mk();
    target.status = { kind: 'burn', counter: 0 };
    expect(
      tryInflictStatus(target, mkMove('paralysis', 100), () => 0),
    ).toBeNull();
    expect(target.status.kind).toBe('burn');
  });

  it('sono usa rng para 1–3 rodadas e bloqueia ação', () => {
    const target = mk();
    tryInflictStatus(target, mkMove('sleep', 100), () => 0.99); // floor(0.99*3)+1 = 3
    expect(target.status).toEqual({ kind: 'sleep', counter: 3 });
    expect(canAct(target, () => 0.9)).toBe(false);
    expect(target.status?.counter).toBe(2);
  });

  it('freeze descongela com 20% de chance', () => {
    const target = mk();
    target.status = { kind: 'freeze', counter: 0 };
    expect(canAct(target, () => 0.5)).toBe(false); // 0.5 >= 0.2 → segue congelado
    expect(canAct(target, () => 0.1)).toBe(true); // 0.1 < 0.2 → descongela
    expect(target.status).toBeNull();
  });

  it('paralisia reduz speed em 50%', () => {
    const target = mk(100);
    expect(effectiveSpeed(target)).toBe(100);
    target.status = { kind: 'paralysis', counter: 0 };
    expect(effectiveSpeed(target)).toBe(50);
  });

  it('burn tira 1/8 do HP máx por rodada; veneno acumula', () => {
    const burned = mk();
    burned.status = { kind: 'burn', counter: 0 };
    expect(tickEndOfRound(burned)).toBe(26); // floor(210/8)
    expect(burned.currentHp).toBe(184);

    const poisoned = mk();
    poisoned.status = { kind: 'poison', counter: 0 };
    expect(tickEndOfRound(poisoned)).toBe(26); // 1º tick: 1/8
    expect(tickEndOfRound(poisoned)).toBe(52); // 2º tick: 2/8
  });
});
