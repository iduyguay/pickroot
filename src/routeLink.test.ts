import { describe, expect, it } from 'vitest';
import { createRouteLink, readRouteLink, type RoutePlan } from './routeLink';

const base = 'https://example.com/pickroot/';

describe('route links', () => {
  it('restores the selected order, strategy, and closures', () => {
    const plan: RoutePlan = {
      orderId: 'PK-1044',
      strategy: 'order',
      blocked: new Set(['0:4-1:4', '0:3-0:4']),
    };
    const url = new URL(createRouteLink(base, plan));
    expect(url.pathname).toBe('/pickroot/');
    expect(readRouteLink(url.search)).toEqual(plan);
  });

  it('ignores unknown and repeated inputs without discarding valid closures', () => {
    expect(
      readRouteLink(
        '?order=unknown&strategy=unknown&blocked=bad&blocked=0%3A4-1%3A4&blocked=0%3A4-1%3A4',
      ),
    ).toEqual({ orderId: 'PK-1042', strategy: 'nearest', blocked: new Set(['0:4-1:4']) });
    expect(readRouteLink('')).toEqual({
      orderId: 'PK-1042',
      strategy: 'nearest',
      blocked: new Set(),
    });
  });

  it('replaces parameters from the original page and copies links in stable order', () => {
    const plan: RoutePlan = {
      orderId: 'PK-1042',
      strategy: 'nearest',
      blocked: new Set(['0:4-1:4', '0:3-0:4']),
    };
    const link = new URL(createRouteLink(`${base}?old=value#content`, plan));
    expect([...link.searchParams.keys()]).toEqual([
      'order',
      'strategy',
      'blocked',
      'blocked',
    ]);
    expect(link.searchParams.getAll('blocked')).toEqual(['0:3-0:4', '0:4-1:4']);
    expect(link.hash).toBe('');
  });
});
