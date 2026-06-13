export function bstToLevel(bst: number): number {
  return Math.min(100, Math.max(1, Math.round(bst / 6)));
}

export function calcMaxHp(baseHp: number, hpMultiplier = 1): number {
  return Math.floor((baseHp * 2 + 110) * hpMultiplier);
}
