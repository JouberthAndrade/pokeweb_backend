import { LEGENDARY_IDS } from './legendary';
import { PokemonRecord, SynergyBundle } from './types';

function emptyBundle(): SynergyBundle {
  return {
    typeAttackBonus: {},
    typeDamageTakenBonus: {},
    globalAttackMultiplier: 1,
    globalSpeedMultiplier: 1,
    globalHpMultiplier: 1,
    hpMultipliers: {},
    speedMultipliers: {},
    statMultipliers: {},
    activeSynergies: [],
  };
}

// Sinergias do PRD adaptadas para 5 slots. Tipo considerado: primário (types[0]).
export function resolveSynergies(team: PokemonRecord[]): SynergyBundle {
  const b = emptyBundle();

  // SYN_001 / SYN_002 — tipos
  const typeCount = new Map<string, number>();
  for (const p of team)
    typeCount.set(p.types[0], (typeCount.get(p.types[0]) ?? 0) + 1);
  for (const [type, count] of typeCount) {
    if (count >= 5) {
      b.typeAttackBonus[type] = (b.typeAttackBonus[type] ?? 1) * 1.25;
      b.typeDamageTakenBonus[type] = (b.typeDamageTakenBonus[type] ?? 1) * 1.5;
      b.activeSynergies.push(`TIME_PURO:${type}`);
    } else if (count >= 3) {
      b.typeAttackBonus[type] = (b.typeAttackBonus[type] ?? 1) * 1.15;
      b.activeSynergies.push(`TRIO_TIPO:${type}`);
    }
  }

  // SYN_003 / SYN_004 — gerações (aplica o maior bloco, sem empilhar)
  const genCount = new Map<number, number>();
  for (const p of team)
    genCount.set(p.generation, (genCount.get(p.generation) ?? 0) + 1);
  const maxGen = Math.max(...genCount.values());
  if (maxGen >= 4) {
    b.globalSpeedMultiplier *= 1.2;
    b.globalHpMultiplier *= 1.1;
    b.activeSynergies.push('BLOCO_REGIONAL');
  } else if (maxGen >= 2) {
    b.globalSpeedMultiplier *= 1.1;
    b.activeSynergies.push('DUPLA_REGIONAL');
  }

  // SYN_005 — linha evolutiva completa: ids consecutivos com stages 1,2,3
  const byId = new Map(team.map((p) => [p.id, p]));
  for (const p of team) {
    if (p.stage !== 1) continue;
    const s2 = byId.get(p.id + 1);
    const s3 = byId.get(p.id + 2);
    if (s2?.stage === 2 && s3?.stage === 3) {
      b.hpMultipliers[s3.id] = (b.hpMultipliers[s3.id] ?? 1) * 1.2;
      b.speedMultipliers[p.id] = (b.speedMultipliers[p.id] ?? 1) * 1.3;
      b.activeSynergies.push(`LINHA_COMPLETA:${p.id}`);
    }
  }

  // SYN_006 — 5 tipos primários distintos
  if (typeCount.size === 5) {
    b.globalAttackMultiplier *= 1.05;
    b.activeSynergies.push('DIVERSIDADE_TOTAL');
  }

  // SYN_007 — exatamente 1 lendário
  const legendaries = team.filter((p) => LEGENDARY_IDS.has(p.id));
  if (legendaries.length === 1) {
    const lid = legendaries[0].id;
    b.hpMultipliers[lid] = (b.hpMultipliers[lid] ?? 1) * 1.15;
    b.statMultipliers[lid] = (b.statMultipliers[lid] ?? 1) * 1.1;
    b.activeSynergies.push(`LENDARIO_SOLITARIO:${lid}`);
  }

  return b;
}
