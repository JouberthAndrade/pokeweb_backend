import { Injectable } from '@nestjs/common';
import rawData from '../data/pokemon.json';
import { MovesService } from '../moves/moves.service';
import { mulberry32 } from '../utils/rng';
import { SignatureConfig } from './engine/signature';
import { resolveSlot } from './engine/slot-battle';
import { bstToLevel, calcMaxHp } from './engine/stats';
import { resolveSynergies } from './engine/synergy';
import {
  Combatant,
  PokemonRecord,
  SlotResult,
  SynergyBundle,
} from './engine/types';

const POKEMON_MAP = new Map<number, PokemonRecord>(
  (rawData as unknown as PokemonRecord[]).map((p) => [p.id, p]),
);

export interface ResolveBattleInput {
  seed: string;
  playerSlots: number[]; // 5 ids na ordem dos slots
  trainerSlots: number[]; // 5 ids na ordem dos slots
  signature: SignatureConfig | null;
}

export interface BattleOutcome {
  result: 'PLAYER_WIN' | 'TRAINER_WIN';
  score: { player: number; trainer: number };
  slots: SlotResult[];
  synergyBundle: SynergyBundle;
}

export function seedToInt(seed: string): number {
  const n = parseInt(seed.replace(/-/g, '').slice(0, 8), 16);
  if (Number.isNaN(n)) throw new Error(`Seed inválida para RNG: ${seed}`);
  return n;
}

@Injectable()
export class BattleResolverService {
  constructor(private readonly moves: MovesService) {}

  async resolveBattle(input: ResolveBattleInput): Promise<BattleOutcome> {
    const rng = mulberry32(seedToInt(input.seed) + 2); // +2: separa do RNG de draft (+0) e geração de time (+1)

    const playerTeam = input.playerSlots.map((id) => this.mustGet(id));
    const trainerTeam = input.trainerSlots.map((id) => this.mustGet(id));
    const synergies = resolveSynergies(playerTeam);

    const slots: SlotResult[] = [];
    let playerScore = 0;

    for (let i = 0; i < 5; i++) {
      const player = await this.buildCombatant(playerTeam[i], synergies);
      const trainer = await this.buildCombatant(trainerTeam[i], null);
      const result = resolveSlot(
        i + 1,
        player,
        trainer,
        synergies,
        input.signature,
        rng,
      );
      slots.push(result);
      if (result.winner === 'player') playerScore += 1;
    }

    const score = { player: playerScore, trainer: 5 - playerScore };
    return {
      result: playerScore >= 3 ? 'PLAYER_WIN' : 'TRAINER_WIN',
      score,
      slots,
      synergyBundle: synergies,
    };
  }

  private mustGet(id: number): PokemonRecord {
    const p = POKEMON_MAP.get(id);
    if (!p) throw new Error(`Pokemon ${id} não existe no dataset`);
    return p;
  }

  // synergies=null para o time do treinador (sinergia é só do draft do jogador)
  // IMPORTANTE: buildCombatant nunca deve consumir rng — a ordem de consumo do stream é parte do contrato de replay (RF-B2).
  private async buildCombatant(
    p: PokemonRecord,
    synergies: SynergyBundle | null,
  ): Promise<Combatant> {
    const statMult = synergies?.statMultipliers[p.id] ?? 1;
    const hpMult =
      (synergies?.globalHpMultiplier ?? 1) *
      (synergies?.hpMultipliers[p.id] ?? 1) *
      statMult;
    const speedMult =
      (synergies?.globalSpeedMultiplier ?? 1) *
      (synergies?.speedMultipliers[p.id] ?? 1) *
      statMult;

    const maxHp = calcMaxHp(p.stats.hp, hpMult);
    return {
      pokemon: p,
      level: bstToLevel(p.bst),
      maxHp,
      currentHp: maxHp,
      moves: await this.moves.getBattleMoves(p.id, p.types),
      status: null,
      modifiers: { attack: statMult, speed: speedMult },
    };
  }
}
