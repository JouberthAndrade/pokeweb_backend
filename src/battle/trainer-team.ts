import rawData from '../data/pokemon.json';
import { LEGENDARY_IDS } from './engine/legendary';
import { PokemonRecord, Rng } from './engine/types';

const ALL = rawData as unknown as PokemonRecord[];

// BST ranges dos treinadores por liga (doc técnico §01, normalizado para 4 ligas)
export const TRAINER_BST_BY_LEAGUE: Record<
  number,
  { min: number; max: number }
> = {
  1: { min: 280, max: 380 },
  2: { min: 340, max: 440 },
  3: { min: 400, max: 500 },
  4: { min: 460, max: 540 },
};

export const TEAM_SIZE = 5;

// PRD §3.2: o piso efetivo sobe meio terço do range por fase (1=oitavas..3=semifinal).
export function generateTrainerTeam(
  leagueId: number,
  stage: number,
  rng: Rng,
): PokemonRecord[] {
  const range = TRAINER_BST_BY_LEAGUE[leagueId];
  if (!range) throw new Error(`Liga desconhecida: ${leagueId}`);

  const effMin =
    range.min + Math.floor(((range.max - range.min) / 3) * (stage - 1) * 0.5);
  const pool = ALL.filter(
    (p) => p.bst >= effMin && p.bst <= range.max && !LEGENDARY_IDS.has(p.id),
  );
  if (pool.length < TEAM_SIZE)
    throw new Error(`Pool insuficiente: liga ${leagueId} fase ${stage}`);

  // Fisher-Yates parcial com RNG injetado — determinístico por seed
  const copy = [...pool];
  for (let i = 0; i < TEAM_SIZE; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, TEAM_SIZE);
}
