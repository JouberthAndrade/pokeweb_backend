import { Injectable, BadRequestException } from '@nestjs/common';
import { DraftSeedService } from './draft.seed.service';
import * as rawData from '../data/pokemon.json';
import { mulberry32 } from '../utils/rng';

export interface PokemonRecord {
  id: number;
  name: string;
  types: string[];
  stats: {
    hp: number;
    atk: number;
    def: number;
    spAtk: number;
    spDef: number;
    speed: number;
  };
  bst: number;
  stage: number;
  generation: number;
  abilities: string[];
}

interface BuildPoolOptions {
  seedId: string;
  jornadaId: number;
  rodada: number;
  tipoBanido?: string;
  indicesTravados?: number[];
  playerLockedIds?: number[];
  // Contador de rerolls da MESMA rodada. Cada valor produz uma mão diferente,
  // mantendo determinismo (mesma seed+rodada+reroll → mesmas cartas). reroll=0
  // (padrão) preserva o resultado original da rodada.
  reroll?: number;
}

const BST_POR_JORNADA: Record<number, { min: number; max: number }> = {
  1: { min: 200, max: 400 },
  2: { min: 300, max: 500 },
  3: { min: 350, max: 520 },
  4: { min: 400, max: 560 },
  5: { min: 430, max: 600 },
  6: { min: 460, max: 620 },
  7: { min: 490, max: 650 },
  8: { min: 500, max: 680 },
};

const PESOS: Record<number, number> = { 1: 50, 2: 35, 3: 15 };

const POKEMON_DATA: PokemonRecord[] = (() => {
  const raw = rawData as unknown as PokemonRecord[] | { default: PokemonRecord[] };
  return Array.isArray(raw) ? raw : raw.default;
})();

@Injectable()
export class DraftService {
  constructor(private readonly seedService: DraftSeedService) {}

  async buildPool(opts: BuildPoolOptions): Promise<{ cards: PokemonRecord[] }> {
    const { seedId, jornadaId, rodada, tipoBanido, indicesTravados = [], playerLockedIds = [], reroll = 0 } = opts;

    const seed = await this.seedService.recuperarSeed(seedId);
    if (!seed) throw new BadRequestException('Seed inválida ou expirada');

    const base = parseInt(seed.replace(/-/g, '').slice(0, 8), 16);
    // O termo de reroll usa a constante de Knuth (golden ratio) para espalhar o
    // nonce pelo espaço de 32 bits; reroll=0 colapsa para a fórmula original.
    const seedInt = (base * 31 + rodada + reroll * 0x9e3779b1) >>> 0;
    const rng = mulberry32(seedInt);

    const range = BST_POR_JORNADA[jornadaId] ?? { min: 300, max: 600 };
    const pool = POKEMON_DATA.filter(
      (p) =>
        p.bst >= range.min &&
        p.bst <= range.max &&
        (!tipoBanido || !p.types.includes(tipoBanido)),
    );

    const cards: PokemonRecord[] = [];
    // Ids já presentes na mão (travados + já sorteados) — evita carta duplicada,
    // que faria o time final ter ids repetidos e o backend rejeitar a sessão.
    const usados = new Set<number>();
    for (let i = 0; i < 3; i++) {
      // `indicesTravados` and `playerLockedIds` are positionally aligned by the caller:
      // indicesTravados[n] names a slot index; playerLockedIds[slotIndex] holds the locked id
      // for that slot. A missing playerLockedIds[i] (undefined) safely falls through to a
      // fresh weighted pick, so callers need not fill every position.
      if (indicesTravados.includes(i) && playerLockedIds[i] !== undefined) {
        const travado = POKEMON_DATA.find((p) => p.id === playerLockedIds[i]);
        if (travado) {
          cards.push(travado);
          usados.add(travado.id);
          continue;
        }
      }
      const candidatos = pool.filter((p) => !usados.has(p.id));
      if (candidatos.length === 0) {
        throw new BadRequestException(
          'Pool insuficiente para montar a rodada (ajuste BST/tipo banido)',
        );
      }
      const total = candidatos.reduce((acc, p) => acc + (PESOS[p.stage] ?? 35), 0);
      let rand = rng() * total;
      // fallback para a última carta cobre erros de arredondamento de ponto flutuante
      let chosen: PokemonRecord = candidatos[candidatos.length - 1];
      for (const pokemon of candidatos) {
        rand -= PESOS[pokemon.stage] ?? 35;
        if (rand <= 0) {
          chosen = pokemon;
          break;
        }
      }
      cards.push(chosen);
      usados.add(chosen.id);
    }

    return { cards };
  }
}
