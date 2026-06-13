import { bstToLevel, calcMaxHp } from './stats';

describe('stats', () => {
  it('converte BST em nível (doc técnico §4.4)', () => {
    expect(bstToLevel(300)).toBe(50);
    expect(bstToLevel(600)).toBe(100);
    expect(bstToLevel(720)).toBe(100); // clamp superior
    expect(bstToLevel(3)).toBe(1); // clamp inferior
  });

  it('calcula HP máximo (doc técnico §4.2)', () => {
    expect(calcMaxHp(78)).toBe(266); // 78*2+110
    expect(calcMaxHp(78, 1.2)).toBe(319); // floor(266*1.2)
  });
});
