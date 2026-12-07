// Visible controls describe the real action and its current readiness.
export function boardingPrompt(b, touch = false) {
  const p = b.player, sword = p.weapon === 'sword';
  const control = touch ? 'Tap Fire / slash' : 'LEFT CLICK or F';
  let primary = `${control} — ${sword ? 'SWING SWORD' : `FIRE ${p.weapon.toUpperCase()}`}`;
  if (b.phase === 'grappling') primary = 'GRAPPLES FAST — stand by to fight';
  else if (b.phase === 'secure') primary = `${touch ? 'MOVE ARROWS' : 'WASD'} — CROSS & SECURE THE PRIZE`;
  else if (p.misfireUntil > b.elapsed) primary = `MISFIRE — clearing pan ${Math.max(0, p.misfireUntil - b.elapsed).toFixed(1)}s`;
  else if (p.cool > 0) primary = `${sword ? 'SWORD RECOVERING' : 'RELOADING'} — ${p.cool.toFixed(1)}s`;
  const aim = touch ? 'Aim: slow-motion focus · Weapon: change weapon' : 'Hold RIGHT MOUSE + move to aim · Z: focus · 1 pistol / 2 musket / 3 sword';
  return { primary, secondary: `${sword ? 'Get within sword reach. ' : ''}${aim}` };
}
export function cannonPrompt(cool, touch = false) {
  return { primary: cool > 0 ? `CANNONS RELOADING — ${Math.ceil(cool)}s` : `${touch ? 'Tap FIRE' : 'F'} — FIRE CANNONS`,
    secondary: touch ? 'Bring the enemy beside your ship' : 'Bring the enemy beside your ship · R: change shot' };
}
export function createCombatPrompt(parent) {
  const root = document.createElement('div'); root.className = 'combat-prompt';
  const primary = document.createElement('strong'), secondary = document.createElement('span');
  root.append(primary, secondary); parent.append(root);
  return { root, update(copy) { primary.textContent = copy.primary; secondary.textContent = copy.secondary; } };
}
