import { applySignature, SignatureConfig } from './signature';
import { Combatant } from './types';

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

describe('applySignature', () => {
  it('SLOT_DEBUFF reduz atributo do jogador nos slots afetados', () => {
    const sig: SignatureConfig = {
      type: 'SLOT_DEBUFF',
      params: { affectedSlots: [2, 4], stat: 'attack', value: 0.85 },
    };
    const player = mk();
    applySignature(sig, 2, player, mk());
    expect(player.modifiers.attack).toBeCloseTo(0.85);

    const player2 = mk();
    applySignature(sig, 3, player2, mk());
    expect(player2.modifiers.attack).toBe(1);
  });

  it('TRAINER_HP_BOOST aumenta HP do treinador (Brock-like)', () => {
    const sig: SignatureConfig = {
      type: 'TRAINER_HP_BOOST',
      params: { value: 1.25 },
    };
    const trainer = mk();
    applySignature(sig, 1, mk(), trainer);
    expect(trainer.maxHp).toBe(262); // floor(210*1.25)
    expect(trainer.currentHp).toBe(262);
  });

  it('TRAINER_SPEED_LOCK trava speed do treinador em 1', () => {
    const sig: SignatureConfig = { type: 'TRAINER_SPEED_LOCK', params: {} };
    const trainer = mk(120);
    applySignature(sig, 1, mk(), trainer);
    expect(trainer.pokemon.stats.speed).toBe(1);
  });

  it('null não altera nada', () => {
    const player = mk();
    applySignature(null, 1, player, mk());
    expect(player.modifiers.attack).toBe(1);
  });
});
