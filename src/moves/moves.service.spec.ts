import { MovesService } from './moves.service';
import { PokeapiClient } from './pokeapi.client';
import { PrismaService } from '../prisma/prisma.service';

describe('MovesService', () => {
  const cached = [
    {
      id: 1,
      name: 'tackle',
      power: 40,
      accuracy: 100,
      type: 'Normal',
      damageClass: 'physical',
      meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 0 },
    },
  ];

  function build(prismaFound: unknown) {
    const prisma = {
      pokemonBattleMoves: {
        findUnique: jest.fn().mockResolvedValue(prismaFound),
        upsert: jest.fn().mockResolvedValue(undefined),
      },
    } as unknown as PrismaService;
    const client = {
      getPokemonMoves: jest.fn().mockResolvedValue([
        {
          move: { name: 'tackle', url: '' },
          version_group_details: [
            { level_learned_at: 1, move_learn_method: { name: 'level-up' } },
          ],
        },
        {
          move: { name: 'hyper-beam', url: '' },
          version_group_details: [
            { level_learned_at: 0, move_learn_method: { name: 'machine' } },
          ],
        },
      ]),
      getMoveDetail: jest.fn().mockResolvedValue({
        id: 1,
        name: 'tackle',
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
      }),
    } as unknown as PokeapiClient;
    return { svc: new MovesService(prisma, client), prisma, client };
  }

  it('L3: devolve do Prisma sem chamar a PokéAPI', async () => {
    const { svc, client } = build({ pokemonId: 25, moves: cached });
    const moves = await svc.getBattleMoves(25, ['Electric']);
    expect(moves).toEqual(cached);
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const getPokemonMoves = client.getPokemonMoves as jest.Mock;
    expect(getPokemonMoves).not.toHaveBeenCalled();
  });

  it('L1: segunda chamada não vai ao Prisma', async () => {
    const { svc, prisma } = build({ pokemonId: 25, moves: cached });
    await svc.getBattleMoves(25, ['Electric']);
    await svc.getBattleMoves(25, ['Electric']);
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const findUnique = prisma.pokemonBattleMoves.findUnique as jest.Mock;
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('cache miss: busca na PokéAPI só moves de level-up e persiste', async () => {
    const { svc, prisma, client } = build(null);
    const moves = await svc.getBattleMoves(25, ['Electric']);
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const getMoveDetail = client.getMoveDetail as jest.Mock;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const upsert = prisma.pokemonBattleMoves.upsert as jest.Mock;
    expect(getMoveDetail).toHaveBeenCalledWith('tackle');
    expect(getMoveDetail).not.toHaveBeenCalledWith('hyper-beam');
    expect(upsert).toHaveBeenCalled();
    expect(moves[0].name).toBe('tackle');
    expect(moves[0].type).toBe('Normal'); // capitalizado pelo adaptador
  });
});
