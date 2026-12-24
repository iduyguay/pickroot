import { aisles, entrance, nodes, shelves, type OrderItem } from './warehouse';

export type Strategy = 'nearest' | 'order';
export type Route = { distance: number; path: string[]; stops: string[] };

function distanceBetween(a: string, b: string) {
  const start = nodes.get(a)!;
  const end = nodes.get(b)!;
  return (Math.abs(start.x - end.x) + Math.abs(start.y - end.y)) / 4;
}

export function shortestPath(start: string, end: string, blocked: ReadonlySet<string>) {
  const open = new Set([start]);
  const scores = new Map([[start, 0]]);
  const parents = new Map<string, string>();
  while (open.size) {
    const current = [...open].sort(
      (a, b) =>
        scores.get(a)! + distanceBetween(a, end) - scores.get(b)! - distanceBetween(b, end),
    )[0];
    if (current === end) {
      const path = [end];
      while (parents.has(path[0])) path.unshift(parents.get(path[0])!);
      return { path, distance: scores.get(end)! };
    }
    open.delete(current);
    for (const aisle of aisles) {
      if (blocked.has(aisle.id)) continue;
      const next =
        aisle.from === current ? aisle.to : aisle.to === current ? aisle.from : null;
      if (!next) continue;
      const score = scores.get(current)! + distanceBetween(current, next);
      if (score >= (scores.get(next) ?? Infinity)) continue;
      scores.set(next, score);
      parents.set(next, current);
      open.add(next);
    }
  }
  return null;
}

function reachableNodes(start: string, blocked: ReadonlySet<string>) {
  const reached = new Set([start]);
  for (const node of reached) {
    for (const { id, from, to } of aisles) {
      if (blocked.has(id)) continue;
      if (from === node) reached.add(to);
      if (to === node) reached.add(from);
    }
  }
  return reached;
}

export function diagnoseClosures(items: OrderItem[], blocked: ReadonlySet<string>) {
  const accessible = reachableNodes(entrance, blocked);
  const required = new Set(items.map(({ shelfId }) => shelfId));
  const isolated = shelves.filter(
    ({ id, access }) => required.has(id) && !accessible.has(access),
  );
  const unreachable = isolated.map(({ id }) => id);
  if (!isolated.length) return { unreachable, options: [] };

  const region = reachableNodes(isolated[0].access, blocked);
  const together = isolated.every(({ access }) => region.has(access));
  const options = aisles.filter(
    ({ id, from, to }) =>
      together &&
      blocked.has(id) &&
      ((accessible.has(from) && region.has(to)) || (accessible.has(to) && region.has(from))),
  );
  return { unreachable, options };
}

export function planRoute(
  items: OrderItem[],
  blocked: ReadonlySet<string>,
  strategy: Strategy,
): Route | null {
  const remaining = [...new Set(items.map(({ shelfId }) => shelfId))];
  const route: Route = { distance: 0, path: [entrance], stops: [] };
  let current = entrance;
  while (remaining.length) {
    const candidates = strategy === 'nearest' ? remaining : remaining.slice(0, 1);
    const legs = candidates.flatMap((id) => {
      const shelf = shelves.find((shelf) => shelf.id === id);
      if (!shelf) return [];
      const leg = shortestPath(current, shelf.access, blocked);
      return leg ? [{ id, access: shelf.access, ...leg }] : [];
    });
    const next = legs.sort((a, b) => a.distance - b.distance)[0];
    if (!next) return null;
    route.distance += next.distance;
    route.path.push(...next.path.slice(1));
    route.stops.push(next.id);
    current = next.access;
    remaining.splice(remaining.indexOf(next.id), 1);
  }
  const back = shortestPath(current, entrance, blocked);
  if (!back) return null;
  route.distance += back.distance;
  route.path.push(...back.path.slice(1));
  return route;
}
