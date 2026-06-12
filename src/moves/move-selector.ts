import { BattleMove, DamageClass } from '../battle/engine/types';
import { RawMoveDetail } from './pokeapi.client';

const KNOWN_AILMENTS = new Set<string>([
  'paralysis',
  'burn',
  'sleep',
  'freeze',
  'poison',
]);

// PokéAPI usa tipos minúsculos ('fire'); o motor usa Capitalizado ('Fire', igual ao pokemon.json)
function capitalizeType(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function toBattleMove(d: RawMoveDetail): BattleMove {
  const ailmentName = d.meta?.ailment?.name ?? null;
  return {
    id: d.id,
    name: d.name,
    power: d.power ?? 0,
    accuracy: d.accuracy,
    type: capitalizeType(d.type.name),
    damageClass: d.damage_class.name as DamageClass,
    meta: {
      ailment:
        ailmentName && KNOWN_AILMENTS.has(ailmentName) ? ailmentName : null,
      ailmentChance: d.meta?.ailment_chance ?? 0,
      critRate: d.meta?.crit_rate ?? 0,
      drain: d.meta?.drain ?? 0,
    },
  };
}

// Doc técnico §3.3: dano primeiro (STAB > power > accuracy), completa com status relevantes.
export function selectBattleMoves(
  details: RawMoveDetail[],
  pokemonTypes: string[],
): BattleMove[] {
  const all = details.map(toBattleMove);
  const damaging = all
    .filter((m) => m.damageClass !== 'status' && m.power > 0)
    .sort((a, b) => {
      const stabA = pokemonTypes.includes(a.type) ? 1 : 0;
      const stabB = pokemonTypes.includes(b.type) ? 1 : 0;
      if (stabB !== stabA) return stabB - stabA;
      if (b.power !== a.power) return b.power - a.power;
      return (b.accuracy ?? 100) - (a.accuracy ?? 100);
    });

  const picked = damaging.slice(0, 4);
  if (picked.length < 4) {
    const statusMoves = all.filter(
      (m) => m.damageClass === 'status' && m.meta.ailment !== null,
    );
    picked.push(...statusMoves.slice(0, 4 - picked.length));
  }
  return picked;
}
