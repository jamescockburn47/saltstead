// Bounded on-foot scenes. Solo voyage time pauses while aboard or ashore.
import * as THREE from 'three';
import { newBoarding, stepBoarding, attack, aimDirection, moveBody, selectWeapon } from './boarding.js';
import { townLayout, nearService } from './town.js';
import { battleScene, townScene, fighterModel, weaponModel } from './adventure-scene.js';
import { AdventureUI } from './adventure-ui.js';
import { BoardingFX } from './boarding-fx.js';
import { recoverySnapshot } from './voyage-checkpoint.js';
import { useDressing } from './port-voyage.js';
import { TOWNS } from './town.js';
import { focusStep, aimSway, crewRank, victoryExperience } from './boarding-skill.js';
import { moveBoarder } from './boarding-ground.js';
import { updateBoardingView } from './boarding-view.js';
import { firstPersonHands } from './boarding-weapons.js';
import './adventure.css';

export class Adventure {
  constructor(game) {
    this.game = game; this.active = false; this.keys = new Set();
    this.yaw = 0; this.pitch = 0; this.aiming = false;
    // Capture input before the sailing/map handlers; actions never leak to sea.
    for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
      if (!this.active) return;
      e.stopImmediatePropagation();
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      if (type === 'keyup') { this.keys.delete(e.code); return; }
      if (!this.ui.panel.hidden) {
        if (this.ui.busy) return;
        if (e.code === 'Escape' && (!this.battle || this.battle.status === 'fighting')) this.ui.close();
        return;
      }
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyE') this.use();
      if (e.code === 'KeyH') this.heal();
      if (e.code === 'KeyC') this.orders();
      if (e.code === 'KeyF' || e.code === 'Space') this.fire();
      if (e.code === 'KeyZ') this.aiming = !this.aiming;
      const weapon = { Digit1: 'pistol', Digit2: 'musket', Digit3: 'sword' }[e.code];
      if (weapon && this.battle) selectWeapon(this.player, weapon);
      if (e.code === 'Escape') this.ui.show('Paused', 'The voyage waits.', [
        { label: 'Resume', run: () => this.ui.close() },
        ...(!this.battle ? [{ label: 'Return to ship', run: () => this.leave() }] : []),
      ]);
    }, true);
    const canvas = game.renderer.domElement;
    canvas.addEventListener('contextmenu', e => { if (this.active) e.preventDefault(); });
    canvas.addEventListener('mousedown', e => {
      if (!this.active) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (!this.ui.panel.hidden) return;
      if (e.button === 2) { this.drag = true; this.aiming = true; }
      if (e.button === 0) this.fire();
    }, true);
    addEventListener('mouseup', e => { if (e.button === 2) { this.drag = false; this.aiming = false; } });
    addEventListener('mousemove', e => {
      if (!this.active || !this.drag || !this.ui.panel.hidden) return;
      const sensitivity = this.aiming ? .0012 : .0024;
      this.yaw -= e.movementX * sensitivity;
      this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch - e.movementY * sensitivity));
    });
    addEventListener('blur', () => {
      this.keys.clear(); this.drag = false;
      if (this.active && this.ui.panel.hidden && this.battle?.status === 'fighting')
        this.ui.show('Paused', 'Window lost focus.', [{ label: 'Resume', run: () => this.ui.close() }]);
    });
  }
  begin(kit) {
    this.finished = false;
    this.game.boardAttempt = null; this.game.enemyGrapple = null;
    this.kit = kit; this.active = true; this.yaw = 0; this.pitch = 0;
    this.aiming = false; this.drag = false; this.sway = { yaw: 0, pitch: 0 };
    this.oldShadows = this.game.renderer.shadowMap.enabled; this.game.renderer.shadowMap.enabled = true;
    this.game.keys.clear(); this.keys.clear(); this.game.dragging = false;
    this.game.portui.hide();
    if (this.game.maps.worldOpen) this.game.maps.toggleWorld();
    if (this.game.logui.open) this.game.logui.toggle(this.game.log);
    if (this.game.starchart.open) this.game.starchart.toggle();
    if (this.game.crewChat.open) this.game.closeCrewChat();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.06, 1800);
    this.ui = new AdventureUI(this);
    this.models = new Map(); this.fx = new BoardingFX({ scene: kit.actors || kit.scene }); this.fx.update([]);
    this.viewWeapon = new THREE.Group(); this.camera.add(this.viewWeapon); kit.scene.add(this.camera);
    this.hands = firstPersonHands(kit); this.viewWeapon.add(this.hands.group);
    this.held = {};
    for (const id of ['pistol', 'musket', 'sword']) {
      const model = weaponModel(id, kit); model.rotation.y = Math.PI;
      model.position.set(0.23, -0.23, -0.4); this.viewWeapon.add(model); this.held[id] = model;
    }
    document.body.classList.add('adventuring');
  }
  board(prize, defenders, defending = false) {
    if (this.active || !prize) return false;
    this.prize = prize; this.defending = defending;
    const enemyHull = { trader: 'schooner', indiaman: 'galleon', raider: 'brig', navy: 'corvette' }[prize.m.type] || 'brig';
    const enemyExperience = { trader: .05, indiaman: .3, raider: .4, navy: .7, ghost: .6 }[prize.m.type] || .25;
    this.battle = newBoarding(this.game.lootSeed, this.game.crew, defenders, {
      ownHull: this.game.hullId, enemyHull, enemyExperience, defending,
      experience: this.game.crewExperience, morale: this.game.morale,
    });
    this.ready = false;
    this.player = this.battle.player; this.layout = null;
    this.begin(battleScene(this.battle)); this.yaw = Math.PI / 2;
    for (const actor of this.battle.actors) if (actor !== this.player)
      this.models.set(actor.id, fighterModel(actor, this.kit));
    this.ui.show(defending ? 'Boarders over the rail!' : 'Grapples fast — take their deck',
      `${this.game.crew} ${crewRank(this.game.crewExperience).toLowerCase()} crew face ${defenders} ${crewRank(enemyExperience).toLowerCase()} opponents. Cross either gangway; C orders your crew to board or hold and cover. Right-drag / Z steadies aim and spends five seconds of slow-motion focus. Release aim to recover. 1 pistol, 2 musket, 3 sword; F fires. Guns can misfire: wait for the pan to clear. Death or reloading returns to ${this.game.checkpointName}.`,
      [{ label: 'Fight', run: async () => {
        this.game.checkpointReturn = true;
        await this.game.persist();
        this.ready = true;
        this.ui.close();
      } }]);
    return true;
  }
  ashore(port) {
    if (this.active) return false;
    const layout = townLayout(port.id);
    if (!layout) return false;
    this.layout = layout; this.battle = null;
    this.game.ship.speed = 0; this.game.anchorDown = true; this.game.course = null;
    this.player = { x: 0, z: -7, hp: 100 };
    this.begin(townScene(layout));
    this.viewWeapon.visible = false;
    return true;
  }
  fire() {
    if (!this.battle || !this.ui.panel.hidden) return;
    this.player.aiming = this.aiming;
    attack(this.battle, this.player, aimDirection(this.yaw + this.sway.yaw, this.pitch + this.sway.pitch));
  }
  orders() { if (this.battle) this.battle.order = this.battle.order === 'advance' ? 'hold' : 'advance'; }
  weapon(id) { if (this.battle) selectWeapon(this.player, id); }
  heal() {
    if (!this.battle || this.battle.status !== 'fighting' || !this.ui.panel.hidden) return;
    const result = useDressing(this.game.portVoyage, this.player.hp);
    if (!result) return;
    this.player.hp = result.hp; this.game.portVoyage = result.portVoyage;
    this.game.persist();
  }
  use() {
    if (!this.ui.panel.hidden) return;
    if (this.layout) { const service = nearService(this.layout, this.player); if (service) this.ui.service(service); }
  }
  leave() {
    this.game.renderer.shadowMap.enabled = this.oldShadows;
    this.active = false; this.keys.clear(); this.game.keys.clear();
    this.drag = false; this.aiming = false;
    this.ui.dispose(); this.kit.dispose(); document.body.classList.remove('adventuring');
    this.game.last = performance.now(); this.game.encounterClock = 90;
  }
  finish() {
    const g = this.game, battle = this.battle;
    if (battle.status === 'fighting' || this.finished) return;
    this.finished = true;
    if (battle.status === 'dead') {
      this.ui.show('Captain fallen', `Return to ${g.checkpointName}. All voyage progress since that checkpoint will be lost.`, [
        { label: 'Return to saved checkpoint', run: async () => {
          g.recoverySave = recoverySnapshot(g.snapshot());
          await g.persist();
          sessionStorage.setItem('saltstead-recovery', '1');
          location.reload();
        } },
      ]);
    } else {
      this.ui.show('The deck is yours', `${battle.surrendered ? 'They have struck their colours. ' : ''}${battle.losses} crew lost; ${battle.wounded} wounded recover aboard. Your surviving crew gain experience. Secure the prize and return to your ship.`, [
        { label: 'Secure the prize', run: async () => {
          g.crew = Math.max(0, g.crew - battle.losses);
          if (g.crew) g.crewExperience = victoryExperience(g.crewExperience, battle.initialEnemies, g.crew);
          g.checkpointReturn = false;
          this.leave(); this.finished = false;
          if (this.prize.id === 'flying-dutchman') g.finishDutchman();
          else { g.boardable = this.prize; g.boardPrize(true); }
          await g.persist();
        } },
      ]);
    }
  }
  frame(dt) {
    const k = this.keys;
    let combatDt = dt;
    if (this.ui.panel.hidden) {
      if (this.battle) combatDt *= focusStep(this.battle, dt, this.aiming && this.battle.phase !== 'grappling');
      this.yaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * dt * 1.6;
      this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch + ((k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0)) * dt));
      let x = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
      let z = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
      const length = Math.hypot(x, z) || 1; x /= length; z /= length;
      const speed = this.aiming ? 1.5 : this.layout ? 5 : 3.2;
      const dx = (z * Math.sin(this.yaw) - x * Math.cos(this.yaw)) * speed * combatDt;
      const dz = (z * Math.cos(this.yaw) + x * Math.sin(this.yaw)) * speed * combatDt;
      if (this.layout) moveBody(this.player, dx, dz, this.layout.bounds, this.layout.buildings);
      else if (this.battle.status === 'fighting' && this.battle.phase !== 'grappling')
        moveBoarder(this.battle.ground, this.player, dx, dz, this.battle.phase === 'secure' ? [] : this.battle.actors);
      if (this.battle) {
        this.player.moving = !!(x || z); this.player.aiming = this.aiming;
        stepBoarding(this.battle, combatDt);
      }
    }
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.fov = this.aiming ? 38 : 70; this.camera.updateProjectionMatrix();
    this.sway = this.battle ? aimSway(this.battle, this.aiming, this.player.moving) : { yaw: 0, pitch: 0 };
    const dir = aimDirection(this.yaw + this.sway.yaw, this.pitch + this.sway.pitch);
    const eye = this.layout ? 1.65 + this.kit.eyeOffset : 1.5 + this.kit.eyeOffset;
    this.camera.position.set(this.player.x, eye, this.player.z);
    this.camera.lookAt(this.player.x + dir.x, eye + dir.y, this.player.z + dir.z);
    if (this.battle) {
      updateBoardingView(this, this.ui.panel.hidden ? combatDt : 0);
    } else {
      this.townTime = (this.townTime || 0) + dt;
      this.kit.updateWater(this.townTime, this.camera);
      for (const worker of this.kit.workers) worker.animate(dt, false);
      for (const citizen of this.kit.people) {
        const phase = (this.townTime * .65 + citizen.phase) % 112;
        citizen.group.position.set(citizen.side * 5.5, 0, phase < 56 ? phase + 2 : 114 - phase);
        citizen.group.rotation.y = phase < 56 ? 0 : Math.PI;
        citizen.animate(dt, true);
      }
      const service = nearService(this.layout, this.player);
      this.ui.status.textContent = `${this.layout.name.toUpperCase()} · SHORE LEAVE\n${this.game.gold} gold · ${this.game.crew} crew · Checkpoint: ${this.game.checkpointName}`;
      const commission = this.game.portVoyage.active;
      if (commission) this.ui.status.textContent += `\nCommission → ${TOWNS[commission.to].name} · ${commission.sailed >= 1000 ? 'Passage recorded' : 'Set sail to earn payment'}`;
      this.ui.hint.textContent = service ? `E — ${service.name}` : 'WASD walk · right-drag look · E talk / trade · inn saves · tender at waterfront returns to ship';
    }
    this.game.renderer.render(this.kit.scene, this.camera);
  }
}
