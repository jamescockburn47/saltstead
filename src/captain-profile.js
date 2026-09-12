// Names are display text, never credentials or HTML. Absent legacy names stay
// null in storage; the UI supplies friendly defaults only when needed.
export function cleanName(value, limit = 32) {
  if (typeof value !== 'string') return null;
  const name = value.normalize('NFC').replace(/[^\p{L}\p{N} '\-]/gu, '')
    .replace(/\s+/g, ' ').trim().slice(0, limit).trim();
  return name || null;
}

export function voyageNames(save, auth) {
  return {
    captainName: cleanName(save?.captainName, 24) || cleanName(auth?.name, 24) || 'Sea Rover',
    shipName: cleanName(save?.shipName, 32) || cleanName(auth?.shipName, 32) || 'The Sea Rover',
  };
}

export function shipLabel(name, hull, flag) {
  return `${cleanName(name) || 'The Sea Rover'} · ${hull.name} · ${hull.guns} gun${hull.guns > 1 ? 's' : ''} a side · ${flag}`;
}
