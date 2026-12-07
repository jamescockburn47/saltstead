// Pure whole-catch allocation. The runtime owns sale-credit I/O.
export function catchAllocationPlan(catches = [], food = 0, capacity = 0) {
  const pending = catches.filter(c => c.fate === 'unassigned');
  let space = Math.max(0, capacity - food), portions = 0;
  const preservableIds = [];
  for (const caught of pending) {
    if (caught.portions <= space + 1e-9) {
      preservableIds.push(caught.id); portions += caught.portions; space -= caught.portions;
    }
  }
  return { count: pending.length, portions: pending.reduce((sum, c) => sum + c.portions, 0),
    saleValue: pending.reduce((sum, c) => sum + c.value, 0), foodSpace: Math.max(0, capacity - food),
    preservableIds, preservableCount: preservableIds.length, preservablePortions: portions,
    blockedCount: pending.length - preservableIds.length };
}

export function allocateCatchLedger(state, fate, capacity) {
  if (!['food', 'sale'].includes(fate)) return { ok: false, reason: 'Unknown catch allocation.' };
  const plan = catchAllocationPlan(state.catches, state.stores.food, capacity);
  const ids = fate === 'food' ? new Set(plan.preservableIds)
    : new Set(state.catches.filter(c => c.fate === 'unassigned').map(c => c.id));
  if (!ids.size) return { ok: false, reason: fate === 'food'
    ? 'No whole catch fits the remaining food-locker space.' : 'No catch awaits sale.' };
  let portions = 0, saleValue = 0, count = 0;
  for (const caught of state.catches) if (caught.fate === 'unassigned' && ids.has(caught.id)) {
    caught.fate = fate; portions += fate === 'food' ? caught.portions : 0;
    saleValue += fate === 'sale' ? caught.value : 0; count++;
  }
  if (fate === 'food') {
    state.stores.food += portions;
    state.provenance.sea.food += portions;
  }
  return { ok: true, fate, count, portions, saleValue,
    remaining: state.catches.filter(c => c.fate === 'unassigned').length };
}
