import { Injectable, BadRequestException } from '@nestjs/common'
import { DraftSeedService } from '../draft/draft.seed.service'
import rawData from '../data/pokemon.json'
import { mulberry32 } from '../utils/rng'

interface PokemonRecord {
  id: number
  nome: string
  tipo1: string
  tipo2: string | null
  estagio: number
  status_total: number
  geracao: number
}

export interface BattleResult {
  winner: 'player' | 'leader'
  score: string
  eventLog: Array<Record<string, unknown>>
  liderTeam: Array<{ id: number; nome: string }>
}

export interface ResolveOptions {
  seedId: string
  playerPokemonIds: number[]
  jornadaId: number
}

const POKEMON_MAP = new Map<number, PokemonRecord>(
  (rawData as unknown as PokemonRecord[]).map(p => [p.id, p]),
)

const BST_LIDER_POR_JORNADA: Record<number, { min: number; max: number }> = {
  1: { min: 220, max: 380 }, 2: { min: 300, max: 460 },
  3: { min: 380, max: 520 }, 4: { min: 420, max: 560 },
  5: { min: 460, max: 600 }, 6: { min: 490, max: 640 },
  7: { min: 520, max: 660 }, 8: { min: 540, max: 700 },
}

@Injectable()
export class BattleService {
  constructor(private readonly seedService: DraftSeedService) {}

  async resolve(opts: ResolveOptions): Promise<BattleResult> {
    const { seedId, playerPokemonIds, jornadaId } = opts

    const seed = await this.seedService.recuperarSeed(seedId)
    if (!seed) throw new BadRequestException('Seed inválida ou expirada')

    const seedInt = parseInt(seed.replace(/-/g, '').slice(0, 8), 16)
    const rng = mulberry32(seedInt + 1) // +1 para separar do draft RNG

    const playerTeam = playerPokemonIds
      .map(id => POKEMON_MAP.get(id))
      .filter((p): p is PokemonRecord => p !== undefined)

    const { min, max } = BST_LIDER_POR_JORNADA[jornadaId] ?? { min: 300, max: 500 }
    const liderPool = (rawData as unknown as PokemonRecord[]).filter(
      p => p.status_total >= min && p.status_total <= max,
    )
    const liderTeam: PokemonRecord[] = []
    for (let i = 0; i < 6; i++) {
      const idx = Math.floor(rng() * liderPool.length)
      liderTeam.push(liderPool[idx])
    }

    const playerBST = playerTeam.length > 0
      ? playerTeam.reduce((s, p) => s + p.status_total, 0) / playerTeam.length
      : 0
    const liderBST = liderTeam.reduce((s, p) => s + p.status_total, 0) / liderTeam.length

    const variancia = (rng() - 0.5) * 100
    const winner: 'player' | 'leader' = (playerBST + variancia) > liderBST ? 'player' : 'leader'

    const playerVitorias = winner === 'player' ? 4 : Math.floor(rng() * 4)
    const liderVitorias = winner === 'leader' ? 4 : Math.floor(rng() * 4)
    const score = `${playerVitorias}-${liderVitorias}`

    const eventLog: Array<Record<string, unknown>> = [
      { evento: 'início', jornadaId },
      { evento: 'resultado', winner, score },
    ]

    return {
      winner,
      score,
      eventLog,
      liderTeam: liderTeam.map(p => ({ id: p.id, nome: p.nome })),
    }
  }
}
