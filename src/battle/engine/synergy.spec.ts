import { resolveSynergies } from './synergy';
import { PokemonRecord } from './types';

function mk(id: number, over: Partial<PokemonRecord> = {}): PokemonRecord {
  return {
    id,
    name: `p${id}`,
    types: ['Normal'],
    bst: 300,
    stage: 1,
    generation: 1,
    abilities: [],
    stats: { hp: 50, atk: 80, def: 80, spAtk: 80, spDef: 80, speed: 80 },
    ...over,
  };
}

describe('resolveSynergies', () => {
  it('SYN_001 Trio de Tipo: 3+ do mesmo tipo => +15% dano do tipo', () => {
    const team = [
      mk(1, { types: ['Fire'] }),
      mk(2, { types: ['Fire'] }),
      mk(3, { types: ['Fire'] }),
      mk(4, { types: ['Water'], generation: 2 }),
      mk(5, { types: ['Grass'], generation: 3 }),
    ];
    const b = resolveSynergies(team);
    expect(b.typeAttackBonus['Fire']).toBeCloseTo(1.15);
    expect(b.activeSynergies).toContain('TRIO_TIPO:Fire');
  });

  it('SYN_002 Time Puro: 5 do mesmo tipo => +25% dano e +50% dano sofrido do tipo', () => {
    const team = [1, 2, 3, 4, 5].map((i) =>
      mk(i, { types: ['Water'], generation: i }),
    );
    const b = resolveSynergies(team);
    expect(b.typeAttackBonus['Water']).toBeCloseTo(1.25);
    expect(b.typeDamageTakenBonus['Water']).toBeCloseTo(1.5);
    expect(b.activeSynergies).toContain('TIME_PURO:Water');
    expect(b.activeSynergies).not.toContain('TRIO_TIPO:Water'); // puro substitui trio
  });

  it('SYN_003/004 geração: 2+ => +10% speed; 4+ => +20% speed e +10% HP', () => {
    const dupla = [
      mk(1),
      mk(2),
      mk(3, { generation: 2 }),
      mk(4, { generation: 3 }),
      mk(5, { generation: 4 }),
    ];
    expect(resolveSynergies(dupla).globalSpeedMultiplier).toBeCloseTo(1.1);

    const bloco = [mk(1), mk(2), mk(3), mk(4), mk(5, { generation: 2 })];
    const b = resolveSynergies(bloco);
    expect(b.globalSpeedMultiplier).toBeCloseTo(1.2);
    expect(b.globalHpMultiplier).toBeCloseTo(1.1);
  });

  it('SYN_005 Linha Completa: estágios 1+2+3 da mesma linha', () => {
    // Convenção: linha evolutiva = ids consecutivos com stage 1,2,3 (ex.: 1,2,3 = bulbasaur line)
    const team = [
      mk(1, { stage: 1 }),
      mk(2, { stage: 2 }),
      mk(3, { stage: 3 }),
      mk(10, { generation: 2 }),
      mk(20, { generation: 3 }),
    ];
    const b = resolveSynergies(team);
    expect(b.hpMultipliers[3]).toBeCloseTo(1.2); // estágio 3: +20% HP
    expect(b.speedMultipliers[1]).toBeCloseTo(1.3); // estágio 1: +30% speed
    expect(b.activeSynergies).toContain('LINHA_COMPLETA:1');
  });

  it('SYN_006 Diversidade Total: 5 tipos primários diferentes => +5% ataque global', () => {
    const team = [
      mk(1, { types: ['Fire'] }),
      mk(2, { types: ['Water'], generation: 2 }),
      mk(3, { types: ['Grass'], generation: 3 }),
      mk(4, { types: ['Electric'], generation: 4 }),
      mk(5, { types: ['Rock'], generation: 5 }),
    ];
    const b = resolveSynergies(team);
    expect(b.globalAttackMultiplier).toBeCloseTo(1.05);
    expect(b.activeSynergies).toContain('DIVERSIDADE_TOTAL');
  });

  it('SYN_007 Lendário Solitário: 1 lendário + 4 comuns', () => {
    const team = [
      mk(150, { bst: 680 }),
      mk(2, { generation: 2 }),
      mk(3, { generation: 3 }),
      mk(4, { generation: 4 }),
      mk(5, { generation: 5 }),
    ];
    const b = resolveSynergies(team);
    expect(b.hpMultipliers[150]).toBeCloseTo(1.15);
    expect(b.statMultipliers[150]).toBeCloseTo(1.1);
    expect(b.activeSynergies).toContain('LENDARIO_SOLITARIO:150');
  });

  it('time sem padrões não ativa nada', () => {
    const team = [
      mk(1, { types: ['Fire'] }),
      mk(7, { types: ['Water'], generation: 2 }),
      mk(13, { types: ['Bug'], generation: 3 }),
      mk(19, { types: ['Normal'], generation: 4 }),
      mk(25, { types: ['Fire'], generation: 5 }),
    ];
    const b = resolveSynergies(team);
    expect(b.activeSynergies).toEqual([]);
  });
});
