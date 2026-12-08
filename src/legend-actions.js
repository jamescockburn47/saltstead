// Committed site actions. Timers belong to a named site and require the ship
// to keep station; a departing ship recalls its party without collecting gold.
import { DIVE_ZONES, diveRoll, ELDORADO_GOLD, SELKIE_DWELL_S, WHALE_RAM_HULL, zoneOf } from './legendfx.js';
import { dragonGone, HOARD_REACH } from './monsters.js';
import { newWhaleChallenge, stepWhaleChallenge } from './whale-challenge.js';

export function resetLegendActions(g) {
  g.diveTimer = 0; g.expTimer = 0; g.digTimer = 0; g.selkieDwell = 0;
  g.diveReady = false; g.expReady = false; g.hoardReady = false;
  g.fountainReady = false; g.bankReady = false;
  g.boardAttempt = null; g.enemyGrapple = null; g.boardable = null;
  g.kraken = null; g.krakenDone = false; g.dragon = null;
  g.zone = null; g.whaleChallenge = newWhaleChallenge(); g.storyRuntime?.reset();
}

export function updateLegendActions(g, dt, zoneId, nightness) {
  const heaveTo = Math.abs(g.ship.speed) < 1;
  g.diveReady = DIVE_ZONES.includes(zoneId) && heaveTo;
  if (g.diveTimer > 0) {
    if (!heaveTo || zoneId !== g.diveSite) {
      g.diveTimer = 0; g.say('Diving party recalled — keep station over the same wreck until they return.', 5);
    } else {
      g.diveTimer -= dt;
      if (g.diveTimer <= 0) {
        const n = g.diveCounts[g.diveSite] || 0, pay = diveRoll(g.lootSeed++, n);
        g.diveCounts[g.diveSite] = n + 1; g.gold += pay;
        const cargo = zoneId === 'ryugu' ? 'pearls from the Dragon Palace' : 'Spanish silver';
        g.say(`Divers aboard — ${pay} gold worth of ${cargo}. Further dives yield less.`, 7);
        g.logEvent(`Raised ${cargo}: ${pay} doubloons`);
        if (zoneId === 'ryugu' && g.grantRelic) g.grantRelic('ryugu-pearl');
        g.storyRuntime.award({site: zoneId, action: 'dive'}); g.persist();
      }
    }
  }
  g.expReady = zoneId === 'el-dorado' && heaveTo && !g.won.includes('el-dorado');
  if (g.expTimer > 0) {
    if (!g.expReady) { g.expTimer = 0; g.say('Longboat recalled — hold the expedition’s offshore rendezvous.', 5); }
    else if ((g.expTimer -= dt) <= 0) {
      g.won.push('el-dorado'); g.gold += ELDORADO_GOLD;
      g.say(`EL DORADO — the longboat returns laden with ${ELDORADO_GOLD} gold from the river expedition.`, 10);
      g.logEvent(`Found El Dorado: ${ELDORADO_GOLD} gold`);
      g.storyRuntime.award({site: 'el-dorado', action: 'expedition'}); g.persist();
    }
  }
  g.bankReady = zoneId === 'davy-jones' && heaveTo && g.gold > 0;
  if (zoneId !== g.lastZoneId) { g.fountainUsed = false; g.lastZoneId = zoneId; }
  g.fountainReady = zoneId === 'fountain-of-youth' && heaveTo && !g.fountainUsed
    && (!g.story.completed.includes(zoneId) || g.hull.rig < 1 || g.hull.hull < 1 || g.crippled);
  if (zoneId === 'selkie-skerries' && g.anchorDown && nightness > .5 && !g.selkieJoined) {
    g.selkieDwell = (g.selkieDwell || 0) + dt;
    if (g.selkieDwell >= SELKIE_DWELL_S) {
      g.selkieJoined = true;
      const room = g.crew < g.hullDef.berths;
      if (room) { g.crewExperience = (g.crewExperience * g.crew + 1) / (g.crew + 1); g.crew++; }
      g.say(room ? 'A SELKIE signs your articles — a master sailor and a covenant with the northern sea.'
        : 'Your berths are full. The SELKIE entrusts her sealskin promise to your captain instead.', 10);
      g.logEvent('Earned the Selkie covenant at anchor by night');
      if (g.grantRelic) g.grantRelic('selkie-covenant');
      g.storyRuntime.award({site: zoneId, action: 'recruited'}); g.persist();
    }
  } else g.selkieDwell = 0;
  g.whaleChallenge ||= newWhaleChallenge();
  const whale = stepWhaleChallenge(g.whaleChallenge, dt, g.ship, g.spec, zoneId === 'white-whale');
  if (whale.warning) g.say('WHITE WHALE — she fixes her charge! Five seconds: turn and sail clear of her line.', 7);
  if (whale.hit) {
    g.hull.hull = Math.max(0, g.hull.hull - WHALE_RAM_HULL); g.ship.speed *= .5;
    if (g.hull.hull <= 0) g.sufferHoling('the White Whale’s ram');
    else { g.say('The whale strikes the hull — change course before her next charge!', 7); g.persist(); }
  }
  if (whale.evaded) g.storyRuntime.award({site: 'white-whale', action: 'evaded', chargeMissed: true}, true);
  g.hoardReady = false;
  if (g.dragonZone === 'dragons-wales' && g.dragon && dragonGone(g.dragon) && !g.won.includes('dragons-wales')) {
    const crag = zoneOf('dragons-wales');
    g.hoardReady = heaveTo && Math.hypot(g.ship.x - crag.x, g.ship.z - crag.z) < HOARD_REACH;
  }
}
