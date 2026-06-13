import { Injectable } from '@nestjs/common';

export interface RawPokemonMoveRef {
  move: { name: string; url: string };
  version_group_details: Array<{
    level_learned_at: number;
    move_learn_method: { name: string };
  }>;
}

export interface RawMoveDetail {
  id: number;
  name: string;
  power: number | null;
  accuracy: number | null;
  type: { name: string };
  damage_class: { name: string };
  meta: {
    ailment: { name: string } | null;
    ailment_chance: number;
    crit_rate: number;
    drain: number;
  } | null;
}

@Injectable()
export class PokeapiClient {
  private readonly base = 'https://pokeapi.co/api/v2';

  async getPokemonMoves(pokemonId: number): Promise<RawPokemonMoveRef[]> {
    const res = await fetch(`${this.base}/pokemon/${pokemonId}`);
    if (!res.ok) throw new Error(`PokeAPI pokemon/${pokemonId}: ${res.status}`);
    const data = (await res.json()) as { moves: RawPokemonMoveRef[] };
    return data.moves;
  }

  async getMoveDetail(nameOrId: string): Promise<RawMoveDetail> {
    const res = await fetch(`${this.base}/move/${nameOrId}`);
    if (!res.ok) throw new Error(`PokeAPI move/${nameOrId}: ${res.status}`);
    return (await res.json()) as RawMoveDetail;
  }
}
