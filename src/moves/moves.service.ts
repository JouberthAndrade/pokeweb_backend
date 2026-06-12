import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BattleMove } from '../battle/engine/types';
import { PrismaService } from '../prisma/prisma.service';
import { selectBattleMoves } from './move-selector';
import { PokeapiClient } from './pokeapi.client';

@Injectable()
export class MovesService {
  private readonly l1 = new Map<number, BattleMove[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: PokeapiClient,
  ) {}

  // WARN: sem dedupe de chamadas em voo — misses concorrentes do mesmo id duplicam fetch/upsert.
  // Seguro no uso atual (warm-up sequencial + resolução que monta combatentes em série).
  // L1 (memória) → L3 (Prisma) → PokéAPI (persiste no caminho de volta)
  async getBattleMoves(
    pokemonId: number,
    pokemonTypes: string[],
  ): Promise<BattleMove[]> {
    const memo = this.l1.get(pokemonId);
    if (memo) return memo;

    const row = await this.prisma.pokemonBattleMoves.findUnique({
      where: { pokemonId },
    });
    if (row) {
      const moves = row.moves as unknown as BattleMove[];
      this.l1.set(pokemonId, moves);
      return moves;
    }

    const refs = await this.client.getPokemonMoves(pokemonId);
    const levelUp = refs.filter((r) =>
      r.version_group_details.some(
        (v) => v.move_learn_method.name === 'level-up',
      ),
    );
    const details = await Promise.all(
      levelUp.map((r) => this.client.getMoveDetail(r.move.name)),
    );
    const moves = selectBattleMoves(details, pokemonTypes);

    await this.prisma.pokemonBattleMoves.upsert({
      where: { pokemonId },
      create: { pokemonId, moves: moves as unknown as Prisma.InputJsonValue },
      update: {
        moves: moves as unknown as Prisma.InputJsonValue,
        cachedAt: new Date(),
      },
    });
    this.l1.set(pokemonId, moves);
    return moves;
  }
}
