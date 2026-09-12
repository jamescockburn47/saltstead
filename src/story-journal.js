import { LEGENDS } from './legends.js';
import { legendSite } from './legend-sites.js';
import { storyStatus, storyModifiers, storyHullAccess, STORY_SITES, STORY_EFFECTS } from './story.js';
const names = Object.fromEntries(LEGENDS.map(l => [l.id, l.name]));
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Overlay is intentionally independent of the voyage's input loop. Game owns
// opening/closing it and whether the voyage pauses, just as it owns the chart.
export class StoryUI {
  constructor(game, onNavigate = null) {
    this.game = game; this.onNavigate = onNavigate || (id => {
      const site = legendSite(id); if (site) game.maps.onCourse(site.lat, site.lon);
    }); this.open = false;
    this.wrap = document.createElement('section');
    this.wrap.id = 'story-journal'; this.wrap.hidden = true;
    this.wrap.setAttribute('role', 'dialog'); this.wrap.setAttribute('aria-modal', 'true');
    this.wrap.setAttribute('aria-label', 'The Broken Atlas story journal');
    this.wrap.style.cssText = 'position:fixed;inset:5vh 5vw;z-index:1000;background:#111f25f7;color:#eadbc0;border:1px solid #b18b51;border-radius:7px;padding:24px;overflow:auto;box-shadow:0 10px 90px #000c;font:16px Georgia,serif;max-width:1150px;margin:auto;';
    this.wrap.addEventListener('click', e => {
      const button = e.target.closest('button'); if (!button) return;
      if (button.dataset.close !== undefined) this.hide();
      else if (button.dataset.site && this.onNavigate) { this.hide(); this.onNavigate(button.dataset.site); }
    });
    this.wrap.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); this.hide(); }
      if (e.key === 'Tab') {
        const buttons = [...this.wrap.querySelectorAll('button:not(:disabled)')];
        const first = buttons[0], last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    });
    document.body.appendChild(this.wrap);
  }
  show() {
    const s = storyStatus(this.game.story), mods = storyModifiers(s);
    this.previousFocus = document.activeElement; this.open = true; this.wrap.hidden = false;
    this.wrap.innerHTML = `<button data-close style="float:right;padding:9px 16px">Return aboard · Esc</button>
      <p style="letter-spacing:.18em;color:#bc9c61;margin-top:0">THE BROKEN ATLAS · CAPTAIN’S JOURNAL</p>
      <h1 style="font-size:32px;margin:.4em 0">Four waters. One drowned atlas.</h1>
      <p>The four pirate havens keep fragments of a route to the Dragon King’s vault. Earn two different proofs in a region to restore its chapter. Choose your own route: three regional seals open the final offering at Davy Jones’ Locker.</p>
      <p><strong>${s.completed.length}/20 proofs · ${s.seals}/4 chapter seals · ${s.xp} captain XP · rank ${s.rank}${s.finale ? ' · ATLAS RESTORED' : ''}</strong></p>
      <p>Relics aboard: +${Math.round((mods.speed - 1) * 100)}% sailing speed · ${Math.round((1 - mods.reload) * 100)}% faster gun reload · ${Math.round((1 - mods.rigDamage) * 100)}% less rig damage · ${Math.round((1 - mods.repairCost) * 100)}% cheaper yard repairs. Every new proof adds 2.5 points of crew experience.</p>
      <p>Shipwright’s commissions: ${['brig', 'corvette', 'frigate', 'galleon'].map(id => {
        const a = storyHullAccess(s, id, this.game.hullDef?.id);
        return `${id}: ${a.allowed ? 'charter earned (gold price still due)' : escape(a.reason)}`;
      }).join(' · ')}</p>
      ${s.chapters.map(c => `<section style="border-top:1px solid #66767a;padding-top:12px;margin-top:22px">
        <h2 style="margin:.4em 0">${escape(c.name)} · ${c.proofs}/2 proofs ${c.complete ? '✓ sealed' : ''}</h2>
        <p>${escape(c.pitch)} Haven contact: ${escape(names[c.haven])}.</p>
        ${STORY_SITES.filter(site => site.chapter === c.id).map(site => {
          const won = s.completed.includes(site.id), effect = STORY_EFFECTS[site.effect];
          return `<article style="padding:12px 0;border-top:1px solid #344950">
            ${!won && this.onNavigate ? `<button data-site="${site.id}" style="float:right;padding:7px;margin:0 0 8px 12px">Chart objective</button>` : ''}
            <h3 style="margin:0 0 6px">${won ? '✓ ' : ''}${escape(names[site.id])}${won ? ' · completed' : ''}</h3>
            <p style="margin:4px 0">${escape(site.objective)}</p>
            <small style="color:#c7b596">${site.xp} XP${site.gold ? ` · ${site.gold} gold` : ' · site rewards'} · ${escape(site.relic)}: ${Math.round(effect.amount * 1000) / 10}% ${escape(effect.name)} (${Math.round(effect.cap * 100)}% total cap).</small>
          </article>`;
        }).join('')}</section>`).join('')}
      <p style="color:#aabcc0">Visits and rumours earn no completion. Proofs, relics and experience share your voyage save and return to the inn checkpoint when your captain dies.</p>`;
    this.wrap.querySelector('button').focus();
  }
  hide() { this.open = false; this.wrap.hidden = true; this.previousFocus?.focus?.(); }
  toggle() { if (this.open) this.hide(); else this.show(); }
}
