import { selectBattleMoves, toBattleMove } from './move-selector';
import { RawMoveDetail } from './pokeapi.client';

const raw = (over: Partial<RawMoveDetail>): RawMoveDetail => ({
  id: 1,
  name: 'm',
  power: 40,
  accuracy: 100,
  type: { name: 'normal' },
  damage_class: { name: 'physical' },
  meta: {
    ailment: { name: 'none' },
    ailment_chance: 0,
    crit_rate: 0,
    drain: 0,
  },
  ...over,
});

describe('selectBattleMoves (doc técnico §3.3)', () => {
  it('prioriza STAB, depois power, depois accuracy; máx 4', () => {
    const details = [
      raw({ id: 1, name: 'tackle', power: 40 }),
      raw({ id: 2, name: 'ember', power: 40, type: { name: 'fire' } }),
      raw({ id: 3, name: 'flamethrower', power: 90, type: { name: 'fire' } }),
      raw({
        id: 4,
        name: 'fire-blast',
        power: 110,
        accuracy: 85,
        type: { name: 'fire' },
      }),
      raw({ id: 5, name: 'slam', power: 80, accuracy: 75 }),
      raw({
        id: 6,
        name: 'growl',
        power: null,
        damage_class: { name: 'status' },
      }),
    ];
    const moves = selectBattleMoves(details, ['Fire']);
    expect(moves).toHaveLength(4);
    expect(moves[0].name).toBe('fire-blast'); // STAB + maior power
    expect(moves[1].name).toBe('flamethrower');
    expect(moves[2].name).toBe('ember');
    expect(moves[3].name).toBe('slam'); // não-STAB de maior power
  });

  it('completa com moves de status se faltarem de dano', () => {
    const details = [
      raw({ id: 1, name: 'tackle', power: 40 }),
      raw({
        id: 6,
        name: 'thunder-wave',
        power: null,
        damage_class: { name: 'status' },
        meta: {
          ailment: { name: 'paralysis' },
          ailment_chance: 0,
          crit_rate: 0,
          drain: 0,
        },
      }),
    ];
    const moves = selectBattleMoves(details, ['Normal']);
    expect(moves.map((m) => m.name)).toEqual(['tackle', 'thunder-wave']);
  });

  it('normaliza: capitaliza tipo, ailment none vira null, power null vira 0', () => {
    const m = toBattleMove(raw({ power: null, type: { name: 'fire' } }));
    expect(m.power).toBe(0);
    expect(m.type).toBe('Fire');
    expect(m.meta.ailment).toBeNull();
  });
});
