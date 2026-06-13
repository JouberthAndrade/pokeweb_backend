import { getTypeEffectiveness, TYPE_CHART } from './type-chart';
import rawData from '../../data/pokemon.json';

describe('type-chart', () => {
  it('calcula efetividades clássicas', () => {
    expect(getTypeEffectiveness('Water', ['Fire'])).toBe(2);
    expect(getTypeEffectiveness('Water', ['Fire', 'Rock'])).toBe(4);
    expect(getTypeEffectiveness('Electric', ['Ground'])).toBe(0);
    expect(getTypeEffectiveness('Fire', ['Water'])).toBe(0.5);
    expect(getTypeEffectiveness('Ice', ['Water', 'Dragon'])).toBe(1); // 0.5 * 2
    expect(getTypeEffectiveness('Normal', ['Normal'])).toBe(1);
  });

  it('todo tipo do pokemon.json existe na tabela', () => {
    const known = new Set(Object.keys(TYPE_CHART));
    const dataTypes = new Set(
      (rawData as Array<{ types: string[] }>).flatMap((p) => p.types),
    );
    for (const t of dataTypes) expect(known).toContain(t);
  });
});
