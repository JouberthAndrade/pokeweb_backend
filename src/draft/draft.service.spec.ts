import { DraftService } from './draft.service';
import { DraftSeedService } from './draft.seed.service';

describe('DraftService.buildPool — determinismo por rodada', () => {
  const SEED = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  function makeService(): DraftService {
    const seedService = {
      recuperarSeed: jest.fn().mockResolvedValue(SEED),
    } as unknown as DraftSeedService;
    return new DraftService(seedService);
  }

  it('mesma (seed, rodada) produz as mesmas cartas', async () => {
    const a = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 });
    const b = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 });
    expect(a.cards.map(c => c.id)).toEqual(b.cards.map(c => c.id));
  });

  it('rodadas diferentes produzem cartas diferentes', async () => {
    const r1 = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 });
    const r2 = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 2 });
    expect(r1.cards.map(c => c.id)).not.toEqual(r2.cards.map(c => c.id));
  });

  it('reroll na mesma rodada produz cartas diferentes', async () => {
    const r0 = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 });
    const r1 = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1, reroll: 1 });
    expect(r1.cards.map(c => c.id)).not.toEqual(r0.cards.map(c => c.id));
  });

  it('reroll=0 é idêntico à rodada sem reroll (determinismo preservado)', async () => {
    const semReroll = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 });
    const reroll0 = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1, reroll: 0 });
    expect(reroll0.cards.map(c => c.id)).toEqual(semReroll.cards.map(c => c.id));
  });

  it('mesmo reroll reproduz a mesma mão (determinismo)', async () => {
    const a = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1, reroll: 3 });
    const b = await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1, reroll: 3 });
    expect(a.cards.map(c => c.id)).toEqual(b.cards.map(c => c.id));
  });

  it('reroll preserva a carta travada', async () => {
    const first = (await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 })).cards[0].id;
    const result = await makeService().buildPool({
      seedId: 's',
      jornadaId: 1,
      rodada: 1,
      reroll: 2,
      indicesTravados: [0],
      playerLockedIds: [first],
    });
    expect(result.cards[0].id).toBe(first);
  });

  it('slot travado é preservado na rodada seguinte', async () => {
    const first = (await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 })).cards[0].id;
    const result = await makeService().buildPool({
      seedId: 's',
      jornadaId: 1,
      rodada: 2,
      indicesTravados: [0],
      playerLockedIds: [first],
    });
    expect(result.cards[0].id).toBe(first);
  });

  it('playerLockedIds vazio com slot travado não lança erro e retorna 3 cartas', async () => {
    const result = await makeService().buildPool({
      seedId: 's',
      jornadaId: 1,
      rodada: 1,
      indicesTravados: [0],
      playerLockedIds: [],
    });
    expect(result.cards.length).toBe(3);
  });

  it('nunca repete um Pokémon na mesma mão (incl. carta travada)', async () => {
    // Trava o id do slot 0 e confirma que ele não reaparece nos slots sorteados.
    const first = (await makeService().buildPool({ seedId: 's', jornadaId: 1, rodada: 1 })).cards[0].id;
    for (let rodada = 1; rodada <= 5; rodada++) {
      const { cards } = await makeService().buildPool({
        seedId: 's',
        jornadaId: 1,
        rodada,
        indicesTravados: [0],
        playerLockedIds: [first],
      });
      const ids = cards.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length); // sem duplicatas
    }
  });
});
