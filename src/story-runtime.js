import { acceptStory, acceptDiveCounts, completeStory, storyModifiers, storyStatus, storyObjective } from './story.js';
import { newStoryVoyage, stepStoryVoyage, markStorySalvage } from './story-voyage.js';
import { StoryUI } from './story-journal.js';
import { legendAt, zoneOf } from './legendfx.js';
import { worldToLatLon } from './earth.js';

export class StoryRuntime {
  constructor(game, save) {
    this.game = game; this.runtime = newStoryVoyage(); this.fired = false;
    game.story = acceptStory(save?.story, game.won);
    game.diveCounts = acceptDiveCounts(save?.diveCounts);
    game.storyMods = storyModifiers(game.story);
    game.storyUI = new StoryUI(game);
    this.journal = game.storyUI;
    game.storyTools = this; // harbour services use the same runtime instance
    this.button = document.createElement('button'); this.button.id = 'story-button';
    this.button.textContent = 'Broken Atlas · F2';
    this.button.style.cssText = 'position:fixed;right:112px;top:26px;z-index:21;padding:8px 12px;color:#e8d8b4;background:#172a31df;border:1px solid #a68b54;border-radius:4px;font:13px Georgia,serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)';
    this.button.onclick = () => this.toggleJournal(); document.body.appendChild(this.button);
    this.hint = document.createElement('aside'); this.hint.id = 'story-objective'; this.hint.hidden = true;
    this.hint.style.cssText = 'position:fixed;left:18px;bottom:68px;z-index:50;max-width:390px;padding:9px 12px;background:#12252ae8;border-left:2px solid #b69a61;color:#e8dfc9;font:13px/1.45 Georgia,serif;pointer-events:none';
    document.body.appendChild(this.hint);
    // Construct before Adventure so neither the sea nor shore consumes F2.
    for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
      if (e.code === 'F2') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (type === 'keydown' && !e.repeat) this.toggleJournal();
        return;
      }
      if (!game.storyUI.open) return;
      e.stopImmediatePropagation();
      if (type === 'keydown' && e.code === 'Escape') { e.preventDefault(); game.storyUI.hide(); }
      if (type === 'keydown' && e.code === 'Tab') {
        const buttons = [...game.storyUI.wrap.querySelectorAll('button:not(:disabled)')];
        const first = buttons[0], last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }, true);
  }
  toggleJournal() {
    const g = this.game;
    if (g.adventure?.active && g.adventure.battle) { g.say('Finish the boarding fight before opening the atlas.', 4); return; }
    if (g.adventure?.ui?.busy) { g.say('Finish the current harbour transaction first.', 4); return; }
    if (g.adventure?.active) g.adventure.leave();
    g.keys?.clear?.(); g.adventure?.keys.clear();
    g.storyUI.toggle();
  }
  reset() { this.runtime = newStoryVoyage(); this.fired = false; }
  markShot() { this.fired = true; }
  markSalvage(site) {
    const g = this.game;
    if (site === 'mary-celeste') return this.award({ site, action: 'salvage' });
    if (site === 'bermuda-triangle') {
      if (this.runtime.current?.site !== site) this.tick(0);
      markStorySalvage(this.runtime, site);
      g.say('The derelict’s atlas fragment is aboard. Sail at least 200 metres and escape the Triangle alive to claim it.', 8);
    }
    return null;
  }
  award(event, persist = false) {
    const g = this.game, result = completeStory(g.story, event);
    if (!result) return null;
    const before = storyStatus(g.story).seals;
    g.story = result.story; g.storyMods = storyModifiers(g.story);
    if (!g.won.includes(result.completed)) g.won.push(result.completed);
    g.gold += result.reward.gold;
    if (g.crew > 0) g.crewExperience = Math.min(1, (g.crewExperience || 0) + result.reward.crewExperience);
    const status = storyStatus(g.story);
    const text = `Atlas proof: ${result.reward.relic} · +${result.reward.xp} XP`
      + (result.reward.gold ? ` · +${result.reward.gold} gold` : '')
      + (status.seals > before ? ` · regional chapter sealed (${status.seals}/4)` : '')
      + (status.finale ? ' · THE BROKEN ATLAS IS RESTORED' : '');
    g.say(text, 9); g.logEvent(text);
    if (persist) g.persist(); // Game.persist reports its own storage failure.
    return result;
  }
  tick(dt) {
    const g = this.game, ll = worldToLatLon(g.ship.x, g.ship.z), zone = legendAt(ll.lat, ll.lon);
    const site = zone?.legend.id || null, center = site ? zoneOf(site) : null;
    const event = stepStoryVoyage(g.story, { site, x: g.ship.x, z: g.ship.z,
      centerX: center?.x, centerZ: center?.z, r: center?.r, dt,
      anchorDown: g.anchorDown, grounded: g.aground, hull: g.hull.hull, fired: this.fired }, this.runtime);
    this.fired = false;
    this.button.title = site ? storyObjective(site) : 'Legend objectives, earned relics and shipwright charters';
    if (event) this.award(event, true);
    this.hint.hidden = !site;
    if (site) {
      const done = g.story.completed.includes(site), trial = this.runtime.current;
      let progress = '';
      if (trial?.site === site) progress = trial.kind === 'rim-passage'
        ? ` Rim circuit ${Math.min(100, Math.floor(Math.abs(trial.arc) / 2.2 * 100))}% · keep outside the core.`
        : trial.kind === 'escape' ? (trial.salvaged ? ` Fragment aboard · ${Math.floor(trial.sailed)}/200 m sailed; reach open water.` : ' Find and salvage a deserted ship.')
        : ` Inner passage ${Math.floor(Math.min(20, trial.seconds))}/20 s · then clear the far boundary.`;
      if (g.diveTimer > 0) progress = ` Divers return in ${Math.ceil(g.diveTimer)} s. Keep station.`;
      if (g.expTimer > 0) progress = ` Longboat returns in ${Math.ceil(g.expTimer)} s. Keep station.`;
      if (site === 'selkie-skerries') progress = ` Night watch ${Math.min(25, Math.floor(g.selkieDwell || 0))}/25 s at anchor.`;
      this.hint.textContent = done ? `${zone.legend.name} · Atlas proof secured. F2 shows your next chapter.`
        : `${zone.legend.name} · ${storyObjective(site)}${progress}`;
    }
  }
}
