import { generateTrainerTeam, TRAINER_BST_BY_LEAGUE } from './trainer-team';
import { LEGENDARY_IDS } from './engine/legendary';
import { mulberry32 } from '../utils/rng';

describe('generateTrainerTeam', () => {
  it('gera 5 pokemon únicos dentro do BST range da liga', () => {
    const team = generateTrainerTeam(1, 1, mulberry32(123));
    expect(team).toHaveLength(5);
    expect(new Set(team.map((p) => p.id)).size).toBe(5);
    const { min, max } = TRAINER_BST_BY_LEAGUE[1];
    for (const p of team) {
      expect(p.bst).toBeGreaterThanOrEqual(min);
      expect(p.bst).toBeLessThanOrEqual(max);
    }
  });

  it('exclui lendários', () => {
    for (let seed = 0; seed < 20; seed++) {
      const team = generateTrainerTeam(4, 3, mulberry32(seed));
      for (const p of team) expect(LEGENDARY_IDS.has(p.id)).toBe(false);
    }
  });

  it('piso de BST sobe com a fase (PRD §3.2)', () => {
    const { min, max } = TRAINER_BST_BY_LEAGUE[2];
    const floorStage3 = min + Math.floor(((max - min) / 3) * (3 - 1) * 0.5);
    for (let seed = 0; seed < 10; seed++) {
      const team = generateTrainerTeam(2, 3, mulberry32(seed));
      for (const p of team) expect(p.bst).toBeGreaterThanOrEqual(floorStage3);
    }
  });

  it('é determinístico por seed', () => {
    const a = generateTrainerTeam(1, 2, mulberry32(99)).map((p) => p.id);
    const b = generateTrainerTeam(1, 2, mulberry32(99)).map((p) => p.id);
    expect(a).toEqual(b);
  });
});
