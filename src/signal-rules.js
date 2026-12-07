// Period signalling rules. Pure: observation and delivery are explicit inputs.
import { dxWrap } from './earth.js';
export const SIGNAL_RANGE = Object.freeze({ flags: 3200, lanterns: 1800, gun: 2600 });
export const HAIL_RANGE = 90;
export const ALONGSIDE_RANGE = 18;

export const SIGNAL_REQUESTS = Object.freeze({
  assistance: { id: 'assistance', label: 'Request assistance' },
  provisions: { id: 'provisions', label: 'Request provisions' },
  meeting: { id: 'meeting', label: 'Arrange meeting' },
});

export function signalMethod(context = {}) {
  const visibility = Number.isFinite(context.visibility) ? context.visibility : 1;
  if (context.daylight !== false && visibility >= 0.35) return 'flags';
  if (context.daylight === false && visibility >= 0.22) return 'lanterns';
  return 'gun';
}

export function contactDistance(contact, player) {
  return Math.hypot(dxWrap(player.x ?? 0, contact.x ?? Infinity),
    (contact.z ?? Infinity) - (player.z ?? 0));
}

export function contactCanReceive(contact, player, method, context = {}) {
  if (!contact?.id || !contact.observed || contact.sunk || contact.looted) return false;
  const age = Math.max(0, context.now - (contact.observedAt ?? context.now));
  if (age > 120 || contactDistance(contact, player) > SIGNAL_RANGE[method]) return false;
  if (method === 'gun') return contact.audible !== false && contact.lineClear !== false;
  return contact.visible === true && contact.lineClear !== false;
}

export function protectedMerchant(target) {
  return target?.faction === 'merchant' || ['trader', 'indiaman'].includes(target?.type);
}

export function legalHostile(target, context = {}) {
  if (!target?.id || !target.observed || target.sunk || target.looted) return false;
  if (protectedMerchant(target) || context.innerTruce) return false;
  return target.hostile === true || ['raider', 'pirate'].includes(target.type);
}

export function supportRole(contact, request, context = {}) {
  if (!contact || context.eligibleSupport?.(contact, request) === false) return false;
  if (request === 'assistance') return contact.type === 'navy'
    && ['navy-patrol', 'navy-corvette'].includes(contact.profile);
  if (request === 'provisions') return !!contact.stocks
    && Object.values(contact.stocks).some((n) => n > 0);
  return contact.type === 'navy' || contact.associate === true || !!contact.stocks;
}

export function chooseRecipient(contacts, request, player, context = {}) {
  const choices = recipientChoices(contacts, request, player, context);
  return context.recipientId ? choices.find(c => c.id === context.recipientId) || null : choices[0] || null;
}

export function recipientChoices(contacts, request, player, context = {}) {
  const method = signalMethod(context);
  return (contacts || [])
    .filter((c) => contactCanReceive(c, player, method, context))
    .filter((c) => supportRole(c, request, context))
    .map((c) => ({ contact: c, distance: contactDistance(c, player) }))
    .sort((a, b) => a.distance - b.distance || a.contact.id.localeCompare(b.contact.id))
    .map(row => row.contact);
}

export function targetChoices(contacts, player, context = {}) {
  return (contacts || []).filter(contact => legalHostile(contact, context))
    .map(contact => ({ contact, distance: contactDistance(contact, player) }))
    .sort((a, b) => a.distance - b.distance || a.contact.id.localeCompare(b.contact.id))
    .map(row => row.contact);
}

export function alongside(contact, player) {
  if (contactDistance(contact, player) > ALONGSIDE_RANGE) return false;
  const relative = Math.hypot(
    (contact.speed ?? 0) * Math.sin(contact.yaw ?? 0) - (player.speed ?? 0) * Math.sin(player.yaw ?? 0),
    (contact.speed ?? 0) * Math.cos(contact.yaw ?? 0) - (player.speed ?? 0) * Math.cos(player.yaw ?? 0));
  return relative <= 1.2 && Math.abs(Math.cos((contact.yaw ?? 0) - (player.yaw ?? 0))) > 0.85;
}
