import { crewRank } from './boarding-skill.js';
import { crewDress } from './crew-dress.js';
import { boardingPrompt } from './combat-prompts.js';

export function updateBoardingView(c, dt) {
  const b = c.battle, p = b.player;
  c.kit.updateWater(b.elapsed, c.camera);
  for (const [id, model] of c.models) {
    const actor = b.actors.find(a => a.id === id);
    model.group.position.set(actor.x, actor.hp > 0 ? 0 : .2, actor.z);
    model.group.rotation.set(actor.hp > 0 ? 0 : Math.PI / 2, actor.yaw || 0, 0);
    if (model.marker) model.marker.visible = actor.hp > 0;
    model.animate(dt, actor.hp > 0 && actor.moving);
    model.combatPose?.(actor.equipped || actor.weapon, actor.windup != null);
    for (const [kind, mesh] of Object.entries(model.weapons)) {
      mesh.visible = kind === (actor.equipped || actor.weapon);
      mesh.rotation.y = kind === 'sword' && actor.cool > 0 ? Math.sin(actor.cool * 9) * .65 : 0;
    }
  }
  for (const [kind, mesh] of Object.entries(c.held)) mesh.visible = kind === p.weapon;
  const reload = p.cool > 0;
  const motion = c.cameraMotion;
  c.viewWeapon.position.y = motion.aim * .19 - motion.weaponDip;
  c.viewWeapon.position.x = motion.aim * -.23;
  c.viewWeapon.position.z = motion.aim * -.3;
  c.hands.left.visible = p.weapon === 'musket';
  c.viewWeapon.rotation.z = motion.weaponRoll;
  c.fx.update(b.shots);
  const reticle = c.ui.root.querySelector('.adventure-reticle');
  reticle.style.color = b.shots.some(s => s.actor === 'captain' && s.hit && s.age < .25) ? '#ffb448' : '#fff5dc';
  reticle.textContent = b.focused ? '⊕' : '+';
  const enemies = b.actors.filter(a => a.team === 'enemy' && a.hp > 0).length;
  const allies = b.actors.filter(a => a.team === 'crew' && a !== p && a.hp > 0).length;
  const phase = b.phase === 'grappling' ? 'GRAPPLES FAST · stand by' : b.phase === 'secure' ? 'CROSS & SECURE THE PRIZE' : c.defending ? 'REPEL THE BOARDERS' : 'CROSS THE GANGWAY · TAKE THEIR DECK';
  const readiness = p.misfireUntil > b.elapsed ? 'DAMP PAN · clearing…' : reload ? `reloading ${p.cool.toFixed(1)}s` : 'ready';
  c.ui.status.textContent = `${phase}\nHealth ${Math.ceil(p.hp)} · ${allies} crew / ${enemies} foes${b.reserves || b.enemyReserves ? ` · reserves ${b.reserves}/${b.enemyReserves}` : ''}\n${crewRank(p.experience)} · ${p.weapon.toUpperCase()} · ${readiness}\nOrders: ${b.order === 'hold' ? 'Hold & cover' : 'Board & engage'}`;
  c.ui.combat.root.hidden = !c.ui.panel.hidden;
  const touch = matchMedia('(pointer:coarse)').matches;
  c.ui.combat.update(boardingPrompt(b, touch));
  c.ui.hint.textContent = `${touch ? 'Arrows: move · Orders · Dressing' : 'WASD move · C orders · H dressing'} (${c.game.portVoyage.dressings}) · Blue CREW = friends · Enemy: ${crewDress(b.enemyFaction).label}`;
  const focus = c.ui.root.querySelector('.adventure-focus'); focus.hidden = false;
  focus.textContent = `${b.focused ? 'FOCUS · 30% SPEED' : b.focusExhausted ? 'RELEASE AIM TO RECOVER' : 'FOCUS'}  ${b.focus.toFixed(1)}s`;
  focus.style.setProperty('--focus', `${b.focus / 5 * 100}%`);
  c.finish();
}
