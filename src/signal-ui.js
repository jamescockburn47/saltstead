import * as THREE from 'three';
import { SIGNAL_REQUESTS } from './signal-rules.js';
import './signals.css';

export function buildSignalRig() {
  const group = new THREE.Group();
  group.name = 'period-signal-rig';
  const poleMat = new THREE.MeshPhongMaterial({ color: 0x332317, flatShading: true });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 3.3, 6), poleMat);
  pole.position.y = 1.65;
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xf0d49a, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.62, 3, 1), flagMat);
  flag.position.set(0.55, 2.7, 0); flag.visible = false;
  const lanterns = new THREE.Group();
  for (const [x, y] of [[-0.34, 2.7], [0.34, 2.25]]) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc15c }));
    light.position.set(x, y, 0); lanterns.add(light);
  }
  lanterns.visible = false;
  const gunFlash = new THREE.PointLight(0xffb34d, 0, 10, 2);
  gunFlash.position.set(0, 0.8, -1.5);
  group.add(pole, flag, lanterns, gunFlash);
  return { group, flag, lanterns, gunFlash, flashUntil: 0 };
}

export function setSignalRig(rig, signal, now = performance.now() / 1000) {
  if (!rig) return;
  rig.flag.visible = signal?.method === 'flags';
  rig.lanterns.visible = signal?.method === 'lanterns';
  if (signal?.method === 'gun' && signal.elapsed < 0.4) rig.flashUntil = now + 0.18;
  rig.gunFlash.intensity = now < rig.flashUntil ? 10 : 0;
  rig.group.visible = !!signal;
}

export class SignalUI {
  constructor({ runtime, context = () => ({}), mount = document.body }) {
    this.runtime = runtime;
    this.context = context;
    this.selections = {};
    this.el = document.createElement('section');
    this.el.className = 'signal-menu';
    this.el.hidden = true;
    this.el.innerHTML = '<div class="signal-menu__head"><strong>Signals</strong><button aria-label="Close signals">×</button></div><div class="signal-menu__actions"></div><p class="signal-menu__note">Flags by day, lanterns by night. A blank gun only draws attention.</p>';
    this.el.querySelector('button').onclick = () => this.hide();
    mount.append(this.el);
  }

  show() { this.el.hidden = false; this.render(); }
  hide() { this.el.hidden = true; }
  toggle() { this.el.hidden ? this.show() : this.hide(); }
  choice(kind, recipients, targets) {
    const prior = this.selections[kind] || {};
    const recipientId = recipients.some(c => c.id === prior.recipientId)
      ? prior.recipientId : recipients[0]?.id || null;
    const targetId = targets.some(c => c.id === prior.targetId) ? prior.targetId : targets[0]?.id || null;
    return this.selections[kind] = { recipientId, targetId };
  }
  select(label, choices, value, change) {
    const wrap = document.createElement('label'); wrap.textContent = `${label} `;
    const select = document.createElement('select');
    for (const contact of choices) {
      const option = document.createElement('option'); option.value = contact.id;
      option.textContent = contact.name || contact.id; option.selected = contact.id === value;
      select.append(option);
    }
    select.disabled = !choices.length; select.onchange = () => change(select.value);
    wrap.append(select); return wrap;
  }
  render() {
    const box = this.el.querySelector('.signal-menu__actions');
    box.replaceChildren();
    const active = this.runtime.view();
    if (active) {
      const cancel = document.createElement('button');
      cancel.textContent = `Cancel ${SIGNAL_REQUESTS[active.kind]?.label.toLowerCase() || 'current signal'}`;
      cancel.onclick = () => { this.runtime.cancel(); this.hide(); };
      box.append(cancel);
      return;
    }
    for (const base of Object.values(SIGNAL_REQUESTS)) {
      const common = this.context(), recipients = this.runtime.recipientOptions(base.id, common);
      const targets = base.id === 'assistance' ? this.runtime.targetOptions(common) : [];
      const selected = this.choice(base.id, recipients, targets);
      const requestContext = { ...common, ...selected };
      const action = this.runtime.actions(requestContext).find((item) => item.id === base.id) || base;
      const row = document.createElement('div'); row.className = 'signal-menu__request';
      row.append(this.select('To', recipients, selected.recipientId, value => {
        this.selections[base.id].recipientId = value; this.render();
      }));
      if (base.id === 'assistance') row.append(this.select('Target', targets, selected.targetId, value => {
        this.selections[base.id].targetId = value; this.render();
      }));
      const button = document.createElement('button');
      button.textContent = action.label; button.disabled = !action.enabled;
      button.onclick = () => {
        this.runtime.request(action.id, requestContext);
        this.hide();
      };
      row.append(button);
      if (!action.enabled) {
        const reason = document.createElement('small'); reason.textContent = action.reason || 'Request unavailable.';
        row.append(reason);
      }
      box.append(row);
    }
  }
  destroy() { this.el.remove(); }
}
