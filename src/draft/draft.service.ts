import { Injectable, BadRequestException } from '@nestjs/common'
import { DraftSeedService } from './draft.seed.service'
import * as rawData from '../data/pokemon.json'
import { mulberry32 } from '../utils/rng'

export interface PokemonRecord {
  id: number
  nome: string
  geracao: number
  tipo1: string
  tipo2: string | null
  estagio: number
  status_total: number
}

interface BuildPoolOptions {
  seedId: string
  jornadaId: number
  tipoBanido?: string
  indicesTravados?: number[]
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
}

const PESOS: Record<number, number> = { 1: 50, 2: 35, 3: 15 }

const POKEMON_DATA = rawData as unknown as PokemonRecord[]

@Injectable()
export class DraftService {
  constructor(private readonly seedService: DraftSeedService) {}

  async buildPool(opts: BuildPoolOptions): Promise<{ cards: PokemonRecord[] }> {
    const { seedId, jornadaId, tipoBanido, indicesTravados = [] } = opts

    const seed = await this.seedService.recuperarSeed(seedId)
    if (!seed) throw new BadRequestException('Seed inválida ou expirada')

    const seedInt = parseInt(seed.replace(/-/g, '').slice(0, 8), 16)
    const rng = mulberry32(seedInt)

    const range = BST_POR_JORNADA[jornadaId] ?? { min: 300, max: 600 }
    const pool = POKEMON_DATA.filter(
      (p) =>
        p.status_total >= range.min &&
        p.status_total <= range.max &&
        (!tipoBanido || (p.tipo1 !== tipoBanido && p.tipo2 !== tipoBanido)),
    )

    const cards: PokemonRecord[] = []
    for (let i = 0; i < 3; i++) {
      if (indicesTravados.includes(i) && cards[i] !== undefined) continue
      const total = pool.reduce((acc, p) => acc + (PESOS[p.estagio] ?? 35), 0)
      let rand = rng() * total
      let chosen: PokemonRecord | undefined
      for (const pokemon of pool) {
        rand -= PESOS[pokemon.estagio] ?? 35
        if (rand <= 0) {
          chosen = pokemon
          break
        }
      }
      if (chosen !== undefined) cards.push(chosen)
    }

    return { cards }
  }
}
