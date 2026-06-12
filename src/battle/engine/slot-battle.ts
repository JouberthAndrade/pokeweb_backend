import { calcDamage } from './damage';
import { applySignature, SignatureConfig } from './signature';
import {
  canAct,
  effectiveSpeed,
  tickEndOfRound,
  tryInflictStatus,
} from './status';
import { getTypeEffectiveness } from './type-chart';
import {
  BattleMove,
  Combatant,
  Rng,
  RoundEvent,
  SlotResult,
  SynergyBundle,
} from './types';

const MAX_ROUNDS = 50;

// Dano esperado simples (power * STAB * efetividade * accuracy) — não consome RNG.
const STRUGGLE: BattleMove = {
  id: 0,
  name: 'struggle',
  power: 50,
  accuracy: null,
  type: 'Normal',
  damageClass: 'physical',
  meta: { ailment: null, ailmentChance: 0, critRate: 0, drain: 0 },
};

export function selectBestMove(
  attacker: Combatant,
  defender: Combatant,
): BattleMove {
  const damaging = attacker.moves.filter((m) => m.damageClass !== 'status');
  const pool = damaging.length > 0 ? damaging : attacker.moves;
  if (pool.length === 0) return STRUGGLE;
  const score = (mv: BattleMove) =>
    mv.power *
    (attacker.pokemon.types.includes(mv.type) ? 1.5 : 1) *
    getTypeEffectiveness(mv.type, defender.pokemon.types) *
    ((mv.accuracy ?? 100) / 100);
  return pool.reduce((best, m) => (score(m) > score(best) ? m : best), pool[0]);
}

function attack(
  round: number,
  actorLabel: 'player' | 'trainer',
  attacker: Combatant,
  defender: Combatant,
  synergies: SynergyBundle,
  rng: Rng,
  events: RoundEvent[],
): void {
  const ev: RoundEvent = {
    round,
    actor: actorLabel,
    move: '',
    damage: 0,
    crit: false,
    effectiveness: 1,
    missed: false,
    statusInflicted: null,
    drainHeal: 0,
    recoil: 0,
    attackerHpAfter: attacker.currentHp,
    defenderHpAfter: defender.currentHp,
  };

  if (!canAct(attacker, rng)) {
    ev.move = attacker.status?.kind ?? 'skip';
    ev.missed = true;
    events.push(ev);
    return;
  }

  const move = selectBestMove(attacker, defender);
  ev.move = move.name;

  if (move.accuracy !== null && rng() * 100 >= move.accuracy) {
    ev.missed = true;
    events.push(ev);
    return;
  }

  const { damage, crit, effectiveness } = calcDamage(
    attacker,
    defender,
    move,
    synergies,
    rng,
  );
  defender.currentHp -= damage;
  ev.damage = damage;
  ev.crit = crit;
  ev.effectiveness = effectiveness;

  if (move.meta.drain !== 0 && damage > 0) {
    const amount = Math.floor((damage * Math.abs(move.meta.drain)) / 100);
    if (move.meta.drain > 0) {
      attacker.currentHp = Math.min(
        attacker.maxHp,
        attacker.currentHp + amount,
      );
      ev.drainHeal = amount;
    } else {
      attacker.currentHp -= amount;
      ev.recoil = amount;
    }
  }

  if (defender.currentHp > 0 && move.meta.ailment) {
    ev.statusInflicted = tryInflictStatus(defender, move, rng);
  }

  ev.attackerHpAfter = attacker.currentHp;
  ev.defenderHpAfter = defender.currentHp;
  events.push(ev);
}

// Contrato: player/trainer devem ser Combatants recém-construídos — resolveSlot os muta.
export function resolveSlot(
  slot: number,
  player: Combatant,
  trainer: Combatant,
  synergies: SynergyBundle,
  signature: SignatureConfig | null,
  rng: Rng,
): SlotResult {
  applySignature(signature, slot, player, trainer);

  const events: RoundEvent[] = [];
  let round = 0;

  while (player.currentHp > 0 && trainer.currentHp > 0 && round < MAX_ROUNDS) {
    round += 1;
    const playerFirst = effectiveSpeed(player) >= effectiveSpeed(trainer); // empate: jogador primeiro
    const order: Array<['player' | 'trainer', Combatant, Combatant]> =
      playerFirst
        ? [
            ['player', player, trainer],
            ['trainer', trainer, player],
          ]
        : [
            ['trainer', trainer, player],
            ['player', player, trainer],
          ];

    for (const [label, atk, def] of order) {
      if (atk.currentHp <= 0 || def.currentHp <= 0) break;
      attack(round, label, atk, def, synergies, rng, events);
    }

    for (const c of [player, trainer]) {
      if (c.currentHp > 0) tickEndOfRound(c);
    }
  }

  // Cap atingido sem KO: vence quem tiver maior % de HP (jogador no empate). KO duplo: jogador.
  let winner: 'player' | 'trainer';
  if (trainer.currentHp <= 0 && player.currentHp > 0) winner = 'player';
  else if (player.currentHp <= 0 && trainer.currentHp > 0) winner = 'trainer';
  else if (player.currentHp <= 0 && trainer.currentHp <= 0) winner = 'player';
  else
    winner =
      player.currentHp / player.maxHp >= trainer.currentHp / trainer.maxHp
        ? 'player'
        : 'trainer';

  return {
    slot,
    winner,
    rounds: round,
    playerPokemonId: player.pokemon.id,
    trainerPokemonId: trainer.pokemon.id,
    playerHpEnd: Math.max(0, player.currentHp),
    trainerHpEnd: Math.max(0, trainer.currentHp),
    events,
  };
}
