import { describe, expect, it } from 'vitest';
import { diagnoseClosures, planRoute, reopeningPlans, shortestPath } from './routing';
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

describe('aisle reopening options', () => {
  const sideAisle = '0:3-0:4';
  const aroundD3 = ['2:4-3:4', '3:3-3:4'];

  it('offers either entrance segment and leaves unrelated closures in place', () => {
    const blocked = new Set([directAisle, sideAisle, '0:0-1:0']);
    const { unreachable, options } = diagnoseClosures(orders[0].items, blocked);
    expect(unreachable).toEqual(['A2', 'B3', 'C1', 'D3']);
    expect(options.map(({ id }) => id).sort()).toEqual([sideAisle, directAisle]);
    for (const { id } of options) {
      const remaining = new Set(blocked);
      remaining.delete(id);
      for (const strategy of ['order', 'nearest'] as const) {
        expect(planRoute(orders[0].items, remaining, strategy)).not.toBeNull();
      }
    }
  });

  it('only lists isolated shelves needed for this order', () => {
    const blocked = new Set(aroundD3);
    expect(diagnoseClosures(orders[0].items, blocked).unreachable).toEqual(['D3']);
    expect(diagnoseClosures(orders[1].items, blocked)).toEqual({
      unreachable: [],
      options: [],
      suggestion: [],
    });
  });

  it('reconnects separate regions with two segments and keeps the rest closed', () => {
    const blocked = new Set([directAisle, sideAisle, ...aroundD3, '0:0-1:0']);
    const { options, suggestion } = diagnoseClosures(orders[0].items, blocked);
    expect(options).toEqual([]);
    expect(suggestion).toHaveLength(2);
    for (const { id } of suggestion) expect(blocked.delete(id)).toBe(true);
    expect(blocked.has('0:0-1:0')).toBe(true);
    for (const strategy of ['order', 'nearest'] as const) {
      expect(planRoute(orders[0].items, blocked, strategy)).not.toBeNull();
    }
  });

  it('shares the path to two shelves when every segment is closed', () => {
    const blocked = new Set(aisles.map(({ id }) => id));
    const items = orders[0].items.filter(({ shelfId }) => ['B3', 'D3'].includes(shelfId));
    const { suggestion } = diagnoseClosures(items, blocked);
    expect(suggestion).toHaveLength(5);
    for (const { id } of suggestion) blocked.delete(id);
    expect(planRoute(items, blocked, 'nearest')?.distance).toBe(322);
  });
});

describe('route previews', () => {
  const items = orders[0].items;
  const entranceClosures = ['0:3-0:4', directAisle];

  it('compares each entrance option without changing the active closures', () => {
    const blocked = new Set(entranceClosures);
    const { choices } = reopeningPlans(items, blocked, 'nearest');
    expect(choices).toHaveLength(2);
    for (const { group, remaining, route } of choices) {
      expect(group).toHaveLength(1);
      expect(remaining).toEqual(new Set(entranceClosures.filter((id) => id !== group[0].id)));
      expect(route).toEqual(planRoute(items, remaining, 'nearest'));
    }
    expect(blocked).toEqual(new Set(entranceClosures));
    expect(planRoute(items, blocked, 'nearest')).toBeNull();
  });

  it('previews the full group in order sequence and preserves unrelated closures', () => {
    const blocked = new Set([...entranceClosures, '2:4-3:4', '3:3-3:4', '0:0-1:0']);
    const { choices } = reopeningPlans(items, blocked, 'order');
    expect(choices).toHaveLength(1);
    const { group, remaining, route } = choices[0];
    expect(group).toHaveLength(2);
    expect(remaining.size).toBe(3);
    expect(remaining.has('0:0-1:0')).toBe(true);
    expect(route.stops).toEqual(items.map(({ shelfId }) => shelfId));
    expect(route).toEqual(planRoute(items, remaining, 'order'));
    expect(blocked.size).toBe(5);
  });

  it('has no preview for an open route', () => {
    expect(reopeningPlans(items, new Set(), 'nearest').choices).toEqual([]);
  });
});
