export interface PokemonRecord {
  id: number
  name: string
  types: string[]
  stats: { hp: number; atk: number; def: number; spAtk: number; spDef: number; speed: number }
  bst: number
  stage: number
  generation: number
  abilities: string[]
}

export type DamageClass = 'physical' | 'special' | 'status'

export interface BattleMove {
  id: number
  name: string
  power: number            // 0 para moves de status
  accuracy: number | null  // null = nunca erra
  type: string             // 'fire', 'water', ...
  damageClass: DamageClass
  meta: {
    ailment: string | null   // 'paralysis' | 'burn' | 'sleep' | 'freeze' | 'poison' | null
    ailmentChance: number    // 0–100
    critRate: number         // 0 = normal, 1 = alto
    drain: number            // % do dano: >0 drena, <0 recoil
  }
}

export type StatusKind = 'paralysis' | 'burn' | 'sleep' | 'freeze' | 'poison'

export interface StatusState {
  kind: StatusKind
  counter: number // sleep: rodadas restantes | poison: stacks acumulados | demais: 0
}

export interface Combatant {
  pokemon: PokemonRecord
  level: number
  maxHp: number
  currentHp: number
  moves: BattleMove[]
  status: StatusState | null
  modifiers: { attack: number; speed: number } // multiplicadores (sinergia + assinatura)
}

export interface SynergyBundle {
  typeAttackBonus: Record<string, number>   // tipo do move → multiplicador (SYN_001/002)
  typeDamageTakenBonus: Record<string, number> // SYN_002: +50% dano sofrido do próprio tipo
  globalAttackMultiplier: number            // SYN_006
  globalSpeedMultiplier: number             // SYN_003/004
  globalHpMultiplier: number                // SYN_004
  hpMultipliers: Record<number, number>     // pokemonId → mult (SYN_005/007)
  speedMultipliers: Record<number, number>  // pokemonId → mult (SYN_005)
  statMultipliers: Record<number, number>   // pokemonId → mult em todos os stats (SYN_007)
  activeSynergies: string[]                 // ex.: 'TRIO_TIPO:fire'
}

export type Rng = () => number

export interface RoundEvent {
  round: number
  actor: 'player' | 'trainer'
  move: string
  damage: number
  crit: boolean
  effectiveness: number
  missed: boolean
  statusInflicted: StatusKind | null
  drainHeal: number   // >0 curou o atacante
  recoil: number      // >0 dano no próprio atacante
  attackerHpAfter: number
  defenderHpAfter: number
}

export interface SlotResult {
  slot: number
  winner: 'player' | 'trainer'
  rounds: number
  playerPokemonId: number
  trainerPokemonId: number
  playerHpEnd: number
  trainerHpEnd: number
  events: RoundEvent[]
}
