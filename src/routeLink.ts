import type { Strategy } from './routing';
import { aisles, orders } from './warehouse';

export type RoutePlan = { orderId: string; strategy: Strategy; blocked: ReadonlySet<string> };
const orderIds = new Set(orders.map(({ id }) => id));
const aisleIds = new Set(aisles.map(({ id }) => id));

export function readRouteLink(search: string): RoutePlan {
  const params = new URLSearchParams(search);
  const requestedOrder = params.get('order');
  return {
    orderId: requestedOrder && orderIds.has(requestedOrder) ? requestedOrder : orders[0].id,
    strategy: params.get('strategy') === 'order' ? 'order' : 'nearest',
    blocked: new Set(params.getAll('blocked').filter((id) => aisleIds.has(id))),
  };
}

export function createRouteLink(base: string, plan: RoutePlan): string {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('order', plan.orderId);
  url.searchParams.set('strategy', plan.strategy);
  for (const id of [...plan.blocked].sort()) url.searchParams.append('blocked', id);
  return url.href;
}
