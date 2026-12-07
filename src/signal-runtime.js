import {
  SIGNAL_REQUESTS, signalMethod, chooseRecipient, contactCanReceive,
  contactDistance, legalHostile, recipientChoices, targetChoices, alongside, HAIL_RANGE,
} from './signal-rules.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const EMPTY = () => ({ version: 1, active: null, claims: {}, offered: {} });
const KINDS = ['food', 'water', 'repair'];
const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 80
  && !['__proto__', 'constructor', 'prototype'].includes(value);
const stock = raw => Object.fromEntries(KINDS.map(kind => [kind,
  Number.isFinite(raw?.[kind]) ? Math.max(0, raw[kind]) : 0]));
const records = raw => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {})
  .filter(([id]) => safeId(id)).slice(0, 128).map(([id, value]) => [id, stock(value)]));

export function acceptSignalState(raw) {
  if (!raw || typeof raw !== 'object') return EMPTY();
  const active = raw.active, validActive = active && SIGNAL_REQUESTS[active.kind]
    && safeId(active.recipientId) && ['flags', 'lanterns', 'gun'].includes(active.method)
    && ['attention', 'awaiting', 'answered', 'transferring'].includes(active.phase);
  return { version: 1, claims: records(raw.claims), offered: records(raw.offered),
    active: validActive ? { kind: active.kind, method: active.method,
      recipientId: active.recipientId, targetId: safeId(active.targetId) ? active.targetId : null,
      phase: active.phase, elapsed: Math.max(0, Number.isFinite(active.elapsed) ? active.elapsed : 0),
      transferElapsed: Math.max(0, Number.isFinite(active.transferElapsed) ? active.transferElapsed : 0),
      ...(active.transferSent ? { transferSent: stock(active.transferSent) } : {}),
      lastSeen: active.lastSeen && Number.isFinite(active.lastSeen.x) && Number.isFinite(active.lastSeen.z)
        ? { x: active.lastSeen.x, z: active.lastSeen.z } : null } : null };
}

export class SignalRuntime {
  constructor(options = {}, saved = null) {
    this.options = options;
    this.state = acceptSignalState(saved);
    this.events = [];
  }

  contacts() {
    return (this.options.contacts?.() || []).map((contact) => {
      const claim = this.state.claims[contact.id];
      if (!claim) return contact;
      const bounded = Object.fromEntries(KINDS.map(kind => [kind,
        Math.min(claim[kind], Math.max(0, Number(contact.stocks?.[kind]) || 0))]));
      this.state.claims[contact.id] = bounded;
      return { ...contact, stocks: { ...bounded } };
    });
  }
  player() { return this.options.player?.() || { x: 0, z: 0, yaw: 0, speed: 0 }; }

  recipientOptions(kind, context = {}) {
    return recipientChoices(this.contacts(), kind, this.player(), this.ruleContext(context));
  }
  targetOptions(context = {}) { return targetChoices(this.contacts(), this.player(), context); }

  actions(context = {}) {
    const contacts = this.contacts(), player = this.player();
    return Object.values(SIGNAL_REQUESTS).map((action) => {
      const recipient = chooseRecipient(contacts, action.id, player, this.ruleContext(context));
      const target = action.id === 'assistance' ? contacts.find((c) => c.id === context.targetId) : null;
      let reason = '';
      if (this.state.active) reason = 'Another signal is still under way.';
      else if (!recipient) reason = 'No observable ship can receive that request.';
      else if (action.id === 'assistance' && !legalHostile(target, context))
        reason = 'Select an observed lawful hostile.';
      else if (action.id === 'assistance'
        && this.options.canEngage?.(recipient, target, context) === false) {
        reason = 'The selected ship cannot lawfully engage that target here.';
      }
      return { ...action, enabled: !reason, reason,
        recipient: recipient ? { id: recipient.id, name: recipient.name || recipient.id } : null,
        target: target ? { id: target.id, name: target.name || target.id } : null };
    });
  }

  ruleContext(context) {
    return { ...context, eligibleSupport: this.options.eligibleSupport };
  }

  request(kind, context = {}) {
    if (!SIGNAL_REQUESTS[kind]) return this.reject('Unknown signal.');
    if (this.state.active) return this.reject('Another signal is still under way; cancel it before changing orders.');
    const contacts = this.contacts(), player = this.player();
    const recipient = chooseRecipient(contacts, kind, player, this.ruleContext(context));
    const action = this.actions(context).find(item => item.id === kind);
    if (!action?.enabled) return this.reject(action?.reason || 'No observable ship can receive that signal.');
    const method = signalMethod(context);
    let targetId = context.targetId || null;
    if (kind === 'assistance') {
      const target = contacts.find((c) => c.id === targetId);
      if (!legalHostile(target, context)
        || this.options.canEngage?.(recipient, target, context) === false) {
        return this.reject('No identified lawful hostile is in contact.');
      }
    }
    this.state.active = {
      kind, method, recipientId: recipient.id, targetId,
      phase: method === 'gun' ? 'attention' : 'awaiting', elapsed: 0,
      lastSeen: { x: recipient.x, z: recipient.z }, transferElapsed: 0,
    };
    this.emit('sent', `${method === 'flags' ? 'Flags hoisted' : method === 'lanterns' ? 'Lanterns shown' : 'Blank gun fired'} for ${recipient.name || recipient.id}.`);
    return { ok: true, ...clone(this.state.active) };
  }

  reject(message) { this.emit('failed', message); return { ok: false, message }; }

  update(dt, context = {}) {
    const active = this.state.active;
    if (!active || !Number.isFinite(dt) || dt <= 0) return this.view();
    const step = Math.min(dt, 0.25);
    active.elapsed += step;
    const contacts = this.contacts(), player = this.player();
    const recipient = contacts.find((c) => c.id === active.recipientId);
    const target = contacts.find((c) => c.id === active.targetId);
    if (!recipient) return this.lose('The answering ship is no longer in sight.');
    active.lastSeen = { x: recipient.x, z: recipient.z };

    if (active.phase === 'awaiting' && active.elapsed >= 2) {
      if (!contactCanReceive(recipient, player, active.method, { ...context, now: context.now })) {
        return this.lose('No acknowledgement was observed.');
      }
      active.phase = 'answered';
      this.emit('answered', `${recipient.name || recipient.id} acknowledges and makes towards us.`);
    }
    if (active.phase === 'attention') {
      this.setIntent(recipient.id, { mode: 'rendezvous', target: player });
      if (contactDistance(recipient, player) <= HAIL_RANGE && recipient.visible && recipient.lineClear !== false) {
        active.phase = 'answered';
        this.emit('answered', `${recipient.name || recipient.id} closes to hail and receives the request.`);
      }
      return this.view();
    }
    if (active.phase !== 'answered' && active.phase !== 'transferring') return this.view();

    if (active.kind === 'assistance') {
      if (!legalHostile(target, context)
        || this.options.canEngage?.(recipient, target, context) === false) {
        return this.lose('The identified target is no longer a lawful hostile.');
      }
      this.setIntent(recipient.id, { mode: 'pursue', target });
    } else {
      this.setIntent(recipient.id, { mode: 'rendezvous', target: player });
      if (active.kind === 'provisions' && alongside(recipient, player)) this.transfer(step, recipient);
    }
    return this.view();
  }

  transfer(dt, donor) {
    const stocks = this.stockFor(donor);
    if (!stocks || !Object.values(stocks).some((n) => n > 0)) return this.finish('The donor has no stores left to transfer.');
    const active = this.state.active;
    active.phase = 'transferring';
    active.transferElapsed += dt;
    const ticks = Math.floor(active.transferElapsed / 2);
    const offered = this.state.offered[donor.id] || { food: 0, water: 0, repair: 0 };
    const sent = active.transferSent || (active.transferSent = { food: 0, water: 0, repair: 0 });
    const payload = {};
    let requested = 0;
    for (const kind of KINDS) {
      const due = Math.max(0, ticks * (kind === 'repair' ? 1 : 2) - (sent[kind] || 0));
      const grant = Math.min(stocks[kind] || 0, due);
      requested += grant;
      payload[kind] = (offered[kind] || 0) + grant;
    }
    if (requested <= 0) return;
    const result = this.options.receiveSupplies?.(payload, `signal:${donor.id}`) || { ok: false, accepted: {} };
    let totalAccepted = 0;
    for (const kind of KINDS) {
      const accepted = Math.max(0, result.accepted?.[kind] || 0);
      totalAccepted += accepted;
      stocks[kind] = Math.max(0, stocks[kind] - accepted);
      offered[kind] = (offered[kind] || 0) + accepted;
      sent[kind] = (sent[kind] || 0) + accepted;
    }
    this.state.offered[donor.id] = offered;
    if (totalAccepted === 0) return this.finish('Lockers are full — transfer complete.');
    if (result.ok && totalAccepted > 0) {
      this.emit('transfer', result.message || 'Stores pass slowly across the rail.');
    }
  }

  stockFor(donor) {
    if (!this.state.claims[donor.id]) this.state.claims[donor.id] = { ...(donor.stocks || {}) };
    return this.state.claims[donor.id];
  }

  setIntent(id, intent) { this.options.setIntent?.(id, intent); }
  finish(message) {
    this.emit('complete', message);
    if (this.state.active) this.setIntent(this.state.active.recipientId, null);
    this.state.active = null;
    return this.view();
  }
  cancel() { if (this.state.active) this.setIntent(this.state.active.recipientId, null); this.state.active = null; }
  lose(message) { this.emit('lost', message); this.cancel(); return this.view(); }
  emit(type, message) { this.events.push({ type, message }); }
  consumeEvents() { const out = this.events; this.events = []; return out; }
  intentFor(id) { return this.state.active?.recipientId === id ? clone(this.state.active) : null; }
  view() { return this.state.active ? clone(this.state.active) : null; }
  snapshot() { return clone(this.state); }
}

export function createSignalRuntime(options, saved) { return new SignalRuntime(options, saved); }
