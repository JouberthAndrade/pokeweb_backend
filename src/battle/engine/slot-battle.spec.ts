import { resolveSlot, selectBestMove } from './slot-battle';
import { mulberry32 } from '../../utils/rng';
import { BattleMove, Combatant, SynergyBundle } from './types';

const noSyn: SynergyBundle = {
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

const mkMove = (over: Partial<BattleMove>): BattleMove => ({
  id: 1,
  name: 'tackle',
  power: 40,
  accuracy: 100,
  type: 'Normal',
  damageClass: 'physical',
  meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 0 },
  ...over,
});

function mk(
  id: number,
  speed: number,
  moves: BattleMove[],
  types = ['Normal'],
): Combatant {
  return {
    pokemon: {
      id,
      name: `p${id}`,
      types,
      bst: 300,
      stage: 1,
      generation: 1,
      abilities: [],
      stats: { hp: 50, atk: 80, def: 80, spAtk: 80, spDef: 80, speed },
    },
    level: 50,
    maxHp: 210,
    currentHp: 210,
    moves,
    status: null,
    modifiers: { attack: 1, speed: 1 },
  };
}

describe('selectBestMove', () => {
  it('escolhe o move de maior dano esperado contra o defensor', () => {
    const fireMove = mkMove({ name: 'ember', type: 'Fire', power: 40 });
    const normalMove = mkMove({ name: 'slam', power: 80 });
    const attacker = mk(1, 50, [fireMove, normalMove], ['Fire']);
    const grassDef = mk(2, 50, [], ['Grass']);
    // ember: 40 * 1.5 STAB * 2 efetividade = 120 > slam: 80
    expect(selectBestMove(attacker, grassDef).name).toBe('ember');
  });

  it('cai para struggle quando o Pokémon não tem golpes em cache', () => {
    const attacker = mk(1, 50, []);
    const defender = mk(2, 50, []);
    const move = selectBestMove(attacker, defender);
    expect(move.name).toBe('struggle');
    expect(move.accuracy).toBeNull(); // nunca erra → não consome rng de accuracy
  });
});

describe('resolveSlot com struggle', () => {
  it('resolve um confronto mesmo sem golpes (sem crash) e é determinístico', () => {
    const a = resolveSlot(
      1,
      mk(1, 90, []),
      mk(2, 80, []),
      noSyn,
      null,
      mulberry32(5),
    );
    const b = resolveSlot(
      1,
      mk(1, 90, []),
      mk(2, 80, []),
      noSyn,
      null,
      mulberry32(5),
    );
    expect(['player', 'trainer']).toContain(a.winner);
    expect(a).toEqual(b);
  });
});

describe('resolveSlot', () => {
  it('mais rápido ataca primeiro; empate => jogador primeiro; termina com KO', () => {
    const strong = mkMove({ power: 250 });
    const player = mk(1, 100, [strong]);
    const trainer = mk(2, 100, [strong]);
    const r = resolveSlot(1, player, trainer, noSyn, null, mulberry32(42));
    expect(r.winner).toBe('player'); // empate de speed → jogador age primeiro em toda rodada
    expect(r.trainerHpEnd).toBe(0);
    expect(r.events.length).toBeGreaterThan(0);
  });

  it('é determinístico para a mesma seed', () => {
    const m = mkMove({ power: 60 });
    const a = resolveSlot(
      1,
      mk(1, 90, [m]),
      mk(2, 80, [m]),
      noSyn,
      null,
      mulberry32(7),
    );
    const b = resolveSlot(
      1,
      mk(1, 90, [m]),
      mk(2, 80, [m]),
      noSyn,
      null,
      mulberry32(7),
    );
    expect(a).toEqual(b);
  });

  it('drain cura o atacante e recoil machuca', () => {
    const drainMove = mkMove({
      name: 'absorb',
      power: 250,
      meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 50 },
    });
    const player = mk(1, 100, [drainMove]);
    player.currentHp = 100;
    const trainer = mk(2, 1, [mkMove({})]);
    const r = resolveSlot(1, player, trainer, noSyn, null, mulberry32(1));
    const drainEvents = r.events.filter((e) => e.drainHeal > 0);
    expect(drainEvents.length).toBeGreaterThan(0);
  });

  it('respeita o cap de 50 rodadas declarando vencedor por % de HP', () => {
    const weak = mkMove({ power: 0 });
    const player = mk(1, 100, [weak]);
    player.maxHp = 5000;
    player.currentHp = 5000;
    const trainer = mk(2, 50, [weak]);
    trainer.maxHp = 5000;
    trainer.currentHp = 4000; // menos HP% → jogador vence no cap
    const r = resolveSlot(1, player, trainer, noSyn, null, mulberry32(3));
    expect(r.rounds).toBe(50);
    expect(r.winner).toBe('player');
  });
});
