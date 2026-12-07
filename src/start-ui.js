import { homeChoices, startingAnchorage } from './starts.js';

const $ = id => document.getElementById(id);
const displayName = choice => choice.id === 'sainte-marie' ? 'Île Sainte-Marie'
  : choice.id === 'spithead' ? 'Spithead'
    : choice.id.replaceAll('-', ' ').replace(/\b\w/g, c => c.toUpperCase());

function card(choice, select) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = `home-card ${choice.faction}`;
  button.innerHTML = `<span class="home-region">${choice.region}</span><strong>${choice.character}</strong>
    <span class="home-name">${displayName(choice)}</span>
    <span class="home-advantage"><b>Opening:</b> ${choice.advantage}</span>
    <span class="home-drawback"><b>Cost:</b> ${choice.drawback}</span>
    <span class="home-objective"><b>First orders:</b> ${choice.firstObjective}</span>
    <span class="home-help"><b>Help available:</b> ${choice.help}</span><em>Begin here</em>`;
  button.addEventListener('click', () => select(choice));
  return button;
}

// bootTitle owns new-game creation. The capture step makes home the required second choice.
export function setupStartChooser() {
  const chooser = $('sidechoice'), panel = $('homechoice'), grid = $('homecards'), heading = $('homeheading');
  let selected = null, armedSide = null;
  function showHomes(side) {
    selected = null; armedSide = null; grid.replaceChildren();
    heading.textContent = side === 'navy' ? 'Choose your station' : 'Choose your haven';
    $('homeintro').textContent = side === 'navy'
      ? 'Your station is your service command. Other naval ports admit you while your commission stands; neutral quays trade with both flags.'
      : 'Your haven is your command. Other pirate havens admit you, but only home issues your operations; neutral quays trade under truce.';
    for (const choice of homeChoices(side)) grid.append(card(choice, picked => {
      selected = picked; armedSide = side; $(`btn${side}`).click();
    }));
    panel.hidden = false; chooser.classList.add('home-stage');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  for (const side of ['pirate', 'navy']) {
    $(`btn${side}`).addEventListener('click', event => {
      if (armedSide === side && selected?.faction === side) { armedSide = null; return; }
      event.preventDefault(); event.stopImmediatePropagation(); showHomes(side);
    }, true);
  }
  $('homeback').addEventListener('click', () => {
    selected = null; panel.hidden = true; chooser.classList.remove('home-stage');
    chooser.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  return faction => {
    if (!selected || selected.faction !== faction) throw new Error('Choose your home before sailing.');
    return startingAnchorage(selected.id, faction);
  };
}
