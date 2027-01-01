import { describe, expect, it } from 'vitest';
import { readQuantities } from './usePickingProgress';
import { orders } from './warehouse';

const { items } = orders[0];

describe('stored picking progress', () => {
  it('restores checked shelves from earlier sessions as full quantities', () => {
    expect(readQuantities(['A2', 'A2', 'D3', 'B1'], items)).toEqual(
      new Map([
        ['A2', 3],
        ['D3', 2],
      ]),
    );
  });

  it('keeps partial quantities and limits each shelf to the order', () => {
    expect(readQuantities({ A2: 2, D3: 7, B1: 1 }, items)).toEqual(
      new Map([
        ['A2', 2],
        ['D3', 2],
      ]),
    );
  });

  it('ignores invalid counts while keeping valid picks', () => {
    expect(readQuantities({ A2: -1, D3: 0.5, B3: '2', D1: 0, C1: 1 }, items)).toEqual(
      new Map([['C1', 1]]),
    );
    expect(readQuantities(null, items).size).toBe(0);
  });
});
