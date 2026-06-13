import { BattleResolverService } from './battle-resolver.service';
import { MovesService } from '../moves/moves.service';
import { BattleMove } from './engine/types';

const stubMove: BattleMove = {
  id: 1,
  name: 'tackle',
  power: 60,
  accuracy: 100,
  type: 'Normal',
  damageClass: 'physical',
  meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 0 },
};

describe('BattleResolverService', () => {
  const movesStub = {
    getBattleMoves: jest.fn().mockResolvedValue([stubMove]),
  } as unknown as MovesService;

  const svc = new BattleResolverService(movesStub);

  // ids reais do pokemon.json
  const playerIds = [1, 4, 7, 10, 13];
  const trainerIds = [2, 5, 8, 11, 14];

  it('resolve 5 slots e declara vencedor sem empate', async () => {
    const r = await svc.resolveBattle({
      seed: 'a1b2c3d4-0000-0000-0000-000000000000',
      playerSlots: playerIds,
      trainerSlots: trainerIds,
      signature: null,
    });
    expect(r.slots).toHaveLength(5);
    expect(r.score.player + r.score.trainer).toBe(5);
    expect(['PLAYER_WIN', 'TRAINER_WIN']).toContain(r.result);
    expect(r.synergyBundle.activeSynergies).toBeDefined();
  });

  it('é 100% determinístico para a mesma seed (RF-B2)', async () => {
    const input = {
      seed: 'deadbeef-0000-0000-0000-000000000000',
      playerSlots: playerIds,
      trainerSlots: trainerIds,
      signature: null,
    };
    const a = await svc.resolveBattle(input);
    const b = await svc.resolveBattle(input);
    expect(a).toEqual(b);
  });

  it('seeds diferentes podem gerar logs diferentes', async () => {
    const base = {
      playerSlots: playerIds,
      trainerSlots: trainerIds,
      signature: null,
    };
    const a = await svc.resolveBattle({
      ...base,
      seed: '11111111-0000-0000-0000-000000000000',
    });
    const b = await svc.resolveBattle({
      ...base,
      seed: '22222222-0000-0000-0000-000000000000',
    });
    expect(JSON.stringify(a.slots)).not.toEqual(JSON.stringify(b.slots));
  });

  it('rejeita seed inválida', async () => {
    await expect(
      svc.resolveBattle({
        seed: 'zzzz',
        playerSlots: playerIds,
        trainerSlots: trainerIds,
        signature: null,
      }),
    ).rejects.toThrow('Seed inválida');
  });
});
