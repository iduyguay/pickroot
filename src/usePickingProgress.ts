import { useMemo, useState } from 'react';
import type { OrderItem } from './warehouse';

function loadPicks(key: string, items: OrderItem[]) {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    if (Array.isArray(stored)) {
      return new Set(items.map(({ shelfId }) => shelfId).filter((id) => stored.includes(id)));
    }
  } catch {
    return new Set<string>();
  }
  return new Set<string>();
}

export function usePickingProgress(
  order: { id: string; items: OrderItem[] },
  userId?: string,
) {
  const key = `pickroute:picks:${userId ?? 'guest'}:${order.id}`;
  const [drafts, setDrafts] = useState<Record<string, ReadonlySet<string>>>({});
  const stored = useMemo(() => loadPicks(key, order.items), [key, order.items]);
  const picked = drafts[key] ?? stored;

  function updatePicks(next: Set<string>) {
    setDrafts((previous) => ({ ...previous, [key]: next }));
    try {
      if (next.size) sessionStorage.setItem(key, JSON.stringify([...next]));
      else sessionStorage.removeItem(key);
    } catch {
      return;
    }
  }

  function togglePick(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    updatePicks(next);
  }

  return { picked, togglePick, resetPicks: () => updatePicks(new Set()) };
}
