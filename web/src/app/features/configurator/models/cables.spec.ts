import { planCables, stock } from './cables';
import { defaultRow, normalize } from './rack';
import { initialState } from './share-link';

describe('planCables', () => {
  it('rounds up to a stock cord', () => {
    expect(stock(120)).toBe(0.15);
    expect(stock(151)).toBe(0.25);
    expect(stock(9999)).toBe(3);
  });

  it('cables the reference build through the keystone panel', () => {
    const p = planCables(initialState(''));
    expect(p.map.map((r) => [r.host, r.u, r.keystone, r.port])).toEqual([
      ['node-01', 1, 1, 1],
      ['node-02', 2, 2, 2],
      ['node-03', 3, 3, 3],
      ['node-04', 4, 4, 4],
    ]);
    // the lowest host is furthest from the keystone panel: the longest cord at the back
    expect(p.cords.filter((c) => c.kind === 'rear').map((c) => c.buy)).toEqual([1, 0.5, 0.5, 0.5]);
    // the jumpers are one bundle, one length
    expect(new Set(p.cords.filter((c) => c.kind === 'jumper').map((c) => c.buy))).toEqual(
      new Set([0.25]),
    );
    expect(p.cords.at(-1)).toMatchObject({ kind: 'uplink', label: 'Uplink · SW8', buy: null });
    expect(p.buy).toEqual([
      { m: 0.25, count: 4 },
      { m: 0.5, count: 3 },
      { m: 1, count: 1 },
    ]);
    expect(p.notes).toEqual([]);
  });

  it('cables straight to the switch without a keystone panel, and says when ports run out', () => {
    const s = initialState('');
    s.rows = s.rows.filter((r) => r[0][0] !== 'keystone');
    for (let i = 0; i < 4; i++) s.rows.push(defaultRow(s, 'hp-mini'));
    s.rack_u = 9;
    normalize(s);
    const p = planCables(s);
    expect(p.cords.filter((c) => c.kind === 'direct')).toHaveLength(7);
    expect(p.notes[0]).toContain('8 hosts, 7 switch ports');
  });
});
