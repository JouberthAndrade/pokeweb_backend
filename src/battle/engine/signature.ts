import { Combatant } from './types';

export type SignatureConfig =
  | {
      type: 'SLOT_DEBUFF';
      params: {
        affectedSlots: number[];
        stat: 'attack' | 'speed';
        value: number;
      };
    }
  | { type: 'TRAINER_HP_BOOST'; params: { value: number } }
  | { type: 'TRAINER_SPEED_LOCK'; params: Record<string, never> };

// Aplicada por slot, antes da resolução. Muta os Combatants do slot.
// O catálogo cresce no Plano 2 (líderes de cada liga); aqui ficam os 3 arquétipos da Liga 1.
export function applySignature(
  signature: SignatureConfig | null,
  slotIndex: number,
  player: Combatant,
  trainer: Combatant,
): void {
  if (!signature) return;
  switch (signature.type) {
    case 'SLOT_DEBUFF':
      if (signature.params.affectedSlots.includes(slotIndex)) {
        player.modifiers[signature.params.stat] *= signature.params.value;
      }
      break;
    case 'TRAINER_HP_BOOST': {
      trainer.maxHp = Math.floor(trainer.maxHp * signature.params.value);
      trainer.currentHp = trainer.maxHp;
      break;
    }
    case 'TRAINER_SPEED_LOCK':
      trainer.pokemon.stats.speed = 1;
      break;
  }
}
