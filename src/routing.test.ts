import { describe, expect, it } from 'vitest';
import { planRoute, shortestPath } from './routing';
import { aisles, entrance, orders } from './warehouse';

const directAisle = '0:4-1:4';

describe('warehouse routing', () => {
  it('uses the shortest open path and detours around a closed segment', () => {
    expect(shortestPath(entrance, '1:4', new Set())).toEqual({
      path: [entrance, '1:4'],
      distance: 39,
    });
    expect(shortestPath(entrance, '1:4', new Set([directAisle]))).toEqual({
      path: [entrance, '0:3', '1:3', '1:4'],
      distance: 83,
    });
  });
  it('reports no route when the entrance is isolated', () => {
    const blocked = new Set(
      aisles
        .filter(({ from, to }) => from === entrance || to === entrance)
        .map(({ id }) => id),
    );
    expect(planRoute(orders[0].items, blocked, 'nearest')).toBeNull();
    expect(planRoute(orders[0].items, blocked, 'order')).toBeNull();
  });
  it('visits each shelf once, preserves order when requested, and returns to the entrance', () => {
    const items = [...orders[0].items, orders[0].items[0]];
    const route = planRoute(items, new Set(), 'order')!;
    expect(route.stops).toEqual(orders[0].items.map(({ shelfId }) => shelfId));
    expect(route.path[0]).toBe(entrance);
    expect(route.path.at(-1)).toBe(entrance);
  });
  it('compares both strategies for the default order', () => {
    const nearest = planRoute(orders[0].items, new Set(), 'nearest')!;
    const ordered = planRoute(orders[0].items, new Set(), 'order')!;
    expect(nearest.distance).toBeLessThan(ordered.distance);
    expect(nearest.stops).toHaveLength(orders[0].items.length);
  });
});
