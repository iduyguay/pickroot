import { useMemo, useState } from 'react';
import type { OrderItem } from './warehouse';

export function readQuantities(stored: unknown, items: OrderItem[]) {
  const counts = new Map<string, number>();
  if (!stored || typeof stored !== 'object') return counts;
  for (const { shelfId, quantity } of items) {
    if (Array.isArray(stored)) {
      if (stored.includes(shelfId)) counts.set(shelfId, quantity);
      continue;
    }
    const value = (stored as Record<string, unknown>)[shelfId];
    if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
      counts.set(shelfId, Math.min(value, quantity));
    }
  }
  return counts;
}

function loadPicks(key: string, items: OrderItem[]) {
  try {
    return readQuantities(JSON.parse(sessionStorage.getItem(key) ?? '{}'), items);
  } catch {
    return new Map<string, number>();
  }
}

export function usePickingProgress(
  order: { id: string; items: OrderItem[] },
  userId?: string,
) {
  const key = `pickroute:picks:${userId ?? 'guest'}:${order.id}`;
  const [drafts, setDrafts] = useState<Record<string, ReadonlyMap<string, number>>>({});
  const stored = useMemo(() => loadPicks(key, order.items), [key, order.items]);
  const counts = drafts[key] ?? stored;
  const picked = new Set(
    order.items
      .filter(({ shelfId, quantity }) => counts.get(shelfId) === quantity)
      .map(({ shelfId }) => shelfId),
  );

  function updatePicks(next: Map<string, number>) {
    setDrafts((previous) => ({ ...previous, [key]: next }));
    try {
      if (next.size) sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(next)));
      else sessionStorage.removeItem(key);
    } catch {
      return;
    }
  }

  function setCount(id: string, count: number) {
    const item = order.items.find(({ shelfId }) => shelfId === id);
    if (!item || !Number.isInteger(count) || count < 0 || count > item.quantity) return;
    const next = new Map(counts);
    if (count === 0) next.delete(id);
    else next.set(id, count);
    updatePicks(next);
  }

  return { counts, picked, setCount, resetPicks: () => updatePicks(new Map()) };
}
