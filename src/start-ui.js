import { START_PORTS, startPortInfo, startingAnchorage } from './starts.js';

export function setupStartChooser() {
  const select = document.getElementById('startport');
  const detail = document.getElementById('startdetail');
  for (const groupName of [...new Set(START_PORTS.map(p => p.region))]) {
    const group = document.createElement('optgroup'); group.label = groupName;
    for (const choice of START_PORTS.filter(p => p.region === groupName)) {
      const port = startPortInfo(choice.id);
      if (!port) continue;
      const option = document.createElement('option');
      option.value = choice.id; option.textContent = port.name; group.append(option);
    }
    select.append(group);
  }
  const describe = () => {
    detail.textContent = startPortInfo(select.value)?.pitch
      || 'Port Royal for the Black Flag; Spithead for the King’s Colours. Choose a port, then your flag.';
  };
  select.addEventListener('change', describe); describe();
  return faction => startingAnchorage(select.value, faction);
}
