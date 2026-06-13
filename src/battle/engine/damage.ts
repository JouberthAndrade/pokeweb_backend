import { getTypeEffectiveness } from './type-chart';
import { BattleMove, Combatant, Rng, SynergyBundle } from './types';

export interface DamageResult {
  damage: number;
  crit: boolean;
  effectiveness: number;
}

// Doc técnico §4.3 — ordem dos fatores preservada.
// Consome rng() exatamente 2x (crítico, variância) para manter o replay determinístico.
export function calcDamage(
  attacker: Combatant,
  defender: Combatant,
  move: BattleMove,
  synergies: SynergyBundle,
  rng: Rng,
): DamageResult {
  const atkStat =
    move.damageClass === 'physical'
      ? attacker.pokemon.stats.atk
      : attacker.pokemon.stats.spAtk;
  const defStat =
    move.damageClass === 'physical'
      ? defender.pokemon.stats.def
      : defender.pokemon.stats.spDef;

  let damage =
    (((2 * attacker.level) / 5 + 2) * move.power * (atkStat / defStat)) / 50 +
    2;

  if (attacker.pokemon.types.includes(move.type)) damage *= 1.5; // STAB

  const effectiveness = getTypeEffectiveness(move.type, defender.pokemon.types);
  damage *= effectiveness;

  const critChance = 0.0625 + move.meta.critRate * 0.125;
  const crit = rng() < critChance;
  if (crit) damage *= 1.5;

  damage *= (85 + Math.floor(rng() * 16)) / 100; // variância 85–100%

  damage *= synergies.typeAttackBonus[move.type] ?? 1;
  damage *= synergies.globalAttackMultiplier;
  damage *= attacker.modifiers.attack;
  damage *= synergies.typeDamageTakenBonus[move.type] ?? 1;

  if (attacker.status?.kind === 'burn' && move.damageClass === 'physical')
    damage *= 0.5;

  return { damage: Math.max(0, Math.floor(damage)), crit, effectiveness };
}
