import { BattleMove, Combatant, Rng, StatusKind } from './types';

const VALID: StatusKind[] = ['paralysis', 'burn', 'sleep', 'freeze', 'poison'];

// Tenta infligir o ailment do move. Consome rng() no máximo 2x (chance, duração do sono).
export function tryInflictStatus(
  target: Combatant,
  move: BattleMove,
  rng: Rng,
): StatusKind | null {
  const ailment = move.meta.ailment as StatusKind | null;
  if (!ailment || !VALID.includes(ailment)) return null;
  if (target.status) return null;
  if (move.meta.ailmentChance > 0 && rng() * 100 >= move.meta.ailmentChance)
    return null;
  if (move.meta.ailmentChance === 0 && move.damageClass !== 'status')
    return null;

  const counter = ailment === 'sleep' ? Math.floor(rng() * 3) + 1 : 0;
  target.status = { kind: ailment, counter };
  return ailment;
}

// Decide se o combatente age nesta rodada. Pode consumir 1 rng() (freeze).
export function canAct(c: Combatant, rng: Rng): boolean {
  if (!c.status) return true;
  if (c.status.kind === 'sleep') {
    if (c.status.counter > 0) {
      c.status.counter -= 1;
      return false;
    }
    c.status = null;
    return true;
  }
  if (c.status.kind === 'freeze') {
    if (rng() < 0.2) {
      c.status = null;
      return true;
    }
    return false;
  }
  return true;
}

export function effectiveSpeed(c: Combatant): number {
  const base = c.pokemon.stats.speed * c.modifiers.speed;
  return c.status?.kind === 'paralysis'
    ? Math.floor(base * 0.5)
    : Math.floor(base);
}

// Dano de fim de rodada (burn fixo 1/8; veneno acumula counter/8). Retorna o dano aplicado.
export function tickEndOfRound(c: Combatant): number {
  if (!c.status) return 0;
  if (c.status.kind === 'burn') {
    const dmg = Math.floor(c.maxHp / 8);
    c.currentHp -= dmg;
    return dmg;
  }
  if (c.status.kind === 'poison') {
    c.status.counter += 1;
    const dmg = Math.floor((c.maxHp * c.status.counter) / 8);
    c.currentHp -= dmg;
    return dmg;
  }
  return 0;
}
