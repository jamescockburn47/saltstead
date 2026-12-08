import { nearestAdmittedPort, prizeServiceFor } from './port-policy.js';
import { deckCameraDistance, frameNewHull } from './ship-camera.js';
import { ambientHunterProfile, npcBroadside, applyNpcShot, applyNpcShotToMerchant } from './sea-engagements.js';
import { profileFor } from './traffic-profile.js';
import { VoyageV2, nearestService } from './v2-runtime.js';
import { walkInterior } from './captain-layout.js';
import { cannonPrompt, createCombatPrompt } from './combat-prompts.js';
import { StoryRuntime } from './story-runtime.js';
import { StarterRuntime } from './starter-runtime.js';
import { initialiseStarter, starterCredit, completeStarter } from './starter.js';
import { storyHullAccess } from './story.js';
import { updateLegendActions, resetLegendActions } from './legend-actions.js';
// Saltstead — the game loop lives here.
// One planet, one sloop (so far), wind, waves, a walkable moving deck, a
// helm, guns, the trade lanes, the legends, and a third-person camera.
// docs/DESIGN.md is the contract; every pure system this file wires together
// is guarded by its own scripts/verify-*.mjs check.

import * as THREE from 'three';
import { Ocean } from './ocean.js';
import { buildShip, buildHand } from './ship.js';
import { buildCaptain } from './captain.js';
import { isWarden, loadTabAuth } from './identity.js';
import { voyageNames, shipLabel } from './captain-profile.js';
import { FoamLayer } from './foamlayer.js';
import { SkyFx } from './skyfx.js';
import {
  newShipState, stepShip, shipAttitude, beaches, oarSpeed, breakerEffect,
} from './shipphysics.js';
import { oarMode, oarPosts, oarLength, oarStroke, towOffset } from './oars.js';
import { frameFor, clampToDeck, localToWorld, gunPosts, holdFor, crewPosts } from './shipframe.js';
import { CABLE_DEPTH, canLetGo, snubSpeed, swingToWind } from './anchor.js';
import { pilotOrder, pilotClearance } from './helm-pilot.js';
import { HarbourPilot } from './harbour-pilot.js';
import { MooringLines } from './mooring-lines.js';
import { route as laneRoute } from './lanes.js';
import { seaLeg } from './searoute.js';
import { windAt } from './wind.js';
import { currentAt } from './currents.js';
import {
  stormWindAt, stormFieldAt, stormBandAt, canvasRisk, REEF_WIND, REEF_TRIM,
} from './storms.js';
import { BELL_S, bellEvent, spectacleLine, passageStats, RECORD_KM } from './watchbill.js';
import {
  newMorale, moveMorale, driftMorale, moraleReload, moraleBoard,
  yarnFor, disputeFor, resolveDispute, festerDispute, FESTER_S,
} from './yarns.js';
import {
  heatFromPlunder, coolHeat, hunterDue, hunterBerth, jettisonPlan,
  SPRINT_S, SPRINT_MULT, CHASE_OVER_R,
} from './chase.js';
import { FISH_SPEED, STRIKE_S, biteAfter, catchFor } from './fishing.js';
import { drillGain, drillReload, DRILL_S, DRILL_COOL, GUNNERY_MAX } from './gundrill.js';
import { accrueWear, seamDue, seamSpots, seamDecay, FIX_REACH } from './carpenter.js';
import { chipLog, newReckoning, castReckoning, stepReckoning, fixReckoning } from './reckoning.js';
import { SURVEY_R, SURVEY_MIN_SALE, markCell, surveyValue, acceptSurvey } from './survey.js';
import {
  flotsamNear, crateValue, bottleLead, raftSouls, HOOK_R, BOTTLE_R, RAFT_R,
} from './flotsam.js';
import { FlotsamLayer } from './flotsamlayer.js';
import { LEGENDS } from './legends.js';
import { HARBOURED } from './harbour.js';
import { decide as helmWatch, PILOT_R, stormLookout } from './helmwatch.js';
import { RESCUE_R, GRATITUDE } from './survivors.js';
import { HULLS, hullById, nextHull, prevHull, buyHull } from './shipyard.js';
import { sailPower, wrapAngle, optimalTrim, trimEfficiency, tackSign, IRONS, crewRudder } from './sailing.js';
import { effectiveEncounterDist, watchMultiplier, nextWatchLevel, paceReadout, helmAnnouncement, formatEta } from './voyage-pace.js';
import { regionAt, nearestCurrentName, routeEtaSeconds } from './ocean-regions.js';
import { SeaSignsLayer } from './sea-signslayer.js';
import { SpyglassUI } from './spyglass.js';
import { ParleyUI } from './parley-ui.js';
import { portEventFor, recordPortMemory } from './port-economy.js';
import { rosterBonuses } from './tavern-recruits.js';
import { sirenHelmPull, newUmibozuState, stepUmibozuNerve } from './myth-mechanics.js';
import { omenAt } from './myth-omens.js';
import { discoverRumour, chartRumourMarks } from './myth-rumours.js';
import { awardRelic, relicBonuses } from './myth-relics.js';
import { waveHeight } from './waves.js';
import { TerrainLayer } from './terrain.js';
import { HarbourLayer } from './harbourlayer.js';
import { ShoreDecorLayer } from './shoredecorlayer.js';
import { Sky } from './sky.js';
import { DAY_LENGTH, solarState, lunarState, moonPhase } from './skymath.js';
import { EXPOSURE_BASE, exposureTarget, glitterSource, moonBrightness, bioGlow } from './lightrig.js';
import { decideTier, fpsVerdict, median, SETTLE_S, WINDOW_S } from './gfxprobe.js';
import { MapUI } from './mapui.js';
import { bootTitle } from './title.js';
import { logVisit, logPlay } from './telemetry.js';
import { loadGame, saveGame, snapshotSave } from './save.js';
import { MerchantLayer } from './merchantlayer.js';
import { WildlifeLayer } from './wildlifelayer.js';
import { FlockLayer } from './flocklayer.js';
import { flockGate } from './wildlife.js';
import { FleetLayer } from './fleetlayer.js';
import { canTakePrize, START_CREW, PRIZE_CREW, MIN_CREW, FLEET_MAX } from './fleet.js';
import { lootRoll, chestRoll } from './plunder.js';
import { findDigSite, digDist, DIG_RADIUS, DIG_TIME } from './treasure.js';
import {
  latLonToWorld, worldToLatLon, coastDistGame, elevation, gaitFactor, COAST_CAP,
  encounterGait, ENCOUNTER_FAR, isLand, wrapX, dxWrap,
} from './earth.js';
import { windProfile, seaBandsFor, skyDressing, WIND_FLOOR } from './weather.js';
import {
  setSeaBands, RIVER_STATE, setShoreSampler, easeWaveAxes, setWaveAxes,
  waveAxisFor, breaking, waveBandDir,
} from './waves.js';
import { CoastMapLayer } from './coastmaplayer.js';
import { WAKE_MAX } from './wake.js';
import { WakeMapLayer } from './wakemaplayer.js';
import { cineEligible, cineShot, cinePose, CINE_RANGE } from './cinecam.js';
import { makeEntry, pushEntry, acceptLog, fmtPos } from './shiplog.js';
import { crewPersona, crewContext } from './crewchat.js';
import { talkCrew } from './brainclient.js';
import {
  nearestHaven, inAnchorage, sellFleet, canHire, HAND_COST, fenceRate,
} from './port.js';
import { PortUI } from './portui.js';
import { canSight, takeSight, sightText } from './navigation.js';
import { StarChartUI } from './starchartui.js';
import { LogUI } from './logui.js';
import { TYPES, NAVY_SHOAL, LOOKOUT_R, compassPoint } from './merchants.js';
import { factionOf, canBoardType, signalAnswer, escortBerth } from './faction.js';
import { startingAnchorage } from './starts.js';
import { setupStartChooser } from './start-ui.js';
import { LIVERIES } from './livery.js';
import { collideShips, ramSeverity } from './collide.js';
import {
  GUN_RANGE, reloadTime, beamBearing, inArc, rollHit, newHullState, applyShot,
  speedFactor, isSinking, NAVY_RELOAD, founderCost,
  wreckSpoils, CRIPPLED_HULL,
  repairCost,
} from './combat.js';
import {
  legendAt, triangleDepth, compassJitter, TRIANGLE_GLOOM, whirlpoolPull,
  WHIRL_RIG_RATE, deadAir, DIVE_TIME, EXPEDITION_TIME,
  dutchmanSails, dutchmanCargo, zoneOf,
  WHIRL_ZONES, DEADAIR_ZONES, KRAKEN_ZONES, DRAGON_ZONES,
  STORM_ZONES, STORM_GLOOM, STORM_WIND_MULT,
  ROC_GOLD,
} from './legendfx.js';
import {
  newKraken, stepKraken, shootKrakenArm, krakenDrag, krakenOver, KRAKEN_LOOT,
  newDragon, stepDragon, dragonVulnerable, woundDragon, dragonGone, DRAGON_RAKE,
  DRAGON_HIT, HOARD_GOLD,
} from './monsters.js';
import { CombatLayer } from './combatlayer.js';
import { MonsterLayer } from './monsterlayer.js';
import { LegendLayer } from './legendlayer.js';
import { unit2 } from './noise.js';
import { installKiosk } from './kiosk.js';
import { feedbackOpen, setupFeedback } from './feedback-ui.js';
import { moodFor } from './shanties.js';
import { ShantyBox } from './shantybox.js';
import { TitleScene } from './titlescene.js';
import { runShowreel, stopShowreel } from './showreel.js';
import { Adventure } from './adventure.js';
import { resumeSnapshot } from './voyage-checkpoint.js';
import { acceptPortVoyage, advanceCommission } from './port-voyage.js';
import { updateGrapples } from './boarding-watch.js';
import { recruitExperience } from './boarding-skill.js';
import { TOWNS, acceptCargo } from './town.js';
import { encounterAllowed, encounterBerth, ENCOUNTER_INTERVAL } from './encounters.js';

// swallow the browser's own chrome gestures + auto-fullscreen on first touch
installKiosk();

const POS_NAMES = [
  [IRONS, 'In irons'],
  [0.87, 'Close-hauled'],
  [1.9, 'Beam reach'],
  [2.7, 'Broad reach'],
  [Math.PI + 0.01, 'Running'],
];

class Game {
  // save: an acceptSave()-vetted meta or null; auth: the identity blob;
  // newFaction: the side chosen at the title for a FRESH voyage (a continue
  // reads its flag from the save; old saves read as pirates)
  constructor(save = null, auth = null, newFaction = null, departure = null) {
    const recovering = !!save?.checkpointReturn;
    save = resumeSnapshot(save);
    this.auth = auth;
    Object.assign(this, voyageNames(save, auth));
    // the flag you sail under (faction.js): the pirate's edge is her own
    // hull — speed and plunder; the navy's is the squadron — the G signal
    this.faction = save?.faction || (newFaction === 'navy' ? 'navy' : 'pirate');
    this.fac = factionOf(this.faction);
    this.assist = new Map();   // corvette id -> raider id (the signal's orders)
    this.assistCool = new Map(); // corvette id -> seconds to her next broadside
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    document.getElementById('app').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fc3e8);
    this.scene.fog = new THREE.Fog(0x8fc3e8, 120, 620);

    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);

    this.sky = new Sky(this.scene);
    // SPAWN INTO THE GOLDEN HOUR, ON A NEAR-FULL MOON (2026-07-26). A new
    // voyage used to open mid-morning (0.35) under a high sun — the one hour
    // of the day where the sun's road on the water is weakest, so the first
    // thing a player ever saw was the sea at its most ordinary.
    //
    // 5.68 days is TWO numbers at once, and both matter:
    //  - the .68 is the hour: sun 24 deg and falling, so the glitter corridor
    //    is already lit at the title-to-sea cut, deepens as she settles, and
    //    the sun is down 2.2 minutes later (sunset is 0.755, the day is 30 s
    //    short of half an hour).
    //  - the 5 is the DAY, and it buys the moon. Phase runs on a 12-day month
    //    (skymath MOON_MONTH_DAYS), so 5.68 days puts it at 0.473 — a hair
    //    before full, which is the phase that rises just BEFORE the sun sets.
    //    Measured: she comes up over the horizon 1.3 minutes in and is high
    //    over dark water by the time the sun has gone. A new moon would have
    //    been the same arithmetic and an empty night sky.
    // So the opening sequence is: the sun's road, the moon rising into it,
    // sunset, then the moon's own corridor — inside the first four minutes.
    this.dayStart = DAY_LENGTH * 5.68;

    this.ocean = new Ocean(this.scene);
    this.ocean.setLens(this.camera.fov, this.renderer.domElement.height);
    this.wakemap = new WakeMapLayer(this.renderer);
    this.ocean.setWakeMap(this.wakemap.rt.texture);
    this.foam = new FoamLayer(this.scene, 220); // four emitters need the slots
    this.skyfx = new SkyFx(this.scene); // the VISIBLE weather: clouds + rain
    this.terrain = new TerrainLayer(this.scene);
    this.harbours = new HarbourLayer(this.scene);
    this.shoreDecor = new ShoreDecorLayer(this.scene); // trees + hamlets by latitude

    // Fresh voyages use the chosen safe anchorage; continuation restores the
    // saved ship below. Home waters remain Port Royal or Spithead by flag.
    this.home = save ? startingAnchorage(save.startingPort, this.faction)
      : (departure || startingAnchorage(null, this.faction));
    this.startingPort = this.home.id;
    const spawn = latLonToWorld(this.home.lat, this.home.lon);
    this.ship = newShipState(spawn.x, spawn.z);
    this.ship.yaw = this.home.yaw;
    this.ship.trim = 0.5;
    this.gold = 0;
    this.treasureMap = null;   // { seed, lat, lon } — the X on the charts
    this.digTimer = 0;
    this.lootSeed = 1;         // rolls forward with every prize taken
    this.crew = START_CREW;    // every new captain starts with a helmsman
    this.savedFleet = 0;       // prizes to restore once the scene exists
    this.log = [];             // the ship's log — the voyage writes itself
    this.banked = 0;           // consigned to Davy Jones' vault, forever
    this.won = [];             // one-shot legends already claimed (save-persistent)
    // ---- the passage layer (docs/PASSAGE.md) ----
    this.heat = 0;             // how loudly the sea talks about you (chase.js)
    this.gunnery = 0;          // the drilled crews' edge (gundrill.js)
    this.morale = newMorale(); // the ship's temper (yarns.js)
    this.fishCatch = 0;        // the well — sold at the next port call
    this.seamWear = 0;         // heavy weather working the planking (carpenter.js)
    this.seamsOpen = 0;
    this.surveyed = [];        // the running survey's inked cells (survey.js)
    this.surveySold = 0;
    this.bests = null;         // the brag sheet's record passage
    if (save) {
      this.ship.x = save.ship.x; this.ship.z = save.ship.z;
      this.ship.yaw = save.ship.yaw; this.ship.trim = save.ship.trim;
      this.dayStart = save.skyT; // the voyage resumes under the same sky
      this.gold = save.gold;
      this.treasureMap = save.map;
      this.lootSeed = save.lootSeed;
      this.crew = save.crew;
      this.savedFleet = save.fleet;
      this.log = acceptLog(save.log);
      this.banked = save.banked || 0;
      this.won = save.won || [];
      this.heat = save.heat || 0;
      this.gunnery = save.gunnery || 0;
      this.morale = save.morale ?? newMorale();
      this.fishCatch = save.fishCatch || 0;
      this.seamWear = save.seamWear || 0;
      this.seamsOpen = save.seamsOpen || 0;
      this.surveyed = acceptSurvey(save.surveyed);
      this.surveySold = save.surveySold || 0;
      this.bests = save.bests || null;
    }
    // session-local passage state: the watch bill, the chase, the lines,
    // the reckoning, the drill and the mast's quarrels
    this.passage = null;       // { seed, n, bellT, prev, t0, km } while a course is set
    this.chaseId = null;       // the hunter astern, if the heat raised one
    this.sprintUntil = 0;      // the jettison's lightened sprint
    this.lines = false;        // handlines out (fishing.js)
    this.lineState = null;
    this.fishSeed = 1;
    this.drillT = 0;           // a running gun drill's clock
    this.drillCool = 0;
    this.reckoning = null;     // the navigator's book (reckoning.js)
    this.castSeed = 1;
    this.dispute = null;       // { until } while the deck waits on the captain
    this.reefWarned = false;
    this.flotsamList = [];
    this.flotsamTaken = new Set();
    this.saveClock = 12; // first autosave soon after boarding
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persist();
    });
    this.coastDist = COAST_CAP;
    this.overLand = false;
    // the shore-aware sea: the coast map bakes signedCoastGame around the
    // ship; the ocean shader and the CPU wave evaluator read the SAME field
    // (calming + shore-parallel waves, waves.js)
    this.coastMap = new CoastMapLayer(this.ship.x, this.ship.z);
    setShoreSampler(this.coastMap.sampler);
    this.ocean.setCoastMap(this.coastMap);
    this.oars = false; // sweeps out: the wind-proof crawl (O)
    this.shoalWater = false;
    this.geoClock = 0;
    this.aground = false;
    this.brkHail = 0;   // cooldown on the helm watch hailing a breaker (Phase D)
    // other ships at sea ({x, z} world coords) — multiplayer peers and NPC
    // merchants land here; the encounter gait reads it every frame
    this.contacts = [];
    this.merchants = new MerchantLayer(this.scene);
    this.hailed = new Set(); // ships the lookout has already sung out
    this.wildlife = new WildlifeLayer(this.scene);
    this.flock = new FlockLayer(this.scene);
    this.flotsam = new FlotsamLayer(this.scene); // the sea's own post (flotsam.js)
    this.seaSigns = new SeaSignsLayer(this.scene);
    this.spyglass = new SpyglassUI();
    this.parley = new ParleyUI(this);
    this.watchLevel = 1; this.keepWay = false; this.helmVoiceState = null; this.lastHelmOrder = null; this.lastRegion = null;
    this.portMemory = save?.portMemory || {}; this.crewTraits = save?.crewTraits || [];
    this.hiredRecruitIds = new Set(); this.launchShowcase = null; this.lastNightness = 0;
    this.relics = save?.relics || []; this.mythRumours = save?.mythRumours || {};
    this.helmLashed = false; this.umibozuState = newUmibozuState(); this.lastOmenId = null; this.gunFiredThisFrame = false;
    this.fleet = new FleetLayer(this.scene);
    this.fleet.restore(this.savedFleet, this.ship.x, this.ship.z, this.ship.yaw, save?.v2?.prizes);
    this.lastPrizeId = null; // the stripped hull still alongside (capture window)
    this.toast = { text: '', until: 0 };

    // ---- the fighting ship (combat.js) ----
    // YOUR rig and hull — damage rides the save, so a refresh never repairs
    // her (the wreck rule would be toothless otherwise)
    this.hull = newHullState();
    if (save) { this.hull.rig = save.dmgRig; this.hull.hull = save.dmgHull; }
    this.crippled = save?.crippled || false; // foundered once: the next holing WRECKS her
    this.shotKind = 'round';    // R swaps round (sink her) / chain (slow her)
    this.gunCool = 0;
    this.shotSeed = this.lootSeed * 977 + 1; // deterministic, like every roll
    this.navyCool = new Map();  // corvette id -> seconds to her next broadside
    this.combatFx = new CombatLayer(this.scene);

    // ---- the legends, live (legendfx.js / monsters.js) ----
    this.zone = null;           // the legend zone the ship is inside, if any
    this.kraken = null;
    this.krakenDone = false;    // it strikes once a session, win or flee
    this.dragon = null;
    this.dutchmanTaken = false; // her cargo is once a session too
    this.dutchmanBoardable = false;
    this.diveN = 0;             // dives this visit to the Plate Fleet
    this.diveTimer = 0;
    this.expTimer = 0;          // the El Dorado expedition clock
    this.monsterFx = new MonsterLayer(this.scene);
    this.legendFx = new LegendLayer(this.scene);
    // the hull you sail — a rung of the shipwright's ladder (shipyard.js),
    // remembered by the save; the yard at an admitted port swaps it
    this.hullDef = hullById(save?.hull || 'sloop');
    this.hullId = this.hullDef.id;
    this.spec = this.hullDef.spec;
    this.shipFrame = frameFor(this.spec);
    // saves from before the berth ladder tightened may carry more hands
    // than the hull now sleeps — the surplus went ashore
    this.crew = Math.min(this.crew, this.hullDef.berths);
    // the player's hull wears her SIDE's colours (livery.js) — black and
    // blood-red under the skull, or blue-black and buff under the ensign
    const built = buildShip({ ...this.hullDef, livery: LIVERIES[this.faction] });
    this.shipGroup = built.group;
    this.shipGroup.rotation.order = 'YXZ';
    this.setSail = built.setSail;
    this.setRelics = built.setRelics;
    if (this.setRelics && this.relics?.length) this.setRelics(this.relics);
    this.setLantern = built.setLantern;
    this.setAnchor = built.setAnchor;
    this.setHelm = built.setHelm;
    this.setRelics = built.setRelics;
    if (this.setRelics && this.relics?.length) this.setRelics(this.relics);
    this.anchorDown = !!save?.anchorDown; // she rides where you left her
    this.setAnchor(this.anchorDown);
    this.scene.add(this.shipGroup);
    this.riseMastLight();
    this.riseHoldLight(this.hullDef);

    this.warden = isWarden(auth); // the harbourmaster's own standing
    if (this.warden) this.crew = this.hullDef.berths; // a full watch, so a hand answers the chart
    this.captain = buildCaptain(this.warden);
    this.cap = { x: 0, z: -2.2, facing: 0, moving: false };
    this.captain.group.position.set(this.cap.x, this.shipFrame.deck.y, this.cap.z);
    this.shipGroup.add(this.captain.group);

    this.mode = 'walk'; // 'walk' | 'helm' | 'below'
    this.wind = { from: 2.3, speed: 7 };
    // wind direction + strength now come from the procedural field (wind.js),
    // sampled at the ship each frame; the live Open-Meteo layer was retired for
    // determinism. weatherState stays 'clear' until the storms plan drives it.
    this.weatherState = 'clear';
    this.stormField = { weatherState: 'clear', gloom: 0, seaScale: 1, danger: 0 };
    this.gloom = 0;
    this.swell = 1;                          // legacy scalar: max of the two bands
    this.seaBands = { swell: 0.6, chop: 1 }; // the two-population sea (waves.js)
    // the sea's own headings (waves.js): SNAPPED to the wind on the first
    // weather tick, then eased. Without the snap a new sailor would sail into
    // a sea running at whatever bearing the module was left on, and wait a
    // quarter of an hour for the rollers to come round.
    this.seaAxisSet = false;
    this.cam = { yaw: Math.PI * 0.85, pitch: 0.32, dist: deckCameraDistance(this.spec), targetDist: deckCameraDistance(this.spec) };
    this.fpv = false; // Z — the captain's eye (Marsstead's rover view, afloat)

    // the marketing lens (showreel.js): photoCam pins the camera, weatherLock
    // stops live weather overwriting a beat's forced sky
    this.photoCam = null;
    this.weatherLock = false;
    this.showreel = (opts) => runShowreel(this, opts);
    this.showreelStop = () => stopShowreel(this);

    // THE SHIP'S BAND (shanties.js decides, shantybox.js plays): the crew's
    // own music, synthesised — the repertoire follows the flag. The context
    // unlocks inside the first gesture (the autoplay law); unlock() is
    // idempotent, so whichever of the two listeners fires second is a no-op.
    this.music = new ShantyBox();
    this.hostileDist = Infinity; // refreshed where the hunter block looks about
    const unlockMusic = () => this.music.unlock();
    addEventListener('keydown', unlockMusic, { once: true });
    addEventListener('pointerdown', unlockMusic, { once: true });

    this.keys = new Set();
    addEventListener('keydown', (e) => {
      if (typingInField()) return; // the feedback box eats its own keystrokes
      this.keys.add(e.code);
      if (e.code === 'KeyE') this.onE();
      if (e.code === 'KeyT') this.toggleTiller();
      if (e.code === 'KeyF' && !e.repeat) this.fireGuns();
      if (e.code === 'KeyR' && !e.repeat) this.toggleShot();
      if (e.code === 'KeyQ' && !e.repeat) this.toggleAnchor();
      if (e.code === 'KeyY' && !e.repeat) this.wardenMaterialise();
      if (e.code === 'KeyJ' && !e.repeat) this.wardenTeleport();
      if (e.code === 'KeyG' && !e.repeat) this.signalSquadron();
      if (e.code === 'KeyV' && !e.repeat) this.toggleQuality();
      if (e.code === 'KeyC' && !e.repeat) this.belayCourse();
      if (e.code === 'KeyB' && !e.repeat) this.hailCrew();
      if (e.code === 'KeyO' && !e.repeat) this.toggleOars();
      if (e.code === 'KeyX' && !e.repeat) this.jettisonCargo();
      if (e.code === 'KeyK' && !e.repeat) this.startDrill();
      if (e.code === 'KeyP' && !e.repeat) this.toggleLines();
      if (e.code === 'KeyU' && !e.repeat) this.heaveChipLog();
      if (e.code === 'KeyI' && !e.repeat) this.toggleMusic();
      if (e.code === 'KeyZ' && !e.repeat) this.toggleEye();
      if (e.code === 'Digit1' && !e.repeat) this.callDispute(1);
      if (e.code === 'Digit2' && !e.repeat) this.callDispute(2);
      if (e.code === 'Period' && !e.repeat) this.cycleWatchPace();
      if (e.code === 'Comma' && !e.repeat) this.toggleKeepWay();
      if (e.code === 'Tab' && !e.repeat) { e.preventDefault(); this.toggleSpyglass(); }
      if (e.code === 'Digit4' && !e.repeat) this.parley?.openForNearest();
      if (e.code === 'Digit5' && !e.repeat) this.toggleLashHelm();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    this.dragging = false;
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', () => { this.dragging = true; });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      this.cam.yaw -= e.movementX * 0.005;
      this.cam.pitch = Math.max(this.mode === 'below' ? -.8 : 0.08, Math.min(1.25, this.cam.pitch + e.movementY * 0.004));
    });
    addEventListener('wheel', (e) => {
      // the far stop clears a galleon's truck — the flag must be zoomable-to
      this.cam.targetDist = Math.max(4, Math.min(72, this.cam.targetDist + e.deltaY * 0.01));
    });
    this.setupTouch();
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
      // the glitter lobe's roughness depends on how much sea one pixel covers
      this.ocean.setLens(this.camera.fov, this.renderer.domElement.height);
    });

    this.hud = {
      speed: document.getElementById('speed'),
      pos: document.getElementById('pointofsail'),
      trim: document.getElementById('trimfill'),
      windArrow: document.getElementById('windarrow'),
      windSpeed: document.getElementById('windspeed'),
      hint: document.getElementById('hint'),
      latlon: document.getElementById('latlon'),
      gait: document.getElementById('gaitbadge'),
      legend: document.getElementById('legendbadge'),
      gold: document.getElementById('gold'),
      toast: document.getElementById('toast'),
      weather: document.getElementById('weather'),
      crew: document.getElementById('crewn'),
      fleet: document.getElementById('fleetn'),
      guns: document.getElementById('guns'),
      damage: document.getElementById('shipdamage'),
      shipname: document.getElementById('shipname'),
      trimOpt: document.getElementById('trimopt'),
      courseTick: document.getElementById('coursetick'),
      tackTick: document.getElementById('tacktick'),
      paceControls: document.getElementById('pacecontrols'),
      watchBtn: document.getElementById('watchbtn'),
      keepWayBtn: document.getElementById('keepwaybtn'),
    };
    this.hud.shipname.textContent = shipLabel(this.shipName, this.hullDef, this.fac.tag);
    this.hud.watchBtn?.addEventListener('click', () => this.cycleWatchPace());
    this.hud.keepWayBtn?.addEventListener('click', () => this.toggleKeepWay());
    this.combatPrompt = createCombatPrompt(document.body);
    this.combatPrompt.root.classList.add('hud');

    this.maps = new MapUI();
    // the warden's far writ lives ON the chart: shift-click anywhere on the
    // world map and the ship stands there in the nearest safe water — the
    // coast-inspection tool, using the map every captain already knows
    if (this.warden) {
      this.maps.onWrit = (lat, lon) => {
        if (this.goTo(lat, lon)) this.maps.toggleWorld();
      };
      // the warden's chart says so on its own caption
      const cap = document.querySelector('#worldmap .cap');
      if (cap) cap.textContent = 'click — set a course · SHIFT-CLICK — the far writ (teleport anywhere) · '
        + 'scroll or pinch — zoom · drag — pan · M, Esc, ✕ or tap outside — close';
    }
    // the chart SETS the helmsman's course: click the world chart with a
    // hand aboard and she sails there (helmsman.js) while you work the deck
    this.course = null;
    this.route = null;
    this.helmStopped = false;
    this.autoSweeps = false;
    this.routeLeg = 0;
    this.handbackMode = null; // the helm watch's last verdict (helmwatch.js)
    this.handbackReason = '';
    this.courseFromPilotage = false; // course set from harbour/shoal water — don't belay it there
    this.maps.onCourse = (lat, lon, options = {}) => {
      if (!options.tracking) this.v2?.quarryPilot.stop();
      if (this.crew < 1) {
        this.say('No hand aboard to take the helm — sign crew at a port, then set your course', 6);
        return false;
      }
      const selected = latLonToWorld(lat, lon);
      const harbour = this.harbourPilot?.courseTarget(selected, options.tracking);
      const w = harbour?.point || selected;
      const origin = this.harbourPilot?.courseOrigin() || this.ship;
      const route = laneRoute(origin.x, origin.z, w.x, w.z, pilotClearance(this.spec));
      if (!route?.length) {
        this.say('NO SAFE SEA ROUTE — choose reachable water or a harbour approach. The existing course is unchanged.', 8);
        return false;
      }
      if (this.harbourPilot && !this.harbourPilot.courseAccepted(harbour?.destination)) return false;
      this.route = route;
      this.course = { ...route[route.length - 1] };
      this.helmStopped = false;
      this.autoSweeps = false;
      this.routeLeg = 0;
      // Retain the departure flag for voyage context; it no longer exempts
      // harbour routes from coastline safety.
      this.courseFromPilotage = this.coastDist < PILOT_R;
      this.maps.course = worldToLatLon(this.course.x, this.course.z);
      // the chart inks the whole laid road, and the log reads the ROUTED
      // distance — round the capes, not through them
      this.maps.routeLL = this.route.map((p) => worldToLatLon(p.x, p.z));
      this.maps.routeLeg = 0;
      let d = 0, ax = this.ship.x, az = this.ship.z;
      for (const p of this.route) { d += Math.hypot(dxWrap(ax, p.x), p.z - az); ax = p.x; az = p.z; }
      const dxw = dxWrap(this.ship.x, w.x); // the short way across the world seam
      const legs = this.route.length > 1 ? ` in ${this.route.length} legs` : '';
      const watch = this.crew === 1
        ? ' — one hand: he lashes the wheel to cleat her sheets coarse; a second hand would trim her true'
        : '';
      if (!options.tracking) this.say(`COURSE SET — the helmsman lays her for the ${compassPoint(this.ship.x, this.ship.z, this.ship.x + dxw, w.z)}, `
        + `${Math.max(1, Math.round(d / 1000))} km by the log${legs}${watch} (C belays it; the wheel overrides)`, 8);
      if (!options.tracking) this.logEvent('Set a course on the chart — a hand takes the helm');
      if (Math.hypot(dxWrap(w.x, this.course.x), w.z - this.course.z) > 5) {
        this.say('COURSE SET to safe water off the selected shore — the chart marks the actual approach.', 8);
      }
      // the passage begins: the watch bill's bells (watchbill.js) strike
      // while she sails this course in open water; arrival makes the brag
      // sheet if the road was long enough
      if (!options.tracking) this.passage = {
        seed: (this.lootSeed * 131 + this.route.length * 17 + Math.round(d)) % 99991,
        n: 0, bellT: 0, prev: null, t0: this.t, km: d / 1000,
      };
      return true;
    };
    this.starchart = new StarChartUI();
    this.logui = new LogUI();
    this.port = null; // { haven, dist } refreshed with the geography
    this.portui = new PortUI(() => this.sellPrizes(), () => this.hireHand(),
      () => this.repairShip(), () => this.buyShip());
    // the crew's voices (crewchat.js + the brain on the EVO): B hails the
    // nearest hand; each berth keeps her own chat log for the session
    this.crewChat = { open: false, hand: 0, waiting: false, logs: new Map() };
    this.crewChatEl = {
      wrap: document.getElementById('crewchat'),
      who: document.getElementById('crewchatwho'),
      log: document.getElementById('crewchatlog'),
      input: document.getElementById('crewchatinput'),
    };
    document.getElementById('crewchatsend').addEventListener('click', () => this.sendCrewChat());
    document.getElementById('crewchatclose').addEventListener('click', () => this.closeCrewChat());
    this.crewChatEl.input.addEventListener('keydown', (e) => {
      if (e.code === 'Enter') this.sendCrewChat();
      if (e.code === 'Escape') this.closeCrewChat();
      e.stopPropagation();
    });
    // the weather-turn and landfall log entries fire on TRANSITIONS
    this.loggedWeather = this.weatherState;
    this.atSea = null; // null until first geography sample settles it
    this.wasAground = false;
    addEventListener('keydown', (e) => {
      if (e.repeat || typingInField()) return;
      if (e.code === 'KeyL') this.logui.toggle(this.log);
      if (e.code === 'KeyN') this.toggleStars();
      if (e.code === 'Escape') {
        if (this.starchart.open) this.starchart.toggle();
        if (this.logui.open) this.logui.toggle(this.log);
        if (this.portui.open) this.portui.hide();
        if (this.crewChat.open) this.closeCrewChat();
        if (this.spyglass?.active) this.spyglass.toggle(false);
        if (this.parley?.open) this.parley.close();
      }
    });

    // THE GRAPHICS PROBE (gfxprobe.js — the Spire's tier method): open at
    // the tier this machine can honestly carry. Key 'saltstead-gfx2' holds
    // the tri-state (fine / plain chosen by hand, auto-plain remembered by
    // the watchdog); the legacy always-written 'saltstead-gfx' key is
    // ignored — it recorded the old default, not a choice.
    this.gfxWatch = { t: 0, frames: [], span: 0, manual: false, pixelDropped: false };
    const gfxSig = {
      // a hand-chosen tier is forever; the watchdog's auto-plain EXPIRES
      // after 3 days (stored as auto-plain@<epoch-day>) — one bad session
      // (battery saver, a background tab, an old build's compile stall)
      // must not brand a fast machine for life. A legacy bare 'auto-plain'
      // counts as expired: the machine gets a fresh trial.
      stored: (() => {
        const raw = localStorage['saltstead-gfx2'];
        if (raw === 'fine' || raw === 'plain') return raw;
        if (typeof raw === 'string' && raw.startsWith('auto-plain@')) {
          const day = parseInt(raw.slice(11), 10);
          const today = Math.floor(Date.now() / 86400000);
          if (Number.isFinite(day) && today - day < 3) return 'auto-plain';
        }
        return null;
      })(),
      touchPrimary: typeof matchMedia === 'function'
        ? matchMedia('(pointer: coarse)').matches : false,
      webgpu: null,
      rendererStr: (() => {
        try {
          const gl = this.renderer.getContext();
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
        } catch { return null; }
      })(),
      deviceMemory: navigator.deviceMemory ?? null,
      cores: navigator.hardwareConcurrency ?? null,
    };
    const opening = decideTier(gfxSig);
    this.applyQuality(opening.tier);
    // an auto-chosen plain tier is SAID, once she's under way — the player
    // must know the full sea exists and that V is the key to it
    if (opening.tier === 'plain' && opening.why !== 'chosen') {
      const why = {
        'remembered-slow': 'a past session lagged',
        'software-gl': 'no GPU found',
        'low-memory': 'low memory',
        'few-cores': 'few cores',
        touch: 'touch device',
        'no-webgpu': 'old graphics drivers',
      }[opening.why] || 'detected';
      setTimeout(() => this.say(
        `PLAIN graphics (${why}) — V tries the full sea, and your choice is kept`, 8), 5000);
    }
    // the WebGPU adapter answers async — refine ONLY the optimistic default
    // (a stored choice or a hard signal already settled it). Only an
    // EXPLICIT null adapter may downgrade: a slow answer on a busy load is
    // not evidence of old metal (the 1.5 s timeout-as-verdict misjudged
    // fast machines with crowded browsers — 2026-07-24). If the promise
    // never resolves we stay optimistic and the fps watchdog stands guard.
    if (opening.why === 'unprobed' && navigator.gpu?.requestAdapter) {
      navigator.gpu.requestAdapter().then((adapter) => {
        if (adapter) return; // fine confirmed — nothing to change
        const v = decideTier({ ...gfxSig, webgpu: false });
        if (v.tier !== this.gfxQuality) this.applyQuality(v.tier);
      }).catch(() => {});
    }

    this.t = 0;
    this.last = performance.now();
    this.cargo = acceptCargo(save?.cargo);
    this.crewExperience = save?.crewExperience || 0;
    this.portVoyage = acceptPortVoyage(save?.portVoyage);
    const starterInit = initialiseStarter(save?.starter, this.hullId, this.crew);
    this.starter = starterInit.starter; this.crew = starterInit.crew;
    this.storyRuntime = new StoryRuntime(this, save);
    this.dutchmanTaken = this.story.completed.includes('flying-dutchman');
    this.selkieJoined = this.story.completed.includes('selkie-skerries');
    this.v2 = new VoyageV2(this, save);
    this.checkpointName = save?.checkpointName || `${this.home.name} departure`;
    this.checkpoint = save?.checkpoint || this.snapshot();
    this.encounterClock = 90;
    this.adventure = new Adventure(this);
    this.starterTools = new StarterRuntime(this);
    this.harbourPilot = new HarbourPilot(this);
    this.mooringLines = new MooringLines(this.scene);
    if (starterInit.migrated && save) {
      // Carry the migration into the return point without relocating it.
      this.checkpoint = { ...this.checkpoint,
        starter: this.starter.stage === 'done' ? this.starter
          : initialiseStarter(this.checkpoint.starter, hullById(this.checkpoint.hull).id, this.checkpoint.crew).starter,
        crew: Math.max(1, this.checkpoint.crew || 0) };
      this.persist();
    }
    this.checkpointReturn = false;
    if (recovering) {
      this.logEvent(`Returned to ${this.checkpointName} after a lost or interrupted boarding.`);
      this.persist();
    }
    const shoreButton = document.createElement('button');
    shoreButton.id = 'portashore'; shoreButton.textContent = 'Take the tender ashore · explore the town';
    shoreButton.addEventListener('click', () => this.adventure.ashore(this.port.haven));
    this.portui.btnLeave.before(shoreButton);
    if (!save) {
      this.logEvent(`Weighed anchor off ${this.home.name} under ${this.fac.tag} \u2014 the voyage begins`);
      // a fresh captain gets the survival doctrine before the sea does
      showBriefingFor(this.hullDef);
      // ...and the doctrine of the flag overhead
      setTimeout(() => this.say(this.faction === 'navy'
        ? 'Protect the trade lanes and your squadron. H opens your orders; G opens the signal book. Help must see or hear you.'
        : 'Keep your company prosperous and your chosen haven independent. H opens your first operation and the victualling book.', 10), 800);
    }
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---- the touch deck (index.html #touchui) ----
  // On a coarse-pointer machine the on-screen pad and cluster appear: HOLD
  // buttons feed the same key set the keyboard does (so WASD keeps its dual
  // walk/helm meaning for free), TAP buttons call the same handlers. One
  // finger on the sea drags the camera; two fingers pinch the zoom.
  setupTouch() {
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (!coarse) return;
    document.body.classList.add('touch');
    const hold = (id, code) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch { /* already captured */ }
        this.keys.add(code);
      });
      const up = () => this.keys.delete(code);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };
    hold('tkW', 'KeyW'); hold('tkA', 'KeyA'); hold('tkS', 'KeyS'); hold('tkD', 'KeyD');
    const tap = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
    };
    tap('tkE', () => this.onE());
    tap('tkT', () => this.toggleTiller());
    tap('tkF', () => this.fireGuns());
    tap('tkQ', () => this.toggleAnchor());
    tap('tkM', () => this.maps.toggleWorld());

    // the camera under fingers: one drags the look, two pinch the distance
    const el = this.renderer.domElement;
    let drag = null, pinch = null;
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        drag = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        pinch = null;
      } else if (e.touches.length === 2) {
        drag = null;
        pinch = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      e.preventDefault(); // the canvas is touch-action:none; no page scroll
      if (e.touches.length === 1 && drag) {
        const t0 = e.touches[0];
        this.cam.yaw -= (t0.clientX - drag.x) * 0.006;
        this.cam.pitch = Math.max(this.mode === 'below' ? -.8 : 0.08, Math.min(1.25, this.cam.pitch + (t0.clientY - drag.y) * 0.005));
        drag = { x: t0.clientX, y: t0.clientY };
      } else if (e.touches.length === 2 && pinch !== null) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        this.cam.targetDist = Math.max(4, Math.min(72, this.cam.targetDist - (d - pinch) * 0.06));
        pinch = d;
      }
    }, { passive: false });
    el.addEventListener('touchend', () => { drag = null; pinch = null; });
  }

  // The active player's local voyage (save.js); failures are surfaced below.
  snapshot() {
    if (this.recoverySave) return this.recoverySave;
    return snapshotSave(this.ship, this.t + this.dayStart, {
      gold: this.gold, map: this.treasureMap, lootSeed: this.lootSeed,
      crew: this.crew, fleet: this.fleet.size(), log: this.log,
      crewExperience: this.crewExperience,
      banked: this.banked, won: this.won, hull: this.hullId,
      faction: this.faction, startingPort: this.startingPort,
      captainName: this.captainName, shipName: this.shipName,
      dmgRig: this.hull.rig, dmgHull: this.hull.hull, crippled: this.crippled,
      anchorDown: this.anchorDown,
      heat: this.heat, gunnery: this.gunnery, morale: this.morale,
      fishCatch: this.fishCatch, seamWear: this.seamWear, seamsOpen: this.seamsOpen,
      surveyed: this.surveyed, surveySold: this.surveySold, bests: this.bests,
      cargo: this.cargo, checkpoint: this.checkpoint, checkpointName: this.checkpointName,
      portVoyage: this.portVoyage, story: this.story, diveCounts: this.diveCounts,
      starter: this.starter,
      captaincy: this.captaincy?.snapshot(), career: this.career,
      signals: this.signals?.snapshot(), v2: this.v2?.snapshot(),
      checkpointReturn: this.checkpointReturn,
      relics: this.relics, mythRumours: this.mythRumours,
      portMemory: this.portMemory, crewTraits: this.crewTraits,
    });
  }
  persist() {
    const pending = saveGame(this.snapshot());
    pending.catch(() => this.say('Voyage save failed — progress is not safely stored. Try the inn again.', 10));
    return pending;
  }

  say(text, secs = 5) { this.toast = { text, until: this.t + secs }; }
  cycleWatchPace() {
    this.watchLevel = nextWatchLevel(this.watchLevel);
    if (this.watchLevel > 1 && (!this.course || this.crew < 1)) {
      this.say('Stand Watch needs a plotted chart course (M) and at least one hand at the helm.', 5);
      this.watchLevel = 1; return;
    }
    this.say(this.watchLevel > 1 ? `Stand Watch ×${this.watchLevel} — time accelerates on calm blue-water legs.` : 'Standard watch pace (×1).', 4);
  }
  toggleKeepWay() {
    this.keepWay = !this.keepWay;
    this.say(this.keepWay ? 'Keep Way — passing neutral sails abeam will not slow blue-water travel.' : 'Hailing watch restored — slowing for nearby sails.', 4);
  }
  toggleSpyglass() {
    if (this.portui?.open || this.maps?.worldOpen || this.logui?.open || this.starchart?.open || this.crewChat?.open || this.mode === 'below' || this.adventure?.active) return;
    const on = this.spyglass.toggle();
    if (on) {
      this._preSpyPitch = this.cam.pitch;
      this.cam.pitch = 0.03; // raise the spyglass smoothly toward the horizon
      this.say('Brass spyglass raised — scan the horizon to read flags, guns & cargo.', 3);
    } else if (Number.isFinite(this._preSpyPitch)) {
      this.cam.pitch = this._preSpyPitch;
      this._preSpyPitch = null;
    }
  }
  toggleLashHelm() {
    this.helmLashed = !this.helmLashed;
    this.say(this.helmLashed ? 'Helm lashed & ears waxed — Siren song cannot turn your rudder (slower sail trim).' : 'Helm unlashed — full sail handling restored.', 5);
  }
  grantRelic(id) {
    const res = awardRelic(this.relics, id);
    if (!res.added) return false;
    this.relics = res.relics;
    this.setRelics?.(this.relics);
    this.say(`MYTHIC RELIC MOUNTED — ${res.relic.name}: ${res.relic.effect}`, 9);
    this.logEvent(`Claimed mythic relic: ${res.relic.name}`);
    this.persist();
    return true;
  }
  discoverMythRumour(source = 'tavern') {
    const res = discoverRumour(this.mythRumours, source, this.lootSeed++);
    this.mythRumours = res.rumours;
    this.maps.rumourMarks = chartRumourMarks(this.mythRumours);
    if (res.text) this.logEvent(res.text);
    return res.text;
  }

  // one page line in the ship's log, stamped with watch + position
  logEvent(text) {
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    pushEntry(this.log, makeEntry(this.t + this.dayStart, ll.lat, ll.lon, text));
    if (this.logui.open) this.logui.render(this.log);
  }

  // ---- port transactions (the plunder economy's first sink) ----
  hullAccess(id) { return this.v2 ? this.v2.hullAccess(id) : storyHullAccess(this.story,id,this.hullId); }

  refreshPort() {
    this.portui.refresh(this.gold, this.crew, this.fleet.size(), this.hull,
      this.hullId, this.port.haven, this.story, this.starter, id=>this.hullAccess(id), !this.v2 || this.v2.service(prizeServiceFor(this.faction), false), { daySeed: this.daySeed(), portMemory: this.portMemory });
    this.v2?.victualling.refresh();
  }

  sellPrizes() {
    if (!this.v2.service(prizeServiceFor(this.faction))) return;
    const n = this.fleet.size();
    if (!n) return;
    const rate = fenceRate(this.port.haven);
    const evPrize = this.port?.haven?.id ? portEventFor(this.port.haven.id, this.daySeed()) : null;
    const sale = sellFleet(n, this.crew, this.hullDef.berths, rate * (evPrize?.prizeMult || 1));
    this.gold += sale.gold;
    this.crew = sale.crewBack;
    this.fleet.clear();
    this.v2.sellPrizes();
    this.say(`${sale.sold} prize${sale.sold > 1 ? 's' : ''} sold \u2014 `
      + `${sale.gold} doubloons${rate < 1 ? ' (the harbourmaster took his cut)' : ''}; `
      + 'the prize crews come back aboard', 7);
    this.logEvent(`Sold ${sale.sold} prize${sale.sold > 1 ? 's' : ''} at `
      + `${this.port.haven.name} for ${sale.gold} doubloons`);
    this.refreshPort();
    this.persist();
  }

  daySeed() { return Math.floor((this.t + this.dayStart) / DAY_LENGTH); }
  hireNamedRecruit(rec) {
    if (!this.v2.service('crew') || !rec) return;
    if (this.gold < rec.cost || this.crew >= this.hullDef.berths) return;
    this.gold -= rec.cost;
    this.crewExperience = recruitExperience(this.crewExperience, this.crew);
    this.crew++;
    this.crewTraits.push(rec.role);
    this.hiredRecruitIds.add(rec.id);
    this.say(`${rec.name} (${rec.title}) signs articles — ${rec.blurb}`, 6);
    this.logEvent(`Signed ${rec.name} (${rec.title}) for ${rec.cost} doubloons`);
    this.refreshPort();
    this.persist();
  }
  hireHand() {
    if (!this.v2.service('crew')) return;
    if (!canHire(this.gold, this.crew, this.hullDef.berths)) return;
    this.gold -= HAND_COST;
    this.crewExperience = recruitExperience(this.crewExperience, this.crew);
    this.crew++;
    this.say(`A hand signs articles \u2014 ${this.crew} aboard`, 4);
    this.logEvent(`Signed on a hand at ${this.port.haven.name} (${HAND_COST} doubloons)`);
    this.refreshPort();
    this.persist();
  }

  // the yard bills by what's missing (combat.js repairCost)
  repairShip() {
    if (!this.v2.service('repair')) return;
    const ev = this.port?.haven?.id ? portEventFor(this.port.haven.id, this.daySeed()) : null;
    const cost = Math.ceil(repairCost(this.hull) * this.storyMods.repairCost * (ev?.repairMult || 1));
    if (cost <= 0 || this.gold < cost) return;
    this.gold -= cost;
    this.hull.rig = 1; this.hull.hull = 1;
    this.crippled = false; // whole again — the wreck clock resets
    this.say(`The yard makes her whole again \u2014 ${cost} doubloons`, 5);
    this.logEvent(`Repaired at ${this.port.haven.name} (${cost} doubloons)`);
    this.refreshPort();
    this.persist();
  }

  // the shipwright: the next rung of the ladder, bought with the chest
  buyShip() {
    if (!this.v2.service('shipwright')) return;
    if (!this.port || !inAnchorage(this.port.dist, this.ship.speed)) return;
    const credit = starterCredit(this.starter, this.hullId);
    const deal = buyHull(this.gold + credit, this.hullId);
    if (!deal) return;
    const access = this.hullAccess(deal.hull);
    if (!access.allowed) { this.say(access.reason + ' Open Story (F2) for objectives.', 8); return; }
    const def = hullById(deal.hull);
    this.gold = deal.gold;
    this.setHull(def);
    this.hull.rig = 1; this.hull.hull = 1; // she comes off the stocks whole
    this.launchShowcase = { t0: this.t, dur: 4.5, name: def.name };
    this.say(`LAUNCHED FROM THE SLIPWAY — YOUR NEW ${def.name.toUpperCase()}!`, 7);
    this.crippled = false;
    if (completeStarter(this.starter, this.hullId)) {
      this.checkpointName = `${this.port.haven.name} · first Cutter`;
      this.checkpoint = this.snapshot(); this.starterTools.render();
    }
    this.say(`The yard builds you a ${def.name.toUpperCase()} \u2014 ${deal.paid - credit} doubloons${credit ? ' plus earned credit' : ''}. `
      + 'She smells of fresh oakum and tar.', 8);
    this.logEvent(`The shipwright at ${this.port.haven.name} built a ${def.name} `
      + `(${deal.paid - credit} doubloons${credit ? ' plus earned credit' : ''})`);
    this.refreshPort();
    this.persist();
    showBriefingFor(def);
  }

  // swap the hull under the captain: spec, frame, and the visible ship
  setHull(def) {
    if (this.mode === 'below') this.mode = 'walk';
    frameNewHull(this.cam, def.spec, this.ship.yaw);
    this.holdFrame = null;
    this.hullDef = def;
    this.hullId = def.id;
    this.spec = def.spec;
    this.shipFrame = frameFor(def.spec);
    this.scene.remove(this.shipGroup);
    const built = buildShip({ ...def, livery: LIVERIES[this.faction] });
    this.shipGroup = built.group;
    this.shipGroup.rotation.order = 'YXZ';
    this.setSail = built.setSail;
    this.setRelics = built.setRelics;
    if (this.setRelics && this.relics?.length) this.setRelics(this.relics);
    this.setLantern = built.setLantern;
    this.setAnchor = built.setAnchor;
    this.setHelm = built.setHelm;
    this.setRelics = built.setRelics;
    if (this.setRelics && this.relics?.length) this.setRelics(this.relics);
    this.setAnchor(this.anchorDown); // the cable outlives the hull swap
    this.scene.add(this.shipGroup);
    this.riseMastLight();
    this.riseHoldLight(def);
    this.v2?.attach();
    this.shipGroup.add(this.captain.group);
    const p = clampToDeck(this.cap.x, this.cap.z, 0.2, this.shipFrame.deck);
    this.cap.x = p.x; this.cap.z = p.z;
    this.hud.shipname.textContent = shipLabel(this.shipName, def, this.fac.tag);
    this.applyQuality(this.gfxQuality); // shadows onto the new meshes
  }

  // the muster made VISIBLE: every hired hand stands a station on deck.
  // The first is the HELMSMAN \u2014 he keeps the helm, which is exactly what
  // he does for a living (helmOrder steers only while crew >= 1). The
  // SECOND is the SAIL-HAND \u2014 he stands the sheets at the waist rail
  // (with him aboard the helmsman's trim is true; alone it's cleated coarse
  // \u2014 helmsman.js sheets). The rest take the waist at crewPosts stations.
  // Rebuilt whenever the muster or the hull changes; capped so a galleon's
  // deck reads crewed, not crowded.
  refreshHands() {
    const shown = Math.min(this.crew, 13);
    if (this._handsShown === shown && this._handsHull === this.hullId) return;
    this._handsShown = shown;
    this._handsHull = this.hullId;
    if (this.handGroup) {
      this.shipGroup.remove(this.handGroup);
      this.handGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    this.handGroup = new THREE.Group();
    const F = this.shipFrame;
    const scale = F.scale > 1.6 ? 1.15 : 1;
    if (shown >= 1) {
      const helmsman = buildHand(7, this.faction);
      helmsman.scale.setScalar(scale);
      helmsman.position.set(F.helm.x, F.deck.y, F.helm.z - 0.55 * F.scale);
      this.handGroup.add(helmsman); // faces the bow, hands to the helm
    }
    if (shown >= 2) {
      const sailHand = buildHand(9, this.faction);
      sailHand.scale.setScalar(scale);
      // the sheet station: the waist rail, abaft the mast, facing inboard
      sailHand.position.set(F.deck.maxX * 0.62, F.deck.y, F.deck.maxZ * 0.08);
      sailHand.rotation.y = -1.1;
      this.handGroup.add(sailHand);
    }
    for (const [i, p] of crewPosts(F.deck, shown - 2, 3).entries()) {
      const hand = buildHand(11 + i, this.faction);
      hand.scale.setScalar(scale);
      hand.position.set(p.x, F.deck.y, p.z);
      hand.rotation.y = ((11 + i * 37) % 7) - 3;
      this.handGroup.add(hand);
    }
    this.shipGroup.add(this.handGroup);
  }

  // the VISIBLE sweeps: oars on the rails for the beaching hulls, the
  // longboat ahead on her tow line for the deep ones. Rebuilt when the
  // sweeps ship or stow, the muster changes, or the hull is swapped.
  refreshOarFx() {
    const assisting = this.harbourPilot?.working;
    const want = (this.oars || this.autoSweeps || assisting) ? `${this.hullId}:${Math.min(this.crew, 13)}` : '';
    if (this._oarKey === want) return;
    this._oarKey = want;
    if (this.oarFx) {
      this.shipGroup.remove(this.oarFx.group);
      this.oarFx.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const key of ['towBoat', 'towRope']) {
        if (this[key]) {
          this.scene.remove(this[key]);
          this[key].traverse((o) => { if (o.geometry) o.geometry.dispose(); });
          this[key] = null;
        }
      }
      this.oarFx = null;
    }
    if (!this.oars && !this.autoSweeps && !assisting) return;
    if (!this.oarMat) {
      this.oarMat = new THREE.MeshPhongMaterial({ color: 0x6b4a2f, flatShading: true });
    }
    const group = new THREE.Group();
    const pivots = [];
    const mode = oarMode(this.spec);
    if (mode === 'sweeps') {
      const len = oarLength(this.spec);
      for (const p of oarPosts(this.spec, this.crew)) {
        const pivot = new THREE.Group();
        pivot.position.set(p.x, p.y, p.z);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(len, 0.13, 0.19), this.oarMat);
        shaft.position.x = p.side * len * 0.42;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.36), this.oarMat);
        blade.position.x = p.side * len * 0.92;
        pivot.add(shaft, blade);
        pivot.rotation.z = -p.side * 0.3; // blades reach down toward the water
        group.add(pivot);
        pivots.push({ g: pivot, side: p.side, k: p.k });
      }
    } else {
      // the longboat: a REAL open boat — flat bottom, flared sides meeting
      // at a stem, transom aft, thwarts, two rowers. She is a child of the
      // SCENE, not the ship group (which rides sunk by its own draft): the
      // animation block below floats her on the live wave field every frame.
      if (!this.oarMatDark) {
        this.oarMatDark = new THREE.MeshPhongMaterial({ color: 0x4a3520, flatShading: true });
      }
      const boat = new THREE.Group();
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 4.0), this.oarMatDark);
      bottom.position.y = 0.07;
      boat.add(bottom);
      for (const side of [-1, 1]) {
        // flared side strake, canted outward
        const strake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 3.9), this.oarMat);
        strake.position.set(side * 0.72, 0.38, -0.25);
        strake.rotation.z = -side * 0.18;
        boat.add(strake);
        // bow plank angling in to the stem
        const bowPlank = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 1.5), this.oarMat);
        bowPlank.position.set(side * 0.36, 0.44, 2.28);
        bowPlank.rotation.z = -side * 0.14;
        bowPlank.rotation.y = -side * 0.46;
        boat.add(bowPlank);
      }
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.16), this.oarMatDark);
      stem.position.set(0, 0.5, 2.92);
      boat.add(stem);
      const transom = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.6, 0.12), this.oarMat);
      transom.position.set(0, 0.4, -2.2);
      boat.add(transom);
      for (const tz of [-0.8, 0.7]) {
        const thwart = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.07, 0.3), this.oarMat);
        thwart.position.set(0, 0.52, tz);
        boat.add(thwart);
        const rower = buildHand(tz > 0 ? 3 : 5, this.faction);
        rower.scale.setScalar(0.85);
        rower.position.set(0, 0.42, tz - 0.28);
        rower.rotation.y = Math.PI; // rowers face AFT and pull
        boat.add(rower);
        for (const side of [-1, 1]) {
          const pivot = new THREE.Group();
          pivot.position.set(side * 0.74, 0.58, tz);
          const oar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.13), this.oarMat);
          oar.position.x = side * 1.0;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.22), this.oarMat);
          blade.position.x = side * 2.05;
          pivot.add(oar, blade);
          pivot.rotation.z = -side * 0.3;
          boat.add(pivot);
          pivots.push({ g: pivot, side, k: (tz > 0 ? 0 : 1) + (side + 1) / 2 });
        }
      }
      this.scene.add(boat);
      // the tow line, world-space, endpoints refreshed with the boat
      const ropeGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(), new THREE.Vector3(),
      ]);
      const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0x3a2c1c }));
      rope.frustumCulled = false;
      this.scene.add(rope);
      this.towBoat = boat;
      this.towRope = rope;
    }
    this.shipGroup.add(group);
    this.oarFx = { group, pivots, mode };
  }

  // Manual sweeps for windless sailing; grounding recovery is automatic.
  toggleOars() {
    if (this.aground) { this.say('The crew are already working her free — no poling key is needed.', 5); return; }
    if (this.mode === 'below') return;
    if (!this.oars && this.anchorDown) { this.say('Weigh anchor first — she cannot row against her own cable', 5); return; }
    this.oars = !this.oars;
    this.say(this.oars
      ? `OUT SWEEPS — ${this.crew > 0 ? 'the hands bend to the oars' : 'you bend to the oars alone'}. Slow, but the wind has no vote`
      : 'Sweeps inboard — she is the wind’s again', 5);
  }

  // ---- the crew's voices ----
  // B hails the nearest hand to wherever the captain stands (at the helm
  // that is the helmsman). Their brains live on the EVO; the context pack
  // (crewchat.js) grounds every answer in the ship's real ledgers.
  hailCrew() {
    if (this.crewChat.open) { this.closeCrewChat(); return; }
    if (this.mode === 'below') return;
    if (this.crew < 1) { this.say('No hands aboard — sign a helmsman at an admitted port', 5); return; }
    let hand = 0;
    if (this.mode !== 'helm' && this.crew > 1) {
      // nearest visible station to the captain's ship-local position
      const F = this.shipFrame;
      const helm = { x: F.helm.x, z: F.helm.z - 0.55 * F.scale };
      const posts = [helm, ...crewPosts(F.deck, Math.min(this.crew, 13) - 1, 3)];
      let best = Infinity;
      posts.forEach((p, i) => {
        const d = Math.hypot(this.cap.x - p.x, this.cap.z - p.z);
        if (d < best) { best = d; hand = i; }
      });
    }
    this.openCrewChat(hand);
  }

  openCrewChat(i) {
    const p = crewPersona(i);
    this.crewChat.open = true;
    this.crewChat.hand = i;
    this.crewChatEl.who.innerHTML = '';
    this.crewChatEl.who.append(p.name.toUpperCase());
    const sub = document.createElement('small');
    sub.textContent = `${p.role} · a ${p.home} ${p.mood === 'a little homesick' ? 'soul' : 'hand'} · ${p.mood}`;
    this.crewChatEl.who.append(sub);
    this.renderCrewChat();
    this.crewChatEl.wrap.style.display = 'flex';
    this.crewChatEl.input.value = '';
    this.crewChatEl.input.focus();
  }

  closeCrewChat() {
    this.crewChat.open = false;
    this.crewChatEl.wrap.style.display = 'none';
    this.crewChatEl.input.blur();
  }

  renderCrewChat() {
    const log = this.crewChat.logs.get(this.crewChat.hand) || [];
    const el = this.crewChatEl.log;
    el.innerHTML = '';
    for (const m of log) {
      const d = document.createElement('div');
      d.className = m.cls;
      d.textContent = m.text;
      el.append(d);
    }
    if (this.crewChat.waiting) {
      const d = document.createElement('div');
      d.className = 'sys';
      d.textContent = '…thinking on it…';
      el.append(d);
    }
    el.scrollTop = el.scrollHeight;
  }

  // everything the brain is TOLD is computed from the game's own ledgers
  // right here — the LLM narrates, the ledgers decide
  buildBrainState() {
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    let nearestPort = null;
    if (this.port) {
      const w = latLonToWorld(this.port.haven.lat, this.port.haven.lon);
      nearestPort = {
        name: this.port.haven.name,
        kind: this.port.haven.kind,
        dist: this.port.dist,
        bearing: compassPoint(this.ship.x, this.ship.z, w.x, w.z),
      };
    }
    return {
      faction: this.faction,
      hullName: this.hullDef.name,
      guns: this.hullDef.guns,
      berths: this.hullDef.berths,
      crew: this.crew,
      gold: this.gold,
      banked: this.banked,
      fleetSize: this.fleet.size(),
      posText: fmtPos(ll.lat, ll.lon),
      speedKn: this.ship.speed * 1.944,
      pointOfSail: this.hud.pos.textContent,
      windMs: this.wind.speed,
      weatherState: this.weatherState,
      gait: this.lastGait || 1,
      overLand: this.overLand,
      coastDist: this.coastDist,
      aground: this.aground,
      anchorDown: this.anchorDown,
      crippled: this.crippled,
      rigPct: this.hull.rig * 100,
      hullPct: this.hull.hull * 100,
      nearestPort,
      zoneName: this.zone ? this.zone.legend.name : null,
      hasTreasureMap: !!this.treasureMap,
      night: !!this.lastNight,
    };
  }

  async sendCrewChat() {
    if (this.crewChat.waiting) return; // single-flight, moorstead-style
    const q = this.crewChatEl.input.value.trim();
    if (!q) return;
    const i = this.crewChat.hand;
    const p = crewPersona(i);
    let log = this.crewChat.logs.get(i);
    if (!log) this.crewChat.logs.set(i, log = []);
    log.push({ cls: 'you', text: q });
    this.crewChatEl.input.value = '';
    this.crewChat.waiting = true;
    this.renderCrewChat();
    try {
      const res = await talkCrew({
        ...p,
        message: q,
        playerName: this.captainName,
        context: crewContext(this.buildBrainState(), p, q),
      });
      log.push({ cls: 'them', text: res.reply || '…' });
    } catch {
      log.push({ cls: 'sys',
        text: `${p.name} scratches his head — the brain ashore didn’t answer. Try again in a moment.` });
    }
    this.crewChat.waiting = false;
    if (this.crewChat.open && this.crewChat.hand === i) this.renderCrewChat();
  }

  // the flagship's masthead throws real light on her own deck and sails —
  // one PointLight, player only (the NPC lanterns are emissive dots; twenty
  // point lights would sink a laptop). Re-hung whenever the hull is rebuilt.
  riseMastLight() {
    const F = this.shipFrame;
    this.mastLight = new THREE.PointLight(0xffc978, 0, 30 * F.scale, 1.6);
    this.mastLight.position.set(0, F.deck.y + 7.4 * F.scale, 1.2 * F.scale);
    this.shipGroup.add(this.mastLight);
  }

  // the hold's lantern — one warm PointLight by the companionway, lit only
  // while the captain is actually below (the hold is windowless; without it
  // the room is a coal cellar). Player's own hull only, like the mast light.
  riseHoldLight(def) {
    this.holdLight = null;
    if (!def.below) return;
    const H = holdFor(def.spec), sc = this.shipFrame.scale;
    this.holdLight = new THREE.Group();
    // one lamp at the companionway, one forward, and one aft over the
    // great cabin on castle hulls — a galleon's hold is a warehouse, and a
    // single lantern reads as a coal cellar
    const lampZ = [H.hatch.z, (H.maxZ + H.hatch.z) / 2];
    lampZ.push(H.minZ + 1.2 * sc);
    for (const z of lampZ) {
      const lamp = new THREE.PointLight(0xffdfb0, 0, 16 * sc, 1.2);
      lamp.position.set(0.5 * sc, this.shipFrame.deck.y - 0.5 * sc, z);
      this.holdLight.add(lamp);
    }
    this.shipGroup.add(this.holdLight);
  }

  // the hold lamps light as one (goBelow/goUp); intensity carries the scale
  setHoldLight(on) {
    if (!this.holdLight) return;
    const glow = on ? 4 + 3.5 * this.shipFrame.scale : 0;
    for (const lamp of this.holdLight.children) lamp.intensity = glow;
  }

  putIn(arrived = false) {
    if (!arrived && this.harbourPilot) return this.harbourPilot.request();
    if (!this.v2.service('provisions')) return;
    const arrivalResult = this.v2.arrival();
    document.getElementById('portashore').hidden = !TOWNS[this.port.haven.id];
    this.portui.show(this.port.haven);
    this.portMemory = recordPortMemory(this.portMemory, this.port.haven.id, this.daySeed());
    this.refreshPort();
    this.logEvent(`Put in at ${this.port.haven.name}`);
    const starterSave = this.starterTools.onPort(this.port.haven);
    starterSave.catch(() => {}); // persist() surfaces failures for keyboard callers
    // the quay settles the passage's honest earnings: the fish well and the
    // survey's fair copy (fishing.js / survey.js)
    const settled = [];
    if (this.fishCatch > 0) {
      this.gold += this.fishCatch;
      this.logEvent(`Sold the catch at ${this.port.haven.name} — ${this.fishCatch} doubloons`);
      settled.push(`the catch sells for ${this.fishCatch}`);
      this.fishCatch = 0;
    }
    const fresh = this.surveyed.length - this.surveySold;
    if (fresh >= SURVEY_MIN_SALE) {
      const pay = surveyValue(fresh);
      this.gold += pay;
      this.surveySold = this.surveyed.length;
      this.logEvent(`Sold the running survey at ${this.port.haven.name} — ${pay} doubloons`);
      settled.push(`the survey's fair copy brings ${pay}`);
    }
    if (settled.length) {
      this.say(`The quay settles up — ${settled.join('; ')} doubloons`, 7);
      this.refreshPort();
      this.persist();
    }
    if (!settled.length && (arrivalResult?.completed || arrivalResult?.progress?.length || arrivalResult?.operation?.status === 'failed')) { this.refreshPort(); this.persist(); }
    return starterSave;
  }

  // the two-stage rule (combat.js): foundering is the warning, a second
  // holing while crippled is the wreck. Every way of holing the hull —
  // broadside, ram, monster — lands here.
  sufferHoling(cause) {
    if (this.crippled) {
      this.wreckShip(cause);
    } else {
      this.crippled = true;
      const lost = founderCost(this.gold);
      this.gold -= lost;
      this.hull.hull = CRIPPLED_HULL;
      this.say(`SHE\u2019S FOUNDERING \u2014 the crew heaves ${lost} doubloons of cargo over the side to keep her afloat. `
        + 'She\u2019s CRIPPLED: one more holing and the sea takes her. Make for a port and repair!', 10);
      this.logEvent(`Nearly sunk by ${cause} \u2014 ${lost} doubloons jettisoned to stay afloat`);
    }
  }

  // ---- the wreck (combat.js two-stage rule, stage two) ----
  // Holed through while already crippled: the sea takes her. Everyone lives —
  // the longboat carries the crew, a tithe of the chest, the map and the log
  // to the nearest port — but the hull, the prizes astern and the rest of the
  // gold go down. The wreck drops you a rung on the shipwright's ladder;
  // gold banked in the Locker is untouched (that is the point of the Locker).
  wreckShip(cause) {
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    const port = nearestAdmittedPort(ll.lat,ll.lon,this.faction,this.career,'repair').haven;
    this.v2.state.prizes=[];this.v2.state.pendingPrize=null;this.lastPrizeId=null;this.signals.cancel();
    const sank = this.hullDef.name;
    const spoils = wreckSpoils(this.gold);
    const prizeHands = this.fleet.size() * PRIZE_CREW; // they row clear too
    this.fleet.clear();
    this.gold = spoils.kept;
    const down = prevHull(this.hullId);
    this.setHull(down);
    this.crew = Math.min(down.berths, this.crew + prizeHands);
    // the harbour's patched stake: she sails, but the yard will want coin
    this.hull.rig = 0.75; this.hull.hull = 0.75;
    this.crippled = false;
    this.morale = moveMorale(this.morale, -0.2); // a wreck sours any crew
    this.seamsOpen = 0; this.seamWear = 0; // the old planking is on the seabed
    // the longboat makes the nearest port; she lies to anchor just offshore
    const w = latLonToWorld(port.lat, port.lon);
    const spot = this.findAnchorage(w.x, w.z) || w;
    resetLegendActions(this);
    this.ship.x = spot.x; this.ship.z = spot.z;
    this.ship.speed = 0; this.ship.rudder = 0;
    this.navyCool.clear();
    this.lastPrizeId = null;
    this.geoClock = 0; // resample the geography at the new anchorage now
    this.say(`SHE\u2019S GONE \u2014 ${cause} sends the ${sank} down. The longboat pulls for `
      + `${port.name} with every soul aboard and ${spoils.kept} doubloons saved from the chest. `
      + `The harbour stakes you a patched ${down.name.toLowerCase()}. The sea keeps the rest.`, 14);
    this.logEvent(`WRECKED \u2014 ${cause} sank the ${sank}; ${spoils.lost} doubloons and the fleet `
      + `went down. The longboat made ${port.name}; a patched ${down.name} from the harbour`);
    this.persist();
  }

  // nearest honest water to a point — where the wreck's longboat leaves you
  findAnchorage(cx, cz) {
    const ll0 = worldToLatLon(cx, cz);
    if (elevation(ll0.lat, ll0.lon) < -1.2) return { x: cx, z: cz };
    for (let r = 60; r <= 1800; r += 60) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const x = cx + Math.sin(ang) * r, z = cz + Math.cos(ang) * r;
        const ll = worldToLatLon(x, z);
        if (elevation(ll.lat, ll.lon) < -1.2) return { x, z };
      }
    }
    return null;
  }

  // N: the planisphere — and on a clear night, the navigator takes a sight
  toggleStars() {
    this.starchart.toggle();
    if (!this.starchart.open) return;
    const sol = solarState(this.t + this.dayStart);
    const vis = canSight(sol.nightness, this.gloom);
    if (vis.ok) {
      const ll = worldToLatLon(this.ship.x, this.ship.z);
      const sight = takeSight(this.t + this.dayStart, ll.lat);
      const text = sightText(sight, ll.lat);
      this.starchart.setCaption(text + ' \u00b7 N or Esc closes the chart');
      this.logEvent(`Star sight \u2014 ${text}`);
      this.fixTheBook('The star sight'); // the fix corrects the reckoning
    } else {
      this.starchart.setCaption(vis.reason === 'daylight'
        ? 'The stars are up there, but the sun owns the sky \u2014 a sight needs the dark'
        : 'Overcast \u2014 no stars tonight; the sky must clear before the navigator can shoot');
    }
  }

  // Moorstead's two-tier rig (invariant 5): Fine = ACES + PCFSoft shadows +
  // water glitter/fresnel; Plain = library defaults, amps parked at 0.
  applyQuality(q) {
    this.gfxQuality = q;
    const fine = q === 'fine';
    const r = this.renderer;
    r.toneMapping = fine ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    r.toneMappingExposure = fine ? EXPOSURE_BASE : 1;
    r.shadowMap.enabled = fine;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const sun = this.sky.sun;
    sun.castShadow = fine;
    if (fine) {
      // one tight ortho frustum tracking the ship (the Moorstead rig)
      const s = sun.shadow;
      s.mapSize.set(2048, 2048);
      s.camera.left = -60; s.camera.right = 60; s.camera.top = 60; s.camera.bottom = -60;
      s.camera.near = 0.5; s.camera.far = 400;
      s.bias = -0.0004; s.normalBias = 0.5;
      s.camera.updateProjectionMatrix();
      if (s.map) { s.map.dispose(); s.map = null; }
    }
    // Plain keeps the CHEAP beauty: analytic swell normals, fresnel to the
    // sky, and the wake-map foam (texture reads, no fbm). Only the noisy
    // extras park at 0 — the plain sea must read as SEA, never a flat sheet
    // (the 2026-07-24 verdict from the Solent).
    this.ocean.glitterScale = fine ? 1 : 0;
    this.ocean.uniforms.uFresnel.value = fine ? 0.45 : 0.28;
    this.ocean.mesh.receiveShadow = fine; // the ship's shadow rides the sea
    this.terrain.setShadows(fine);
    this.shoreDecor.setShadows(fine);
    this.shoreDecor.setQuality(q);
    this.shipGroup.traverse((o) => {
      if (o.isMesh) { o.castShadow = fine; o.receiveShadow = fine; }
    });
    this.scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) mm.needsUpdate = true;
    });
    // NOTE: applyQuality never persists — the old always-write here is what
    // turned a default into a false "choice". Only the V key (a real choice)
    // and the watchdog (auto-plain) write saltstead-gfx2.
  }

  // V — the player's own hand on the graphics: toggles fine/plain, stores
  // the choice, and stands the tier watchdog down (a chosen tier is never
  // second-guessed; the pixel-shed stays armed either way)
  toggleQuality() {
    const next = this.gfxQuality === 'fine' ? 'plain' : 'fine';
    this.applyQuality(next);
    this.gfxWatch.manual = true;
    this.gfxWatch.frames.length = 0; this.gfxWatch.span = 0;
    try { localStorage['saltstead-gfx2'] = next; } catch { /* private mode */ }
    this.say(`Graphics: ${next.toUpperCase()} — your choice, remembered (V to change back)`, 5);
  }

  // Z — the captain's eye: first person from the deck, back again on Z.
  // Below decks the hold camera already owns the frame; Z waits on deck.
  toggleEye() {
    if (this.mode === 'below') { this.say('Come up on deck first — the eye is for the horizon', 4); return; }
    this.fpv = !this.fpv;
    this.say(this.fpv
      ? 'THE CAPTAIN’S EYE — drag to look; Z steps back to the quarterdeck'
      : 'The quarterdeck view again', 4);
  }

  // I — the ship's band, struck up or stood down; the choice is remembered
  toggleMusic() {
    const m = !this.music.muted;
    this.music.setMuted(m);
    this.say(m ? 'The band stands down — a quiet ship (I strikes them up again)'
      : 'The crew strikes up — the flag picks the tunes (I for a quiet ship)', 5);
  }

  // the fps watchdog (gfxprobe.js): after the opening settle, judge each
  // window's median frame rate and ease DOWN if the timbers can't carry it —
  // to plain first (remembered as auto-plain), then to fewer pixels. Never
  // up: upgrades are the player's (V).
  watchFrame(rawDt) {
    const gw = this.gfxWatch;
    gw.t += rawDt;
    if (gw.t < SETTLE_S || this.photoCam || rawDt <= 0 || rawDt > 0.5) return;
    gw.frames.push(1 / rawDt);
    gw.span += rawDt;
    if (gw.span < WINDOW_S) return;
    const verdict = fpsVerdict(this.gfxQuality, median(gw.frames));
    gw.frames.length = 0; gw.span = 0;
    if (verdict === 'drop-plain' && !gw.manual) {
      this.applyQuality('plain');
      try {
        localStorage['saltstead-gfx2'] = `auto-plain@${Math.floor(Date.now() / 86400000)}`;
      } catch { /* private mode */ }
      this.say('The sea eases off for this ship’s timbers — graphics dropped to PLAIN (V to override)', 8);
      this.logEvent('Graphics eased to plain — the frame could not hold');
    } else if (verdict === 'drop-pixels' && !gw.pixelDropped) {
      gw.pixelDropped = true;
      // a DPR-1 screen has no ratio to shed — go to three-quarters instead
      const cur = this.renderer.getPixelRatio();
      this.renderer.setPixelRatio(cur > 1 ? 1 : 0.75);
      // fewer pixels means each one covers MORE sea, so the glitter lobe's
      // resolution model has to hear about it (glitter.js)
      this.ocean.setLens(this.camera.fov, this.renderer.domElement.height);
      this.say('Fewer pixels, truer wind — resolution eased for smooth sailing', 6);
    }
  }

  // T is the tiller, from anywhere on deck — the captain runs aft. T again
  // hands it back. It also slams the port panel shut: T ALWAYS means "sail" —
  // even from the hold: he takes the ladder at a run.
  toggleTiller() {
    if (this.harbourPilot?.moored && !this.harbourPilot.takeHelm()) return;
    else if (this.harbourPilot?.phase === 'berthing') this.harbourPilot.takeHelm();
    if (this.portui.open) this.portui.hide();
    if (this.mode === 'helm') { this.mode = 'walk'; this.cam.targetDist = deckCameraDistance(this.spec); return; }
    if (this.mode === 'below') this.goUp();
    if (this.mode !== 'walk') return;
    this.mode = 'helm';
    this.helmStopped = false;
    this.autoSweeps = false;
    this.cap.x = this.shipFrame.helm.x; this.cap.z = this.shipFrame.helm.z + 0.6;
    this.cap.facing = 0; // face the bow
    // a longer hull needs a longer look — and the look must clear the main
    // truck: the flag overhead is the point of the whole livery
    this.cam.targetDist = 15 + this.spec.length * 1.3;
  }

  // E is the DOING key — board, capture, dig, dive, bank, put in at port.
  // The tiller lives on T alone, so E can never trap you off it.
  onE() {
    if (this.portui.open) { this.portui.hide(); return; }
    if (this.mode === 'below') {
      if (this.v2.station) { this.commandDesk.show(this.v2.station.id); return; }
      // the carpenter's rounds come before the ladder: a weeping seam in
      // arm's reach takes the oakum (carpenter.js)
      if (this.seamsOpen > 0) {
        const spots = seamSpots(this.spec, 7, this.seamsOpen);
        const near = spots.some((s) =>
          Math.hypot(this.cap.x - s.x, this.cap.z - s.z) <= FIX_REACH * this.shipFrame.scale);
        if (near) {
          this.seamsOpen--;
          this.say(this.seamsOpen > 0
            ? 'Oakum driven home — one seam holds; another still weeps'
            : 'Oakum driven home — the hold is tight again', 6);
          this.logEvent('Drove the oakum home — a seam made tight');
          this.persist();
          return;
        }
      }
      if (Math.hypot(this.cap.x-this.holdFrame.hatch.x,this.cap.z-this.holdFrame.hatch.z)<1.15*this.shipFrame.scale) this.goUp();
      else this.say('Walk to a working station, or return to the companionway. H opens your papers.',4);
      return;
    }
    if (this.dutchmanBoardable) { this.boardDutchman(); return; }
    if (this.rescueReady && this.rescueReady.length) { this.rescueSurvivors(); return; }
    // the passage layer's E-verbs: a taken line ranks first (its clock runs),
    // then souls on a raft, then the sea's mail
    if (this.lines && this.lineState?.bit && this.t <= this.lineState.until) { this.landFish(); return; }
    {
      const raft = this.nearFlotsam('raft', RAFT_R);
      if (raft && this.ship.speed < 2.5) { this.takeRaft(raft); return; }
      const bottle = this.nearFlotsam('bottle', BOTTLE_R);
      if (bottle && this.ship.speed < 4) { this.openBottle(bottle); return; }
    }
    if (this.boardable) { this.boardPrize(); return; }
    if (this.captureable) { this.takePrize(); return; }
    if (this.hoardReady) { this.lootHoard(); return; }
    if (this.digReady && this.digTimer <= 0) {
      this.digTimer = DIG_TIME;
      this.say('The longboat pulls for the shore\u2026');
      return;
    }
    if (this.diveReady && this.diveTimer <= 0) {
      this.diveSite = this.zone.legend.id;
      this.diveTimer = DIVE_TIME;
      this.say('The divers go over the side\u2026');
      return;
    }
    if (this.expReady && this.expTimer <= 0) {
      this.expTimer = EXPEDITION_TIME;
      this.say('The expedition hacks into the jungle, upriver\u2026');
      return;
    }
    if (this.fountainReady) { this.drinkFountain(); return; }
    if (this.bankReady) { this.bankTreasure(); return; }
    if (this.port && inAnchorage(this.port.dist, this.ship.speed)) { this.putIn(); return; }
    if (this.canGoBelow()) { this.goBelow(); return; }
  }

  // ---- below decks (shipframe.js holdFor, ship.js buildBelowDecks) ----
  // standing on the hatch grating, on a hull that HAS a hold
  canGoBelow() {
    if (this.mode !== 'walk' || !this.hullDef.below) return false;
    const H = holdFor(this.spec);
    return Math.hypot(this.cap.x - H.hatch.x, this.cap.z - H.hatch.z)
      <= 1.3 * this.shipFrame.scale;
  }

  goBelow() {
    this.holdFrame = holdFor(this.spec);
    this.mode = 'below';
    this.cap.x = this.holdFrame.hatch.x;
    this.cap.z = this.holdFrame.hatch.z;
    this.cam.targetDist = 3.4; this.cam.yaw = 0; this.cam.pitch = .03;
    this.setHoldLight(true);
    this.say('Down the companionway \u2014 the hold smells of tar, salt beef and powder', 4);
  }

  goUp() {
    const H = this.holdFrame || holdFor(this.spec);
    this.mode = 'walk';
    this.cap.x = H.hatch.x;
    this.cap.z = H.hatch.z;
    this.cam.targetDist = deckCameraDistance(this.spec);
    this.setHoldLight(false);
  }

  // ---- the warden's writ (identity.js isWarden) ----
  // The harbourmaster materialises any class of ship under his own boots —
  // Y walks the whole ladder, top rung wraps to the sloop. Warden only;
  // for everyone else the key does nothing at all.
  wardenMaterialise() {
    if (!this.warden || this.portui.open) return;
    const i = HULLS.findIndex((h) => h.id === this.hullId);
    const def = HULLS[(i + 1) % HULLS.length];
    this.setHull(def);
    this.hull.rig = 1; this.hull.hull = 1;
    this.crippled = false;
    this.crew = this.hullDef.berths; // a full watch on every materialised hull
    this.say(`THE WARDEN\u2019S WRIT \u2014 a ${def.name.toUpperCase()} materialises beneath you `
      + `(${def.guns} gun${def.guns > 1 ? 's' : ''} a side, ${def.berths} berths)`, 6);
    this.logEvent(`The warden's writ raised a ${def.name} from the sea`);
    this.persist();
  }

  // the live harness's window on the sea: the GAME's own waveHeight (the
  // module instance holding the shore sampler \u2014 a dynamic import in dev can
  // land on a second, sampler-less instance under HMR timestamps)
  waveAt(x, z, tt) { return waveHeight(x, z, tt); }

  // The far writ: saltstead.goTo(lat, lon) \u2014 or goTo('port royal'),
  // goTo('kraken') \u2014 drops the warden's ship in the nearest safe water to
  // ANY place on earth. The inspection tool for any coast on the planet;
  // console-only, warden-only, like the writ itself.
  goTo(latOrName, lon) {
    if (!this.warden) { this.say('The far writ is the warden\u2019s alone', 4); return false; }
    let lat = latOrName;
    if (typeof latOrName === 'string') {
      const q = latOrName.trim().toLowerCase();
      const hit = HARBOURED.find((p) => p.name.toLowerCase().includes(q))
        || LEGENDS.find((l) => l.name.toLowerCase().includes(q) || l.id.includes(q));
      if (!hit) { this.say(`No port or legend answers to "${latOrName}"`, 5); return false; }
      const station = zoneOf(hit.id) || hit;
      lat = station.lat; lon = station.lon;
    }
    if (typeof lat !== 'number' || typeof lon !== 'number'
      || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      this.say('goTo wants (lat, lon) in degrees, or a port/legend name', 5);
      return false;
    }
    this.storyRuntime?.reset(); this.boardAttempt = null; this.enemyGrapple = null;
    const w = latLonToWorld(lat, Math.max(-180, Math.min(180, lon)));
    // spiral out for sailable water: prefer close-in, settle for any depth
    let spot = null;
    outer:
    for (let r = 0; r <= 2400 && !spot; r += 24) {
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const x = wrapX(w.x + Math.sin(ang) * r), z = w.z + Math.cos(ang) * r;
        const ll = worldToLatLon(x, z);
        if (elevation(ll.lat, ll.lon) < -1.5) { spot = { x, z }; break outer; }
      }
    }
    if (!spot) { this.say('No sailable water within reach of that spot', 5); return false; }
    resetLegendActions(this);
    this.ship.x = spot.x; this.ship.z = spot.z;
    this.ship.speed = 0; this.ship.rudder = 0;
    this.course = null; this.route = null; this.maps.course = null;
    this.passage = null;
    this.courseFromPilotage = false; this.handbackMode = null; this.handbackReason = '';
    this.geoClock = 0;
    const at = worldToLatLon(this.ship.x, this.ship.z);
    this.say(`THE FAR WRIT \u2014 she stands at ${at.lat.toFixed(2)}\u00b0, ${at.lon.toFixed(2)}\u00b0`, 6);
    this.logEvent(`The warden's far writ moved the ship to ${at.lat.toFixed(2)}, ${at.lon.toFixed(2)}`);
    this.persist();
    return true;
  }

  // Y's sibling: J steps the warden to wherever the chart is marked. Set a course
  // on the world chart (M) and press J to cross the sea in a stride \u2014 any water,
  // for testing the helmsman, the currents, the wrap, and the storms.
  wardenTeleport() {
    if (!this.warden || this.portui.open) return;
    if (!this.course) {
      this.say('Open the chart (M) and SHIFT-CLICK anywhere — the far writ takes her there', 6);
      return;
    }
    resetLegendActions(this);
    this.ship.x = wrapX(this.course.x);
    this.ship.z = this.course.z;
    this.ship.speed = 0;
    this.course = null; this.route = null; this.maps.course = null;
    this.passage = null;
    this.courseFromPilotage = false; this.handbackMode = null; this.handbackReason = '';
    this.geoClock = 0; // re-sample coast, zone and weather at the new berth at once
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    this.say(`THE WARDEN\u2019S WRIT \u2014 you stride across the sea to ${ll.lat.toFixed(1)}\u00b0, ${ll.lon.toFixed(1)}\u00b0`, 6);
    this.logEvent(`The warden stepped to ${ll.lat.toFixed(1)}, ${ll.lon.toFixed(1)}`);
    this.persist();
  }

  // C — belay the set course: the helm is lashed, the captain has the ship
  belayCourse() {
    this.harbourPilot?.cancel();
    this.v2?.quarryPilot.stop();
    if (!this.course) return;
    this.course = null;
    this.route = null;
    this.autoSweeps = false;
    this.routeLeg = 0;
    this.maps.course = null;
    this.passage = null; // a struck course makes no brag sheet
    this.say('BELAY THAT — the course is struck; the helm is lashed on the last heading', 5);
  }

  // ---- the passage layer (docs/PASSAGE.md) ----
  // The design law: the helmsman gets you there; the captain gets you there
  // faster, richer and readier. Everything below converts attention into
  // passage time, readiness, intel or gold — and AFK stays safe.

  // the live reload: crew size (combat.js), drilled gunnery (gundrill.js),
  // and the ship's temper (yarns.js) — one truth for all three batteries
  reload() {
    return drillReload(reloadTime(this.captaincy?.report().crew.actionReady ?? this.captaincy?.report().crew.effectiveCrew ?? this.crew), this.gunnery) * moraleReload(this.morale) * this.storyMods.reload * rosterBonuses(this.crewTraits).reloadMult;
  }

  // the boarding weight: a happy ship boards a shade heavier
  effCrew() {
    return Math.max(1, Math.round((this.captaincy?.report().crew.actionReady ?? this.captaincy?.report().crew.effectiveCrew ?? this.crew) * moraleBoard(this.morale)));
  }

  // real unwon legends with true bearings — what yarns and bottles talk about
  unwonLegends(max = 5) {
    const out = [];
    for (const l of LEGENDS) {
      if (l.kind === 'haven' || this.won.includes(l.id)) continue;
      const z = zoneOf(l.id);
      if (!z) continue;
      out.push({ name: l.name, dir: compassPoint(this.ship.x, this.ship.z, z.x, z.z) });
      if (out.length >= max) break;
    }
    return out;
  }

  idh(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h + 1; }

  nearFlotsam(kind, r) {
    for (const o of this.flotsamList) {
      if (o.kind === kind && Math.hypot(o.x - this.ship.x, o.z - this.ship.z) <= r) return o;
    }
    return null;
  }

  // one bell's event, dispatched (watchbill.js decided WHAT; this stages it)
  bellStrikes(kind, seed) {
    const handAt = (n) => crewPersona(n % Math.max(1, Math.min(this.crew, 13)));
    if (kind === 'yarn') {
      const hand = handAt(seed);
      const y = yarnFor(seed, this.unwonLegends());
      this.say(`${hand.name} ${y.text}`, 9);
      if (y.legend) this.logEvent(`${hand.name}'s yarn: ${y.legend.name}, away to the ${y.legend.dir}`);
      this.morale = moveMorale(this.morale, 0.02);
    } else if (kind === 'dispute') {
      if (this.dispute) return;
      const a = handAt(seed);
      let b = handAt(seed + 1);
      if (b.name === a.name) b = handAt(seed + 2);
      const d = disputeFor(seed, a.name, b.name);
      this.dispute = { until: this.t + FESTER_S };
      this.say(d.text, FESTER_S);
    } else if (kind === 'bottle' || kind === 'raft') {
      const o = this.nearFlotsam(kind, 2400);
      if (!o) return; // the lookout saw a wave — a quiet bell after all
      this.say(`The lookout sings out — ${kind === 'raft' ? 'a RAFT, and souls on it,' : 'a bottle bobbing'} `
        + `to the ${compassPoint(this.ship.x, this.ship.z, o.x, o.z)}`, 8);
    } else {
      const line = spectacleLine(kind, seed);
      if (!line) return;
      this.say(line, 9);
      this.logEvent(line);
      this.morale = moveMorale(this.morale, 0.01);
    }
  }

  // the heat's answer (chase.js): a hunter lifts over the horizon astern
  liftHunter(seed) {
    const b = hunterBerth(this.ship.x, this.ship.z, this.ship.yaw, seed);
    const ll = worldToLatLon(b.x, b.z);
    if (isLand(ll.lat, ll.lon)) return; // no hunter berths in a field
    const type = this.fac.hostileType;
    this.chaseId = this.merchants.spawnEscort(wrapX(b.x), b.z, b.yaw, type);
    this.say(type === 'navy'
      ? 'SAIL ASTERN — a KING’S CORVETTE lifts over the horizon, crowding canvas after us. Your name is known. Outsail her, run for shoals, round on her — or X heaves cargo over'
      : 'SAIL ASTERN — a BLACK RAIDER lifts over the horizon, hungry for a King’s hull. Outsail her, round on her — or X heaves cargo over', 12);
    this.logEvent('A hunter lifted over the horizon astern — the name is getting expensive');
  }

  // X — the jettison bargain (chase.js): gold for the sea, sprint for the ship
  jettisonCargo() {
    if (this.portui.open) return;
    if (!this.chaseId) { this.say('Nothing astern worth bribing — the cargo stays aboard', 4); return; }
    const plan = jettisonPlan(this.gold);
    if (!plan) { this.say('The chest is too bare to interest her — sail or fight', 5); return; }
    this.gold = plan.keep;
    this.sprintUntil = this.t + SPRINT_S;
    this.merchants.rout(this.chaseId);
    this.chaseId = null;
    this.say(`CARGO OVER THE SIDE — ${plan.cost} doubloons go to the sea, and the hunter heaves to `
      + `for the floating gold. The lightened hull FLIES (${SPRINT_S}s of sprint)`, 10);
    this.logEvent(`Jettisoned ${plan.cost} doubloons under a stern chase — the hunter stopped for the gold`);
    this.persist();
  }

  // P — the handlines (fishing.js)
  toggleLines() {
    if (this.mode === 'below' || this.portui.open) return;
    if (this.lines) {
      this.lines = false;
      this.lineState = null;
      this.say('Lines inboard', 3);
      return;
    }
    if (this.ship.speed > FISH_SPEED) {
      this.say('Too much way on her for handlines — slow below five knots (or anchor), then P again', 5);
      return;
    }
    this.lines = true;
    this.lineState = { biteAt: this.t + biteAfter(this.fishSeed), until: 0, bit: false };
    this.say('LINES OUT — the hands bait hooks and pay out the handlines. Wait for the take…', 6);
  }

  // E on a taken line: the strike
  landFish() {
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    const c = catchFor(this.fishSeed, ll.lat, ll.lon);
    this.fishSeed++;
    this.captaincy.recordCatch({id:`line:${++this.captaincy.state.work.catchSequence}`,name:c.name,value:c.value,portions:Math.max(2,Math.ceil(c.value/3))});
    this.v2.research.catch(c,this.captaincy.state.work.catchSequence);
    this.morale = moveMorale(this.morale, 0.01);
    this.lineState = { biteAt: this.t + biteAfter(this.fishSeed), until: 0, bit: false };
    this.say(`${c.name.toUpperCase()} comes over the rail — ${c.value} doubloons at the next port `
      + `· H opens Stores: keep it for the crew or the market`, 6);
    this.logEvent(`Caught ${c.name} — ${c.value} doubloons' worth in the well`);
  }

  // K — gun drill (gundrill.js): dry-fire the batteries between fights
  startDrill() {
    if (this.mode === 'below' || this.portui.open) return;
    if (this.crew < 1) { this.say('Gun drill needs hands at the guns — sign crew at a port', 5); return; }
    if (this.drillT > 0) return;
    if (this.t < this.drillCool) { this.say('The hands are still getting their breath — a minute between drills', 4); return; }
    const hostile = this.merchants.nearestHostile(this.ship.x, this.ship.z, this.fac.hostileType);
    if (hostile && hostile.dist < GUN_RANGE * 1.5) { this.say('No drills with an enemy in range — this one is live', 4); return; }
    if (this.gunnery >= GUNNERY_MAX - 1e-9) { this.say('The crews are drilled to the bone — no drill sharpens them further', 5); return; }
    this.drillT = DRILL_S;
    this.say('GUN DRILL — run out, prick the cartridge, dry-fire, worm and home. The crews dance it double time.', 6);
  }

  // U — the chip log (reckoning.js): departure, casts, and the book
  heaveChipLog() {
    if (this.mode === 'below' || this.portui.open) return;
    const cast = chipLog(this.castSeed++, this.ship.speed);
    this.v2?.research.logged();
    if (!this.reckoning) {
      this.reckoning = castReckoning(newReckoning(this.ship.x, this.ship.z), cast.estMs);
      this.say(`DEPARTURE TAKEN — ${cast.text}. The reckoning runs from here by heading and logged `
        + 'speed (U casts again; a star sight or a landfall fixes the book)', 10);
      this.logEvent(`Hove the chip log — ${cast.text}; departure taken`);
      return;
    }
    castReckoning(this.reckoning, cast.estMs);
    const ll = worldToLatLon(this.reckoning.x, this.reckoning.z);
    this.say(`${cast.text} — by the reckoning she stands at ${fmtPos(ll.lat, ll.lon)}`, 8);
    this.logEvent(`Hove the log — ${cast.text}; by the reckoning ${fmtPos(ll.lat, ll.lon)}`);
  }

  // a fix — star sight or landfall — corrects the reckoning and teaches why
  fixTheBook(how) {
    if (!this.reckoning) return;
    this.v2?.research.fix();
    const off = fixReckoning(this.reckoning, this.ship.x, this.ship.z);
    if (off > 0.05) {
      this.say(`${how} FIXES the reckoning — the book was out by ${off.toFixed(1)} km. `
        + 'The sea’s set did it: the log line cannot see the current.', 9);
      this.logEvent(`${how} found the reckoning ${off.toFixed(1)} km out — the current's set`);
    }
  }

  // 1 / 2 — the captain's word on a quarrel (yarns.js)
  callDispute(choice) {
    if (!this.dispute || this.t > this.dispute.until) return;
    const r = resolveDispute(choice, this.gold);
    this.gold += r.dGold;
    this.morale = moveMorale(this.morale, r.dMorale);
    this.dispute = null;
    this.say(r.text, 6);
    this.logEvent(r.text);
  }

  // E alongside a bottle: the sea's own mail (flotsam.js)
  openBottle(o) {
    this.flotsamTaken.add(o.id);
    this.flotsamList = this.flotsamList.filter((f) => f.id !== o.id);
    const lead = bottleLead(this.idh(o.id), !!this.treasureMap, this.unwonLegends());
    if (lead.kind === 'map') {
      const ll = worldToLatLon(this.ship.x, this.ship.z);
      const site = findDigSite(this.lootSeed, ll.lat, ll.lon);
      if (site) {
        this.treasureMap = { seed: this.lootSeed, lat: site.lat, lon: site.lon };
        this.lootSeed++;
        this.say('A BOTTLE comes aboard — inside, a TREASURE MAP in a dead man’s hand (M for the chart)', 9);
        this.logEvent('A message in a bottle — a treasure map, salt-stained but legible');
        this.persist();
        return;
      }
    }
    if (lead.kind === 'rumour') {
      this.say(`A BOTTLE comes aboard — a scrawled note: “${lead.legend.name}… `
        + `${lead.legend.dir} of these waters…”`, 9);
      this.logEvent(`A bottle's rumour: ${lead.legend.name}, away to the ${lead.legend.dir}`);
    } else {
      const gold = lead.gold || 20;
      this.gold += gold;
      this.say(`A BOTTLE comes aboard — ${gold} doubloons wrapped in oilcloth`, 6);
      this.logEvent(`A bottle held ${gold} doubloons in oilcloth`);
    }
    this.persist();
  }

  // E alongside a raft: castaways, under the survivors' law
  takeRaft(o) {
    this.flotsamTaken.add(o.id);
    this.flotsamList = this.flotsamList.filter((f) => f.id !== o.id);
    const souls = raftSouls(this.idh(o.id));
    this.v2.event({type:'crew-rescued',eventId:`raft:${o.id}`,count:souls.length,fromDanger:true});
    let joined = 0, grateful = 0;
    for (const s of souls) {
      if (s.join && this.crew < this.hullDef.berths) { this.crewExperience = recruitExperience(this.crewExperience, this.crew); this.crew++; joined++; } else grateful++;
    }
    const purse = grateful * GRATITUDE;
    this.gold += purse;
    this.morale = moveMorale(this.morale, 0.02);
    let msg = `${souls.length} castaway${souls.length > 1 ? 's' : ''} hauled off the raft`;
    if (joined) msg += ` — ${joined} sign${joined === 1 ? 's' : ''} articles on the spot`;
    if (grateful) msg += `${joined ? ';' : ' —'} ${grateful} press${grateful === 1 ? 'es' : ''} ${purse} grateful doubloons on you`;
    this.say(msg, 8);
    this.logEvent(msg);
    this.persist();
  }

  // Period signals are received and answered by actual ships.
  signalSquadron() {
    if (this.adventure?.active) return;
    this.signals.ui.el.hidden ? this.signals.ui.show() : this.signals.ui.hide();
  }

  // ---- the ground tackle (anchor.js) ----
  // Q lets go or weighs. The cable needs bottom it can find (CABLE_DEPTH)
  // and not too much way on her; riding to it she stops dead over the
  // ground and swings head to wind. The one honest way to PARK at sea.
  toggleAnchor() {
    if (this.harbourPilot?.moored) { this.harbourPilot.castOff(); return; }
    if (this.harbourPilot?.active && this.harbourPilot.phase !== 'berthing') {
      this.say('The crew have the lines — wait until she is clear before dropping anchor.', 5); return;
    }
    if (this.harbourPilot?.phase === 'berthing') this.harbourPilot.cancel();
    if (this.portui.open) return;
    if (this.anchorDown) {
      this.anchorDown = false;
      this.setAnchor(false);
      this.say('ANCHOR\u2019S AWEIGH \u2014 the hands walk the capstan and she\u2019s free', 4);
      this.persist();
      return;
    }
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    const depth = -elevation(ll.lat, ll.lon);
    const call = canLetGo(depth, this.ship.speed);
    if (!call.ok) {
      this.say(call.why === 'deep'
        ? `NO BOTTOM \u2014 the lead finds nothing here (the cable is good to ${CABLE_DEPTH} m; work into soundings near a coast)`
        : 'Too much way on her \u2014 luff up and slow below ~8 knots before you let go', 5);
      return;
    }
    this.anchorDown = true;
    this.setAnchor(true);
    this.say('LET GO! The cable roars out the hawse \u2014 she snubs round and rides to her anchor', 5);
    this.logEvent('Let go the anchor');
    this.persist();
  }

  // ---- the guns (combat.js) ----
  toggleShot() {
    this.shotKind = this.shotKind === 'round' ? 'chain' : 'round';
    this.say(this.shotKind === 'round'
      ? 'ROUND SHOT loaded \u2014 hole her hull, send her down'
      : 'CHAIN SHOT loaded \u2014 tear her rig, slow her', 4);
  }

  // world position of the firing side's rail, for the theatre; slot spaces
  // the guns down the rail on hulls that mount more than one a side
  muzzlePos(side, slot = 0) {
    const D = this.shipFrame.deck;
    const posts = gunPosts(D, this.shipFrame.scale, this.hullDef.guns);
    const m = localToWorld(this.ship, side * (D.maxX + 0.35 * this.shipFrame.scale), 0,
      posts[Math.min(slot, posts.length - 1)]);
    return { x: m.x, y: this.shipGroup.position.y + D.y + 0.36 * this.shipFrame.scale, z: m.z };
  }

  fireGuns() {
    if (this.portui.open) return;
    if (this.gunCool > 0) return; // the crew is still at the reload dance
    this.gunFiredThisFrame = true;

    // the Kraken's arms are ON the hull — every gun bears
    if (this.kraken && this.kraken.state === 'gripping') {
      const s = shootKrakenArm(this.kraken);
      if (!s.hit) return;
      this.gunCool = this.reload();
      this.storyRuntime.markShot();
      const arm = this.muzzlePos(this.shotSeed % 2 ? 1 : -1);
      this.combatFx.fire(arm, { x: arm.x + (this.shotSeed % 2 ? 12 : -12), z: arm.z }, true);
      this.shotSeed++;
      if (s.slain) return; // the frame loop pays the loot out
      this.say(`A tentacle blown clean off \u2014 ${this.kraken.arms} still grip her!`, 4);
      return;
    }

    // the dragon is a gun target only in her stoop
    const dp = this.monsterFx.dragonPos();
    if (this.dragon && dragonVulnerable(this.dragon) && dp) {
      const dist = Math.hypot(dp.x - this.ship.x, dp.z - this.ship.z);
      if (dist < GUN_RANGE && dp.alt < 30) {
        this.gunCool = this.reload();
      this.storyRuntime.markShot();
        const hit = unit2(this.shotSeed * 1.51, 88.3) < DRAGON_HIT;
        const b = beamBearing(this.ship.yaw, dp.x - this.ship.x, dp.z - this.ship.z);
        this.combatFx.fire(this.muzzlePos(b.side), { x: dp.x, z: dp.z }, !hit);
        this.shotSeed++;
        if (hit) {
          const w = woundDragon(this.dragon);
          if (w.fled && this.dragonZone === 'roc') {
            // no crag hoard for the Roc: driven off, she drops what her
            // talons tore from the last ship that fought back
            this.gold += ROC_GOLD;
            this.won.push('roc');
            this.grantRelic('dragon-lantern');
            this.storyRuntime.award({site: 'roc', action: 'driven-off'});
            this.say(`A TELLING HIT \u2014 THE ROC screams and drops her plunder: ${ROC_GOLD} doubloons rain into the sea beside you!`, 8);
            this.logEvent(`Drove off the Roc \u2014 ${ROC_GOLD} doubloons of dropped plunder`);
            this.persist();
          } else {
            this.say(w.fled
              ? 'A TELLING HIT \u2014 she shrieks and breaks for her crag in Snowdonia!'
              : `A hit! The ${this.dragonZone === 'roc' ? 'Roc' : 'dragon'} staggers in the air (${this.dragon.hp} more will do it)`, 5);
            if (w.fled) this.logEvent('Wounded Y Ddraig Goch \u2014 she fled to her crag');
          }
        } else {
          this.say('The ball sails past her wing', 3);
        }
        return;
      }
    }

    // a ship of the lanes: nearest hull in range and in the broadside arc
    let target = null;
    for (const [id, e] of this.merchants.live) {
      if (e.sinkT !== null) continue;
      const dx = e.m.x - this.ship.x, dz = e.m.z - this.ship.z;
      const dist = Math.hypot(dx, dz);
      if (dist > GUN_RANGE) continue;
      if (!target || dist < target.dist) target = { id, e, dist, dx, dz };
    }
    if (this.legendFx.dutchman) {
      const dx = this.legendFx.dutchman.x - this.ship.x;
      const dz = this.legendFx.dutchman.z - this.ship.z;
      const dist = Math.hypot(dx, dz);
      // iron passes clean through her — but let the player LEARN that
      if (dist < GUN_RANGE && (!target || dist < target.dist)) {
        target = { ghost: true, dist, dx, dz };
      }
    }
    if (target && !this.v2.canAttack(target.e?.m,'fire')) return;
    if (!target) { this.say('No sail in range of the guns', 3); return; }
    const b = beamBearing(this.ship.yaw, target.dx, target.dz);
    if (!inArc(b.off)) {
      this.say(`She doesn't bear \u2014 turn the ship (guns fire off the ${b.side > 0 ? 'starboard' : 'port'} beam)`, 4);
      return;
    }
    this.gunCool = this.reload();
      this.storyRuntime.markShot();
    if (target.ghost) {
      this.shotSeed++;
      this.combatFx.fire(this.muzzlePos(b.side),
        { x: this.ship.x + target.dx, z: this.ship.z + target.dz }, true);
      this.say('The broadside passes CLEAN THROUGH her \u2014 iron means nothing to the dead. Board her.', 6);
      return;
    }
    // the whole broadside goes at once: every gun on the bearing side rolls
    // its own ball (the shipwright's ladder is felt right here)
    const beforeTarget = {...target.e.dmg};
    let hits = 0, sank = false, lastDmg = null;
    for (let g = 0; g < this.hullDef.guns && !sank; g++) {
      this.shotSeed++;
      const hit = rollHit(this.shotSeed, target.dist);
      const aim = {
        x: target.e.m.x + (hit ? 0 : (this.shotSeed % 2 ? 18 : -14)),
        z: target.e.m.z + (hit ? 0 : (this.shotSeed % 3 ? 12 : -16)),
      };
      this.combatFx.fire(this.muzzlePos(b.side, g), aim, !hit);
      if (!hit) continue;
      const r = this.merchants.applyShotTo(target.id, this.shotKind);
      if (!r) break;
      hits++;
      lastDmg = r.dmg;
      if (r.sinking) sank = true;
    }
    if (hits) {this.v2.conduct(target.e.m,sank);this.v2.playerDamage(target.e.m,beforeTarget,target.e.dmg);}
    if (sank) this.v2.defeated(target.e.m);
    if (sank) {
      this.say(target.e.m.looted
        ? 'She goes down by the stern \u2014 an empty hull for the fishes'
        : 'HOLED THROUGH \u2014 she\u2019s going down! Most of her cargo goes with her\u2026', 6);
      this.logEvent('Sank her with round shot');
      this.heat = heatFromPlunder(this.heat, 120); // a sinking is talked about
    } else if (!hits) {
      this.say(this.hullDef.guns > 1 ? 'Short \u2014 the sea takes every ball' : 'Short \u2014 the sea takes the ball', 3);
    } else if (this.shotKind === 'chain') {
      this.say(`Chain tears through her rig \u2014 sails in ribbons (rig ${(lastDmg.rig * 100).toFixed(0)}%)`
        + (hits > 1 ? ` \u2014 ${hits} balls told` : ''), 4);
    } else {
      this.say(`A hit on the waterline (hull ${(lastDmg.hull * 100).toFixed(0)}%)`
        + (hits > 1 ? ` \u2014 ${hits} balls told` : ''), 4);
    }
  }

  boardPrize(wonFight = false, alongsideReady = false) {
    const prize = this.boardable;
    if (!prize || this.merchants.looted.has(prize.id)) return;
    if (!this.v2.canAttack(prize,'board')) return;
    const type = TYPES[prize.m.type] || TYPES.trader;
    if (!wonFight && !alongsideReady) {
      if (!this.boardAttempt) {
        this.boardAttempt = { id: prize.id, elapsed: 0 };
        this.say('GRAPPLES OUT — hold a matched course alongside for five seconds. Either ship can break away.', 6);
      }
      return;
    }
    if (!wonFight && prize.m.type !== 'derelict' && !prize.m.routed) {
      this.adventure.board(prize, Math.max(2, prize.m.crew || type.crew || (prize.m.type === 'indiaman' ? 4 : 2)));
      return;
    }

    if (prize.m.legendOrigin === 'mary-celeste') this.storyRuntime.award({site: 'mary-celeste', action: 'salvage'});
    if (prize.m.legendOrigin === 'bermuda-triangle') this.storyRuntime.markSalvage('bermuda-triangle');
    this.v2.loot(prize.m);
    this.merchants.strip(prize.id);
    this.lastPrizeId = prize.id; // the capture window opens
    // the pirate's edge: a lawless crew strips a prize to her bones
    const roll = lootRoll(this.lootSeed, type.goldMult);
    roll.gold = Math.round(roll.gold * this.fac.plunderMult);
    this.gold += roll.gold;
    // every purse warms the name (chase.js) and lifts the watch (yarns.js)
    this.heat = heatFromPlunder(this.heat, roll.gold);
    this.morale = moveMorale(this.morale, 0.05);
    const name = {
      trader: 'a merchantman', indiaman: 'an INDIAMAN', navy: 'a navy corvette',
      raider: 'a PIRATE RAIDER', derelict: 'a derelict',
    }[prize.m.type] || 'a merchantman';
    let msg = `Boarded ${name}! ${roll.gold} doubloons in her hold`;
    if (roll.hands && prize.m.type !== 'derelict') {
      if (this.crew < this.hullDef.berths) this.crewExperience = recruitExperience(this.crewExperience, this.crew);
      this.crew = Math.min(this.hullDef.berths, this.crew + 1);
      msg += ' \u2014 a sailor signs articles';
    }
    if (prize.m.type === 'derelict') {
      msg += ' \u2014 her crew\u2026 nowhere. The galley fires were still warm.';
    }
    if (roll.map && !this.treasureMap) {
      const ll = worldToLatLon(this.ship.x, this.ship.z);
      const site = findDigSite(this.lootSeed, ll.lat, ll.lon);
      if (site) {
        this.treasureMap = { seed: this.lootSeed, lat: site.lat, lon: site.lon };
        msg += ' \u2014 and a TREASURE MAP in the master\u2019s cabin (M for the chart)';
      }
    }
    this.lootSeed++;
    this.say(msg, 7);
    this.logEvent(msg.replace('Boarded ', 'Boarded ').replace('! ', ' \u2014 '));
    this.persist();
  }

  // haul the swimmers out of the water (survivors.js): each soul made up
  // their own mind about your flag in the water — joiners sign articles on
  // the spot (berths allowing); the rest press a grateful purse on you and
  // work their passage to the next port
  rescueSurvivors() {
    const souls = this.merchants.rescue(this.rescueReady);
    this.rescueReady = [];
    if (!souls.length) return;
    const rescuedFrom=Object.entries(souls.reduce((counts,s)=>{if(s.sourceId)counts[s.sourceId]=(counts[s.sourceId]||0)+1;return counts;},{})).map(([sourceId,count])=>({sourceId,count}));
    this.v2.event({type:'crew-rescued',eventId:`rescue:${++this.v2.state.sequence}`,count:souls.length,fromDanger:true,rescuedFrom});
    let joined = 0, grateful = 0;
    for (const s of souls) {
      if (s.join && this.crew < this.hullDef.berths) { this.crewExperience = recruitExperience(this.crewExperience, this.crew); this.crew++; joined++; } else { grateful++; }
    }
    const purse = grateful * GRATITUDE;
    this.gold += purse;
    let msg = `${souls.length} soul${souls.length > 1 ? 's' : ''} hauled from the water`;
    if (joined) msg += ` — ${joined} sign${joined === 1 ? 's' : ''} articles on the spot`;
    if (grateful) msg += `${joined ? ';' : ' —'} ${grateful} press${grateful === 1 ? 'es' : ''} a grateful ${purse} doubloons on you and ask${grateful === 1 ? 's' : ''} for the next port`;
    this.say(msg, 8);
    this.logEvent(msg);
    this.persist();
  }

  // the Flying Dutchman struck no colours in three hundred years — but on a
  // matched course in a screaming storm, a bold crew can step across
  boardDutchman(alongsideReady = false) {
    if (this.dutchmanTaken || !this.dutchmanBoardable) return;
    if (!alongsideReady) {
      this.boardAttempt = { id: 'flying-dutchman', elapsed: 0 };
      this.say('GRAPPLES OUT — stay alongside the ghost for five seconds.', 6);
      return;
    }
    const ghost = this.legendFx.dutchman;
    if (ghost) this.adventure.board({id: 'flying-dutchman', m: {...ghost, type: 'ghost'}}, 6);
  }

  finishDutchman() {
    if (this.dutchmanTaken) return;
    const pay = dutchmanCargo(this.lootSeed);
    this.lootSeed++;
    this.gold += pay;
    this.dutchmanTaken = true;
    this.grantRelic('dutchman-compass');
    this.storyRuntime.award({site: 'flying-dutchman', action: 'boarded'});
    this.say(`You board the FLYING DUTCHMAN \u2014 her cursed cargo is yours: ${pay} doubloons. `
      + 'She fades like fog off a glass\u2026', 9);
    this.logEvent(`Boarded the Flying Dutchman in the storm \u2014 ${pay} doubloons of cursed cargo`);
    this.persist();
  }

  // the Fountain of Youth: the sweet water mends hull, rig, and the
  // crippled flag — once a visit; the fountain remembers greedy captains
  drinkFountain() {
    this.hull.rig = 1;
    this.hull.hull = 1;
    this.crippled = false;
    this.fountainUsed = true;
    this.storyRuntime.award({site: 'fountain-of-youth', action: 'restored'});
    this.say('The crew hauls casks of the SWEET WATER aboard — seams close, canvas mends, the ship is YOUNG again', 9);
    this.logEvent('Drank of the Fountain of Youth at Bimini — the ship made whole');
    this.persist();
  }

  // Davy Jones' Locker: treasure sunk over the trench is banked FOREVER
  bankTreasure() {
    if (this.gold <= 0) return;
    const sum = this.gold;
    this.banked += sum;
    this.storyRuntime.award({site: 'davy-jones', action: 'bank', amount: sum});
    this.gold = 0;
    this.say(`${sum} doubloons go down into the dark \u2014 BANKED in the Locker, forever. `
      + `(Vault: ${this.banked})`, 8);
    this.logEvent(`Consigned ${sum} doubloons to Davy Jones' Locker \u2014 the vault holds ${this.banked}`);
    this.persist();
  }

  // the dragon's crag: heave to under Snowdon and the longboat climbs to it
  lootHoard() {
    if (this.won.includes('dragons-wales')) return;
    this.won.push('dragons-wales');
    this.storyRuntime.award({site: 'dragons-wales', action: 'hoard'});
    this.gold += HOARD_GOLD;
    this.grantRelic('dragon-lantern');
    this.hoardReady = false;
    this.say(`THE HOARD \u2014 the longboat returns heaped with ${HOARD_GOLD} doubloons `
      + 'of sea-plunder from her crag!', 8);
    this.logEvent(`The longboat looted the dragon's hoard in Snowdonia \u2014 ${HOARD_GOLD} doubloons`);
    this.persist();
  }

  takePrize() {
    const pose = this.merchants.take(this.lastPrizeId);
    this.lastPrizeId = null;
    if (!pose) return;
    this.crew -= PRIZE_CREW;
    this.morale = moveMorale(this.morale, 0.03); // a prize astern is money made
    this.fleet.add(pose.x, pose.z, pose.yaw, this.v2.state.pendingPrize?.targetClass);
    this.v2.captured();
    this.say(`A prize crew of ${PRIZE_CREW} takes her \u2014 she falls in astern. `
      + `(${this.crew} ${this.crew === 1 ? 'hand' : 'hands'} left aboard)`, 7);
    this.logEvent(`Took her as a prize \u2014 a crew of ${PRIZE_CREW} put aboard, she falls in astern`);
    this.persist();
  }

  // the toast that marks crossing INTO a legend's waters — discovery is the
  // reward; the chart only ever promised a name
  enterZone(legend) {
    const lines = {
      'bermuda-triangle': 'The BERMUDA TRIANGLE \u2014 the compass swims, the fog thickens\u2026 trust nothing the instruments say',
      'corryvreckan': 'The CORRYVRECKAN \u2014 the great whirlpool. Ride the rim for the slingshot; the core dismasts',
      'kraken-deep': 'The Norwegian deeps. Old charts write here: HIC SUNT MONSTRA',
      'dragons-wales': 'The Irish Sea, under Snowdonia \u2014 keep a man watching the SKY',
      'flying-dutchman': 'The Cape of Good Hope \u2014 in every storm, they say, SHE rounds it still',
      'davy-jones': 'DAVY JONES\u2019 LOCKER \u2014 the deepest water on earth. The sails hang dead\u2026 treasure sunk here is banked forever (E to consign)',
      'maelstrom': 'THE MAELSTROM \u2014 the one the word comes from. Ride the rim; the core takes rigs',
      'charybdis': 'CHARYBDIS \u2014 she swallowed six of Odysseus\u2019s men. The rim is the fastest water in the Mediterranean',
      'sirens': 'THE SIRENS\u2019 water \u2014 the wind itself forgets to blow. Keep way on her if you can',
      'umibozu': 'The UMIB\u014cZU\u2019s sea \u2014 say nothing, touch nothing, sail through. The wind dies where it watches',
      'roc': 'The Roc\u2019s sky, north of Madagascar \u2014 a wingspan that shadows the DECK. Watch above',
      'leviathan': 'The Red Sea. Scripture wrote a monster here and the scripture was RIGHT',
      'white-whale': 'Mocha Island \u2014 the White Whale\u2019s water. She RAMS trespassers. You are trespassing',
      'mary-celeste': 'The GHOST FLEET \u2014 sails set, cargo whole, crews gone. The salvage nobody dares',
      'fountain-of-youth': 'Bimini \u2014 the sweet water. Heave to over the spring and E mends the ship',
      'selkie-skerries': 'The SELKIE SKERRIES \u2014 ride to anchor through a night; one may sign your articles',
      'cape-horn': 'CAPE HORN \u2014 no myth, which is the horror of it. The williwaws never stop',
      'ryugu': 'RY\u016aG\u016a-J\u014c \u2014 the Dragon Palace under the sea. Heave to and E dives for the tribute',
      'plate-fleet': 'The 1715 PLATE FLEET \u2014 Spanish silver on the seabed below. Heave to and E sends the divers down',
      'el-dorado': 'The Amazon\u2026 upriver, they say, a city of GOLD. Anchor and E mounts the expedition',
    };
    const line = lines[legend.id];
    if (line) this.say(line, 9);
    this.logEvent(`Entered the waters of ${legend.name}`);
  }

  frame() {
    const now = performance.now();
    const rawDt = (now - this.last) / 1000; // unclamped — the watchdog's truth
    const dt = Math.min(0.05, rawDt);
    this.last = now;
    if (document.hidden || feedbackOpen() || this.storyRuntime?.journal.open) return;
    if (this.adventure?.active) { this.starterTools.render(); this.adventure.frame(dt); return; }
    this.watchFrame(rawDt);
    this.t += dt;
    const t = this.t, k = this.keys;
    const skyT = t + this.dayStart;
    const sol = solarState(skyT); // the sky rules the Dutchman and the sights
    this.lastNight = sol.nightness > 0.5; // the crew's brains know the hour

    // dusk to dawn, every living ship hangs a lantern at the masthead —
    // yours throws real light on the sails, the rest burn as far-off points
    // (fog-proof, so a sail at night is FOUND by her light)
    const lanternsUp = sol.dayness < 0.42;
    this.setLantern(lanternsUp);
    this.mastLight.intensity += ((lanternsUp ? 14 : 0) - this.mastLight.intensity)
      * Math.min(1, dt * 2);

    // a living wind: direction breathes AROUND the base bearing (bounded, so
    // it can never spin onto the bow and stall the game), strength gusts by
    // +-45% on a ~90 s cycle. The base is the procedural wind field (wind.js):
    // trades, westerlies, doldrums and horse latitudes by latitude, at real
    // magnitudes since 2026-07-26. weather.js then SHELTERS it inshore — a
    // harbour keeps 1/1.9 of blue water's wind — so stacked with the gait a
    // crossing genuinely flies. A storm's vortex (storms.js) is laid over it
    // wherever a cyclone has the ship
    const storm = stormWindAt(this.ship.x, this.ship.z, skyT); // skyT: storms persist across reload
    const wf = storm || windAt(this.ship.x, this.ship.z);
    this.wind.from = wf.from + 0.3 * Math.sin(t * 0.011) + 0.12 * Math.sin(t * 0.037);
    const gusts = 0.3 * Math.sin(t * 0.07) + 0.15 * Math.sin(t * 0.21);
    // over land the ship is on a river: sheltered inshore wind, not the
    // blue-water build the raw sea-coast distance would claim.
    //
    // THE STORM RIM IS A SEAM, so the gale is laid OVER the ambient wind
    // instead of replacing it: storms.js runs the vortex speed to 0 at the eye
    // AND at the rim, so `max(WIND_FLOOR, vortex)` dropped the wind to the floor
    // exactly where the ship crosses into the storm. That was invisible while
    // the floor was 10 and the whole world blew 10; with a real wind field it is
    // a 15 m/s westerly going slack at the rim and filling again toward the
    // eyewall. Taking the greater of the two makes the rim continuous in speed
    // and keeps the eye a real lull — down to the ambient wind, not to nothing.
    const ambient = windProfile(this.overLand ? 0 : this.coastDist,
      windAt(this.ship.x, this.ship.z).speed * (1 + gusts));
    this.wind.speed = storm ? Math.max(ambient, wf.speed) : ambient;
    // the Horn: the williwaws never stop — whatever the forecast says
    if (this.zone && STORM_ZONES.includes(this.zone.legend.id)) {
      this.wind.speed *= STORM_WIND_MULT;
    }

    // the sea takes the wind's shape — TWO populations now (waves.js): the
    // local wind-sea (chop) answers the breeze in minutes; the long rollers
    // (swell) need a hard wind and open water, and they are the ocean's
    // MEMORY — slow to build, slow to die, so a dropped gale leaves the deep
    // sea rolling under a quiet wind while sheltered water lies genuinely
    // calm. Storms drive the rollers hardest. Over land the water is a
    // RIVER: near-flat whatever the wind, and it settles quickly.
    let bandsWant;
    if (this.overLand) {
      bandsWant = { swell: RIVER_STATE, chop: RIVER_STATE };
    } else {
      const b = seaBandsFor(this.wind.speed, this.coastDist);
      const sc = this.stormField ? this.stormField.seaScale : 1;
      bandsWant = { swell: b.swell * sc, chop: b.chop * (1 + (sc - 1) * 0.5) };
    }
    this.seaBands.swell += (bandsWant.swell - this.seaBands.swell)
      * Math.min(1, dt * (this.overLand ? 0.35 : 0.015)); // rollers: a minute either way
    this.seaBands.chop += (bandsWant.chop - this.seaBands.chop)
      * Math.min(1, dt * (this.overLand ? 0.35 : 0.08));   // wind-sea: seconds
    setSeaBands(this.seaBands.swell, this.seaBands.chop);
    this.swell = Math.max(this.seaBands.swell, this.seaBands.chop);
    // THE SEA ANSWERS THE WIND (sea v2 Phase B). The wind-sea's whole fan eases
    // downwind over about a minute; the swell's over a quarter of an hour, so a
    // shift leaves a genuine CROSSED sea and the player can read direction and
    // strength straight off the water. This is only safe because the phase is
    // local now: v1's world-absolute phase pivoted the field about a point
    // twenty kilometres away and the ship bucked (48b05ae). Called BEFORE
    // anything samples the sea this frame, so hull and shader share the axes.
    if (!this.seaAxisSet) {
      const a = waveAxisFor(this.wind.from);
      setWaveAxes(a, a);
      this.seaAxisSet = true;
    }
    easeWaveAxes(this.wind.from, dt);

    this.harbourPilot.beforeFrame(dt);
    if (this.harbourPilot.active) {
      this.ship.rudder = 0;
    } else if (this.mode === 'helm') {
      const rt = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
      this.ship.rudder += (rt - this.ship.rudder) * Math.min(1, dt * 5);
      const trimStep = dt * (this.helmLashed ? 0.2 : 0.45);
      if (k.has('KeyW')) this.ship.trim = Math.max(0, this.ship.trim - trimStep);
      if (k.has('KeyS')) this.ship.trim = Math.min(1, this.ship.trim + trimStep);
    } else if (this.course && this.route && this.crew >= 1 && !this.anchorDown && !this.aground) {
      // THE HELMSMAN (helmsman.js + lanes.js, verify-gated): a hand steers the
      // ROUTE laid from the chart — through the fast water and WITH the wind,
      // rudder for the mark, trim for the point of sail, tacking upwind — while
      // the captain walks the deck, works the guns, or goes below. The captain
      // at the wheel (T) always overrides; the anchor and the sand always win.
      // the hand at the wheel is only as good as the watch you can muster: a
      // lone hand pinches, a full crew sails near-optimal (helmsman.js skill).
      // THE SHEETS ARE A SECOND JOB: hand one keeps the helm; only a second
      // hand mans the sheets. Alone, the helmsman lashes the wheel, cleats
      // the sheet at a coarse notch, and his trim answers SLOWLY (0.15/s vs a
      // sail-hand's crisp 1.2/s) — the berth ladder buys real sailing.
      const helmSkill = Math.max(0.6, Math.min(1, 0.55 + 0.06 * this.crew));
      const sheets = this.crew - 1;
      // the helmsman knows his set (currents.js): he aims off, up-current of
      // the mark, so the Gulf Stream can't carry a Boston course to Nova
      // Scotia — rivers have no fair current, so inland he steers plain
      const set = this.overLand ? null : currentAt(this.ship.x, this.ship.z);
      const clear = (ax, az, bx, bz) => seaLeg(ax, az, bx, bz,
        Math.max(0, Math.min(pilotClearance(this.spec), this.coastDist - 0.5)));
      let order = pilotOrder(this.ship, this.route, this.routeLeg, this.wind,
        t, helmSkill, sheets, set, this.coastDist, clear);
      if (order.blocked) {
        // A windward board or current may move us outside the original
        // corridor. Re-plan from the real position, never steer a stale leg.
        const replanned = laneRoute(this.ship.x, this.ship.z, this.course.x, this.course.z, pilotClearance(this.spec));
        if (replanned?.length) {
          this.route = replanned; this.routeLeg = 0;
          this.maps.routeLL = replanned.map((p) => worldToLatLon(p.x, p.z));
          order = pilotOrder(this.ship, replanned, 0, this.wind,
            t, helmSkill, sheets, set, this.coastDist, clear);
        }
      }
      const wasSweeps = this.autoSweeps;
      this.autoSweeps = order.sweeps;
      this.autoPivot = order.pivot;
      if (this.autoSweeps && !wasSweeps) {
        this.say('NARROW WATER — the helmsman hands canvas and calls for sweeps or a longboat tow.', 5);
      }
      this.routeLeg = order.next;
      this.maps.routeLeg = order.next; // the chart drops marks already made
      if (order.blocked) {
        this.say('THE HELMSMAN HEAVES TO — breakers ahead; the ship has left the safe passage. Set a new course or take the helm (T).', 8);
        this.course = null; this.route = null; this.maps.course = null;
        this.passage = null; this.helmStopped = true; this.autoSweeps = false;
        this.ship.speed = 0; this.ship.rudder = 0;
      } else if (order.arrived) {
        this.say('THE MARK IS MADE — the helmsman heaves to and hands you the ship', 7);
        this.logEvent('The helmsman made the set course');
        // the brag sheet (watchbill.js): a long enough road makes the record book
        if (this.passage && this.passage.km >= RECORD_KM) {
          const st = passageStats(this.passage.km, this.t - this.passage.t0);
          const best = !this.bests || st.kmMin > this.bests.kmMin;
          if (best) this.bests = st;
          this.logEvent(`Passage made: ${st.km} km in ${st.min} min (${st.kmMin} km/min)`
            + (best ? ' — THE BEST YET' : ''));
          if (best) this.say(`A RECORD PASSAGE — ${st.km} km in ${st.min} minutes. The log remembers.`, 8);
          this.persist();
        }
        this.passage = null;
        this.course = null;
        this.route = null;
        this.maps.course = null;
        this.ship.trim = 0;
        this.helmStopped = true;
        this.autoSweeps = false;
        this.ship.speed = 0;
        this.ship.rudder = 0;
      } else {
        this.ship.rudder += (order.rudder - this.ship.rudder) * Math.min(1, dt * 4);
        // in a whole gale the hand shortens sail himself (storms.js REEF) —
        // the honest watch never tears her canvas; pressing is wheel work
        const wantTrim = this.wind.speed > REEF_WIND
          ? Math.min(order.trim, REEF_TRIM) : order.trim;
        this.ship.trim += (wantTrim - this.ship.trim) * Math.min(1, dt * (sheets >= 1 ? 1.2 : 0.15));
        this.lastHelmOrder = order;
        const llNow = worldToLatLon(this.ship.x, this.ship.z);
        const call = helmAnnouncement(this.helmVoiceState, {
          active: true, tacking: order.tacking,
          tackSign: wrapAngle((order.heading ?? this.ship.yaw) - this.wind.from),
          set, currentName: nearestCurrentName(llNow.lat, llNow.lon),
        });
        this.helmVoiceState = call.state;
        if (call.text) this.say(call.text, 5);
      }
    } else if (this.aground || this.helmStopped) {
      this.lastHelmOrder = null; this.helmVoiceState = null;
      // beached with nobody at the tiller: she STAYS beached — no lashed
      // tiller quietly walking her off the sand while the captain's forward
      this.ship.rudder *= 1 - Math.min(1, dt * 2);
    } else {
      // off the tiller it's lashed: hold the course, but if the wind's
      // breathing walks the bow into irons, bear away until the sail draws
      const relNow = wrapAngle(this.ship.yaw - this.wind.from);
      this.ship.rudder += (crewRudder(relNow) - this.ship.rudder) * Math.min(1, dt * 2);
    }
    // autosave the voyage every 20 s
    this.saveClock -= dt;
    if (this.saveClock <= 0) { this.saveClock = 20; this.persist(); }

    // geography, throttled: coast distance drives the gait and the checks
    this.geoClock -= dt;
    if (this.geoClock <= 0) {
      this.geoClock = 0.25;
      const ll = worldToLatLon(this.ship.x, this.ship.z);
      this.coastDist = coastDistGame(ll.lat, ll.lon);
      // inside the coastline polygons the ship is river-sailing, however far
      // the SEA coast is: no blue-water gait up the Amazon, and the ground
      // is always live under her keel
      this.overLand = isLand(ll.lat, ll.lon);
      this.port = nearestService(ll.lat, ll.lon);
      // the sloop's bolt-hole: water too thin for a warship's keel — a
      // hunting corvette breaks off rather than follow you over the shoal
      this.shoalWater = elevation(ll.lat, ll.lon) > NAVY_SHOAL;
      // the legends layer wakes by geography: which zone are we inside?
      const wasZone = this.zone && this.zone.legend.id;
      this.zone = legendAt(ll.lat, ll.lon);
      if (this.zone && this.zone.legend.id !== wasZone) this.enterZone(this.zone.legend);
      if (!this.zone && this.diveN > 0) this.diveN = 0; // a fresh visit, fresh wrecks
      // the storm sky (storms.js): a cyclone greys the heavens and lifts the
      // sea; fair otherwise. weatherLock lets the showreel force its own beat.
      // Gloom EASES in so crossing a storm edge never snaps the sky (skyT so
      // storms track the persistent season clock, not the session).
      this.stormField = stormFieldAt(this.ship.x, this.ship.z, skyT);
      if (!this.weatherLock) {
        this.weatherState = this.stormField.weatherState;
        this.gloom += (this.stormField.gloom - this.gloom) * 0.12;
      }
      // the sea's own post (flotsam.js): what floats within the lookout's
      // reach — skyT, so the same wreckage rides across a reload
      this.flotsamList = flotsamNear(skyT, this.ship.x, this.ship.z)
        .filter((o) => !this.flotsamTaken.has(o.id));
      // the running survey (survey.js): NEW coast in sight inks the book
      if (!this.overLand && this.coastDist < SURVEY_R
        && markCell(this.surveyed, ll.lat, ll.lon) && !this.surveyTold) {
        this.surveyTold = true;
        this.say('The survey inks a new reach of coastline — an admitted port buys the fair copy', 6);
      }
    }
    // the trade lanes live: merchants stream, sail, flee, and count as
    // contacts — each sail reading the player's FLAG (faction.js), and any
    // corvette under signal orders hunting her handed quarry instead
    this.merchants.boardTarget = { x: this.ship.x, z: this.ship.z, yaw: this.ship.yaw, speed: this.ship.speed, beam: this.spec.beam };
    this.merchants.boardQuarry = (Math.abs(this.ship.speed) < 2.5 || this.hull.rig < 0.55)
      && (this.port?.dist ?? Infinity) > 1000;
    this.merchants.update(t, dt, this.ship.x, this.ship.z, this.wind.from,
      this.shoalWater, lanternsUp, this.faction,
      /* latAbs for the swimmers' clock rides after quarryOf */ (id) => {
        const rid = this.assist.get(id);
        if (!rid) return null;
        const target = this.merchants.live.get(rid);
        if (!target || target.sinkT !== null || target.m.routed || target.m.looted) {
          this.assist.delete(id); // the chase is over, resume the patrol
          return null;
        }
        return { x: target.m.x, z: target.m.z };
      }, Math.abs(worldToLatLon(this.ship.x, this.ship.z).lat));

    // the sea keeps its account of the ignored: swimmers the fins found
    {
      const taken = this.merchants.consumeTaken();
      if (taken > 0) {
        const warm = Math.abs(worldToLatLon(this.ship.x, this.ship.z).lat) < 42;
        this.say(warm
          ? `The fins closed in — ${taken > 1 ? 'the swimmers are' : 'the swimmer is'} gone`
          : 'The cold sea took the swimmers', 6);
        this.logEvent(warm ? 'The sharks took the swimmers' : 'The sea took the swimmers');
      }
    }

    // the squadron works its guns: an assisting corvette in range of her
    // raider throws real broadsides (the same dice the corvette rolls at a
    // pirate player) — the navy's edge is OTHER SHIPS fighting your fight
    for (const [aid, rid] of this.assist) {
      const cor = this.merchants.live.get(aid);
      const rdr = this.merchants.live.get(rid);
      if (!cor || cor.sinkT !== null) { this.assist.delete(aid); continue; }
      if (!rdr || rdr.sinkT !== null) { this.assist.delete(aid); continue; }
      const d = Math.hypot(cor.m.x - rdr.m.x, cor.m.z - rdr.m.z);
      this.assistCool.set(aid, (this.assistCool.get(aid) ?? 2) - dt);
      if (this.v2.canAttack(rdr.m,'fire',false) && d < GUN_RANGE && (this.assistCool.get(aid) ?? 0) <= 0) {
        this.assistCool.set(aid, NAVY_RELOAD);
        const volley=npcBroadside(profileFor(cor.m).guns,this.shotSeed,d);
        this.shotSeed=volley.seed;
        for(const shot of volley.shots){
          if(rdr.sinkT!==null)break;
          const from={x:cor.m.x,y:this.shipGroup.position.y+1.6,z:cor.m.z};
          const aim=shot.hit?{x:rdr.m.x,z:rdr.m.z}:{x:rdr.m.x+(shot.seed%2?18:-15),z:rdr.m.z+(shot.seed%3?-12:16)};
          this.combatFx.fire(from,aim,!shot.hit);
          if(shot.hit){
            const result=applyNpcShotToMerchant(this.merchants,rid,shot.kind);
            if(result?.sinking){
              this.v2.defeated(rdr.m,false,aid);
              this.say('The squadron’s guns tell — the raider is GOING DOWN',6);
              this.logEvent('A signalled naval ship sank a raider');
            }
          }
        }
      }
    }

    // the lookout sings out each sail ONCE as she comes in view from the
    // tops (LOOKOUT_R reaches far past the deck fog — that's the tops'
    // whole job), one hail at a time so a busy sea doesn't shout you down
    if (this.t > (this.hailCool || 0)) {
      for (const s of this.merchants.sails()) {
        if (this.hailed.has(s.id) || s.looted) continue;
        if (Math.hypot(s.x - this.ship.x, s.z - this.ship.z) > LOOKOUT_R) continue;
        this.hailed.add(s.id);
        this.hailCool = this.t + 8;
        const what = {
          trader: 'merchant sail', indiaman: 'an INDIAMAN, deep-laden',
          navy: 'a NAVY corvette', raider: 'a PIRATE \u2014 she flies the black',
          derelict: 'a dead ship adrift',
        }[s.type] || 'a sail';
        const hunter = this.fac.hostileType;
        const tail = s.type === hunter ? ' \u2014 mind her guns'
          : s.type === 'raider' && this.faction === 'navy' ? '' // covered by the hunter line
            : s.type === 'derelict' ? ' \u2014 salvage for the taking'
              : (s.type === 'trader' || s.type === 'indiaman') && this.faction === 'navy'
                ? ' \u2014 she dips her colours to the King' : '';
        this.say(`SAIL HO! ${what} to the `
          + `${compassPoint(this.ship.x, this.ship.z, s.x, s.z)}${tail}`, 6);
        break;
      }
    }

    // your side's hunter works her guns: the King's corvettes at a pirate,
    // the raiders at a King's ship — whoever she is, she shoots FIRST
    {
      const hostile = this.merchants.nearestHostile(this.ship.x, this.ship.z, this.fac.hostileType);
      this.encounterClock -= dt;
      if (this.encounterClock <= 0 && encounterAllowed({ portDistance: this.port?.dist ?? Infinity,
        coastDistance: this.coastDist, hostileDistance: hostile?.dist ?? Infinity })) {
        const berth = encounterBerth(this.ship, this.lootSeed + Math.floor(t));
        if (berth) {
          const profile = ambientHunterProfile(this.fac.hostileType, this.hullId);
          this.merchants.spawnEscort(berth.x, berth.z, berth.yaw, this.fac.hostileType, profile);
          this.say('HOSTILE SAIL — an armed hunter closes. Fight, outrun her, or make for harbour.', 8);
        }
        this.encounterClock = ENCOUNTER_INTERVAL;
      }
      this.hostileDist = hostile ? hostile.dist : Infinity; // the band reads the danger too
      for (const [id, cool] of this.navyCool) {
        this.navyCool.set(id, cool - dt);
      }
      if (hostile && !hostile.m.missionForce && hostile.dist < GUN_RANGE && this.v2.canAttack(hostile.m,'fire',false)) {
        if (!this.navyCool.has(hostile.id)) this.navyCool.set(hostile.id, 2.5); // she runs out her guns first
        const cool = this.navyCool.get(hostile.id);
        if (cool <= 0) {
          this.navyCool.set(hostile.id, NAVY_RELOAD);
          const from = { x: hostile.m.x, y: this.shipGroup.position.y + 1.6, z: hostile.m.z };
          const volley = npcBroadside(profileFor(hostile.m).guns, this.shotSeed, hostile.dist);
          this.shotSeed = volley.seed;
          for (const shot of volley.shots) {
            const aim = shot.hit ? { x: this.ship.x, z: this.ship.z }
              : { x: this.ship.x + (shot.seed % 2 ? 20 : -16), z: this.ship.z + (shot.seed % 3 ? -14 : 18) };
            this.combatFx.fire(from, aim, !shot.hit);
            if (!shot.hit) continue;
            const rigBefore = this.hull.rig;
            applyNpcShot(this.hull, shot.kind);
            this.captaincy.takeWounds(.09);
            this.hull.rig = rigBefore - (rigBefore - this.hull.rig) * this.storyMods.rigDamage;
            const her = this.fac.hostileType === 'raider' ? 'a raider' : 'a corvette';
            if (isSinking(this.hull)) {
              this.sufferHoling(`${her}\u2019s broadside`);
              break;
            } else {
              this.say(shot.kind === 'chain'
                ? `CHAIN SHOT rips your rig (${(this.hull.rig * 100).toFixed(0)}%) \u2014 R for chain, F to answer her`
                : `A ball strikes your hull (${(this.hull.hull * 100).toFixed(0)}%) \u2014 she means to SINK you`, 5);
            }
          }
        }
      }
    }

    // hull meets hull (collide.js): capsule contact with every live ship
    // nearby — hulls shoulder apart, the way comes off both, and a hard ram
    // wounds through the same damage states a broadside uses
    {
      const me = { x: this.ship.x, z: this.ship.z, yaw: this.ship.yaw, speed: this.ship.speed };
      for (const [id, e] of this.merchants.live) {
        if (e.sinkT !== null) continue;
        if (Math.abs(e.m.x - me.x) > 60 || Math.abs(e.m.z - me.z) > 60) continue;
        const hit = collideShips(me, this.spec, e.m, e.spec);
        if (!hit) continue;
        const push = hit.depth * 0.55;
        this.ship.x += hit.nx * push; this.ship.z += hit.nz * push;
        e.m.x -= hit.nx * push; e.m.z -= hit.nz * push;
        this.ship.speed *= 0.72; e.m.speed *= 0.72;
        const sev = ramSeverity(hit.closing);
        if (sev > 0 && this.v2.canAttack(e.m,'ram',false) && this.t > (this.ramCool || 0)) {
          this.ramCool = this.t + 1.2;
          // both bows pay, the lighter hull pays more — mass by length
          const share = e.spec.length / (this.spec.length + e.spec.length);
          this.hull.hull = Math.max(0, this.hull.hull - 0.55 * sev * share);
          const beforeRam={...e.dmg};
          const r = this.merchants.ram(id, sev * (1 - share) * 1.6);
          this.v2.playerDamage(e.m,beforeRam,e.dmg);
          this.v2.conduct(e.m,!!r?.sinking);
          if(r?.sinking)this.v2.defeated(e.m);
          this.logEvent('Collision at sea \u2014 the carpenter is not pleased');
          if (isSinking(this.hull)) {
            this.sufferHoling('a collision at sea');
          } else if (r && r.sinking) {
            this.say('COLLISION \u2014 your bow stove her side clean in. She\u2019s going down!', 6);
          } else {
            this.say(`COLLISION \u2014 the hulls grind apart (your hull ${(this.hull.hull * 100).toFixed(0)}%)`, 5);
          }
        }
      }
    }

    // sail through the wreckage: floating cargo comes aboard by boathook
    {
      const got = this.merchants.collectFlotsam(this.ship.x, this.ship.z);
      if (got > 0) {
        this.gold += got;
        this.say(`Flotsam hooked aboard \u2014 ${got} doubloons of floating cargo`, 5);
        this.logEvent(`Salvaged ${got} doubloons of flotsam from a sinking`);
      }
    }

    // the ghost of the Cape: a filthy night raises her (dutchmanSails) — and with
    // procedural storms deferred to a later plan, she also haunts her own Cape
    // waters after dark, so the legend stays reachable until storms drive the sky
    const inCape = this.zone && this.zone.legend.id === 'flying-dutchman';
    const dutchOn = !this.dutchmanTaken
      && (dutchmanSails(this.weatherState, sol.nightness) || (inCape && sol.nightness > 0.4));
    this.legendFx.update(t, this.ship.x, this.ship.z, dutchOn, this.whaleChallenge, this.ship);

    // wildlife reads the waters: gulls inshore, dolphins offshore, the
    // albatross in blue water, a fin in the warm shallows
    {
      const wll = worldToLatLon(this.ship.x, this.ship.z);
      this.wildlife.update(t, dt, this.ship.x, this.ship.z,
        this.shipGroup.position.y + 11, this.ship.speed, this.coastDist, Math.abs(wll.lat),
        this.ship.yaw, this.shipFrame.scale, this.merchants.wrecks(),
        false);
      // the inshore flock gathers as the land nears (flockGate is the
      // instrument; the layer is Moorstead's murmuration put to sea)
      this.flock.update(t, dt, this.ship.x, this.ship.z, flockGate(this.coastDist));
    }
    // the sea's post rides the waves (flotsamlayer.js) — and a crate within
    // a boathook's reach comes aboard by itself
    this.flotsam.update(t, this.flotsamList);
    for (const o of this.flotsamList) {
      if (o.kind !== 'crate') continue;
      if (Math.hypot(o.x - this.ship.x, o.z - this.ship.z) > HOOK_R) continue;
      this.flotsamTaken.add(o.id);
      this.flotsamList = this.flotsamList.filter((f) => f.id !== o.id);
      const v = crateValue(this.idh(o.id));
      this.gold += v;
      this.say(`A drifting crate hooked aboard — ${v} doubloons of sodden cargo`, 5);
      this.logEvent(`Boathooked a drifting crate — ${v} doubloons`);
      break;
    }

    const allContacts = this.contacts.concat(this.merchants.contacts())
      .concat(this.legendFx.contacts());

    // meeting another ship kills the fair current — you slow to hailing speed
    let contactDist = Infinity;
    for (const c of allContacts) {
      contactDist = Math.min(contactDist, Math.hypot(dxWrap(this.ship.x, c.x), c.z - this.ship.z));
    }
    // river-sailing is inshore sailing wherever the sea coast is: over land
    // the fair current dies and she moves at human scale.
    // A POD OF WHALES IS AN ENCOUNTER TOO (wildlifelayer whaleDist): the fair
    // current slackens for them exactly as it does for a sail, so you sail
    // AMONG them at human speed instead of flashing past a 19 m animal in
    // three seconds. They are not `contacts` — a whale is not a sail, so she
    // never sets shipSighted or wakes the lookout.
    const whaleDist = this.wildlife.whaleDist(this.ship.x, this.ship.z);
    let gait = encounterGait(gaitFactor(this.overLand ? 0 : this.coastDist),
      Math.min(effectiveEncounterDist(this.ship, allContacts, this.fac.hostileType, this.keepWay), whaleDist));
    // a cyclone's outer band is the fastest water afloat (storms.js): the
    // captain's gamble multiplies the current itself
    gait *= stormBandAt(this.ship.x, this.ship.z, skyT);
    const activeWatch = watchMultiplier(this.watchLevel, {
      course: this.course, crew: this.crew, gait, weatherState: this.weatherState,
      contactDist, kraken: !!this.kraken, aground: this.aground, overLand: this.overLand,
      inBattle: !!(this.adventure?.active && this.adventure?.battle),
    });
    if (this.watchLevel > 1 && activeWatch === 1 && contactDist < 900) this.watchLevel = 1;
    gait *= activeWatch;
    this.activeWatchScale = activeWatch;
    this.shipSighted = contactDist < ENCOUNTER_FAR;
    this.lastGait = gait; // the crew's brains tell the truth about the current

    // THE HELM WATCH (helmwatch.js): while a hand sails the set course, hail on a
    // contact (SOFT — she keeps sailing) and heave to for a hazard (HARD — she
    // hands you the ship). Only acts on a change, so it never spams.
    if (this.course && this.route && this.crew >= 1) {
      // Departure context clears offshore; every leg remains checked.
      if (this.courseFromPilotage && this.coastDist >= PILOT_R) this.courseFromPilotage = false;
      // look AHEAD for a storm so she rounds up before the eyewall, not deep in it
      const lookout = stormLookout(this.ship, this.route[Math.min(this.routeLeg, this.route.length - 1)]);
      const stormNear = Math.max(this.stormField ? this.stormField.danger : 0,
        stormFieldAt(lookout.x, lookout.z, skyT).danger);
      // The same whole-segment clearance applies from a harbour as offshore.
      // The pilot handles tight headings with sweeps before a bank is reached.
      let landAhead = false;
      if (this.mode !== 'helm') {
        const wp = this.route[Math.min(this.routeLeg, this.route.length - 1)];
        landAhead = !seaLeg(this.ship.x, this.ship.z, wp.x, wp.z,
          Math.max(0, Math.min(pilotClearance(this.spec), this.coastDist - 0.5)));
      }
      const hb = helmWatch({
        kraken: !!this.kraken,
        inTriangle: !!(this.zone && this.zone.legend.id === 'bermuda-triangle'),
        aground: this.aground,
        overLand: this.overLand,
        landAhead,
        coastDist: this.coastDist,
        // Validated sea routes may reach their harbour approach. Actual
        // blocked water and grounding remain hard hazards at every distance.
        nearPort: false,
        shoal: false,
        stormAhead: stormNear > 0.15,
        contactDist,
      });
      if (hb.mode !== this.handbackMode || hb.reason !== this.handbackReason) {
        this.handbackMode = hb.mode; this.handbackReason = hb.reason;
        if (hb.mode === 'hard') {
          this.say(`THE HELMSMAN HEAVES TO — ${hb.reason}. Take the helm (T).`, 8);
          this.logEvent(`The helmsman handed back the ship: ${hb.reason}`);
          this.course = null; this.route = null; this.maps.course = null; this.ship.trim = 0;
          this.helmStopped = true; this.autoSweeps = false;
          this.ship.speed = 0; this.ship.rudder = 0;
          this.passage = null; // a handed-back course makes no brag sheet
        } else if (hb.mode === 'soft') {
          this.say(hb.reason, 6);
        }
      }
    } else {
      this.handbackMode = null; this.handbackReason = '';
    }

    // ---- THE WATCH BILL (watchbill.js) ----
    // bells strike only while the helmsman sails open water — the passage
    // is the room, these are the furniture. The stern-chase roll (chase.js)
    // rides the same bell, ahead of the pleasanter business.
    if (this.passage && this.course && this.crew >= 1 && gait > 1.3) {
      this.passage.bellT += dt;
      if (this.passage.bellT >= BELL_S) {
        this.passage.bellT = 0;
        const P = this.passage;
        P.n++;
        if (!this.chaseId && hunterDue(P.seed, P.n, this.heat)) {
          this.liftHunter(P.seed + P.n);
        } else {
          const ev = bellEvent(P.seed, P.n, {
            night: !!this.lastNight,
            clear: this.weatherState === 'clear',
            storm: this.weatherState === 'storm',
            crew: this.crew,
          }, P.prev);
          if (ev) { P.prev = ev.kind; this.bellStrikes(ev.kind, P.seed * 100 + P.n); }
        }
      }
    }

    // ---- the passage layer breathes ----
    {
      // the chase runs its course: sunk, routed, or outsailed past sea-room
      if (this.chaseId) {
        const e = this.merchants.live.get(this.chaseId);
        if (!e || e.sinkT !== null || e.m.routed || e.m.looted) {
          this.chaseId = null;
          this.say('The chase is done — she troubles us no more', 6);
        } else if (Math.hypot(dxWrap(e.m.x, this.ship.x), e.m.z - this.ship.z) > CHASE_OVER_R) {
          this.chaseId = null;
          this.morale = moveMorale(this.morale, 0.04);
          this.say('The hunter falls hull-down astern — she gives it up. Cleanly sailed.', 8);
          this.logEvent('Outsailed a hunter on the open sea');
        }
      }
      // quiet water cools a name; the temper eases home (chase.js / yarns.js)
      this.heat = coolHeat(this.heat, dt / DAY_LENGTH);
      this.morale = driftMorale(this.morale, dt);
      // an ignored quarrel festers (yarns.js)
      if (this.dispute && t > this.dispute.until) {
        const f = festerDispute();
        this.morale = moveMorale(this.morale, f.dMorale);
        this.dispute = null;
        this.say(f.text, 6);
      }
      // the handlines (fishing.js): the bite comes on its own clock
      if (this.lines) {
        if (this.ship.speed > FISH_SPEED + 1) {
          this.lines = false; this.lineState = null;
          this.say('Way comes on her — the lines are hauled inboard', 4);
        } else if (this.lineState) {
          if (!this.lineState.bit && t >= this.lineState.biteAt) {
            this.lineState.bit = true;
            this.lineState.until = t + STRIKE_S;
            this.say('SOMETHING TAKES THE LINE — E — STRIKE!', STRIKE_S);
          } else if (this.lineState.bit && t > this.lineState.until) {
            this.fishSeed++;
            this.lineState = { biteAt: t + biteAfter(this.fishSeed), until: 0, bit: false };
            this.say('The line goes slack — the bait is gone. Rebaited.', 4);
          }
        }
      }
      // the gun drill runs its clock (gundrill.js)
      if (this.drillT > 0) {
        this.drillT -= dt;
        if (this.drillT <= 0) {
          this.gunnery = drillGain(this.gunnery);
          this.drillCool = t + DRILL_COOL;
          this.morale = moveMorale(this.morale, 0.01);
          this.say(`THE DRILL TELLS — reload down to ${this.reload().toFixed(0)}s `
            + `(gunnery ${Math.round((this.gunnery / GUNNERY_MAX) * 100)}%)`, 6);
          this.logEvent(`Drilled the gun crews — reload ${this.reload().toFixed(0)}s`);
        }
      }
      // the carpenter's rounds (carpenter.js): weather works the seams
      if (this.hullDef.below) {
        const heavy = this.wind.speed > 22 || (this.stormField && this.stormField.danger > 0);
        this.seamWear = accrueWear(this.seamWear, heavy, dt * rosterBonuses(this.crewTraits).wearMult);
        if (seamDue(this.seamWear, this.seamsOpen)) {
          this.seamWear = 0;
          this.seamsOpen++;
          this.say('A SEAM LETS GO below — the hold weeps. Find it at the frames and drive the oakum home (E)', 9);
          this.logEvent('The weather sprang a seam — the carpenter’s rounds are owed');
        }
        if (this.seamsOpen > 0) this.hull.hull = seamDecay(this.hull.hull, this.seamsOpen, dt);
      }
      // SHORTEN SAIL OR TEAR CANVAS (storms.js): pressing hard in a gale
      const risk = canvasRisk(this.wind.speed, this.ship.trim);
      if (risk > 0) {
        this.hull.rig = Math.max(0, this.hull.rig - risk * dt * this.storyMods.rigDamage);
        if (!this.reefWarned) {
          this.reefWarned = true;
          this.say('THE CANVAS IS TEARING — shorten sail! Ease the sheet (W) to half, or the gale takes the rig', 8);
          this.logEvent('Pressed her too hard in the gale — the canvas paying for it');
        }
      } else this.reefWarned = false;
      // the navigator's book (reckoning.js): heading and logged speed, only
      // while she's genuinely under way (the port panel furls her sails)
      if (this.reckoning && !this.anchorDown && !this.aground && !this.portui.open) {
        stepReckoning(this.reckoning, this.ship.yaw, dt, gait);
      }
    }

    // ---- the monsters wake (monsters.js) ----
    const zoneId = this.zone && this.zone.legend.id;
    if (zoneId === 'white-whale') gait = 1;
    if (zoneId !== this.krakenZone) { this.kraken = null; this.krakenDone = false; this.krakenZone = zoneId; }
    if (zoneId !== this.dragonZone) this.dragon = null;
    if (KRAKEN_ZONES.includes(zoneId) && !this.kraken && !this.krakenDone && !this.story.completed.includes(zoneId) && this.coastDist > 400) {
      this.kraken = newKraken();
      this.say('The sea begins to BOIL around the hull\u2026', 6);
    }
    if (this.kraken) {
      const ev = stepKraken(this.kraken, dt, this.crew, this.coastDist);
      if (ev.grabbed) {
        this.say(`${this.krakenZone === 'leviathan' ? 'LEVIATHAN' : 'THE KRAKEN'} — coils come over the rail! Crew take up axes — F fires into the arms — or run for SHALLOW WATER!`, 10);
        this.logEvent('The Kraken took hold of the ship in the Norwegian deeps');
      }
      if (ev.slain || (this.kraken.state === 'slain' && !this.krakenDone)) {
        this.gold += KRAKEN_LOOT;
        this.grantRelic('kraken-figurehead');
        this.storyRuntime.award({site: this.krakenZone, action: 'slain'});
        this.krakenDone = true;
        this.say(`${this.krakenZone === 'leviathan' ? 'LEVIATHAN' : 'THE KRAKEN'} IS SLAIN \u2014 the deeps give up ${KRAKEN_LOOT} doubloons of swallowed treasure!`, 9);
        this.logEvent(`Slew the Kraken \u2014 ${KRAKEN_LOOT} doubloons of swallowed treasure recovered`);
        this.persist();
      }
      if (ev.released) {
        this.krakenDone = true;
        this.say(this.coastDist < 600
          ? 'The arms slide off the hull \u2014 it cannot follow into the shallows. You LIVE.'
          : 'The Kraken tires and sinks away into the dark. You live \u2014 this time.', 8);
        this.logEvent('Escaped the Kraken\u2019s grip');
      }
      if (this.kraken.state === 'gripping') {
        gait = 1;
        this.hull.rig = Math.max(0, this.hull.rig - .012 * dt * this.storyMods.rigDamage);
      } // no current saves you
      else if (krakenOver(this.kraken)) this.kraken = null; // the fight is done
    }
    if (DRAGON_ZONES.includes(zoneId) && !this.dragon && !this.won.includes(zoneId)) {
      this.dragon = newDragon();
      this.dragonZone = zoneId; // which sky-boss this is (wales dragon / the Roc)
      this.say(zoneId === 'roc'
        ? 'A shadow the size of a MAINSAIL crosses the deck \u2014 THE ROC is over you! F when she stoops \u2014 and mind your rig!'
        : 'A shadow crosses the deck \u2014 Y DDRAIG GOCH circles above! She\u2019s only in gunshot when she STOOPS \u2014 F when she dives!', 9);
      this.logEvent(zoneId === 'roc'
        ? 'The Roc rose off Madagascar and circled the masthead'
        : 'A dragon rose from Snowdonia and circled the masthead');
    }
    if (this.dragon && !dragonGone(this.dragon)) {
      if (!DRAGON_ZONES.includes(zoneId)) {
        this.dragon = null; // she loses interest at her borders
      } else {
        const ev = stepDragon(this.dragon, dt);
        if (ev.rake) {
          this.hull.rig = Math.max(0, this.hull.rig - DRAGON_RAKE * this.storyMods.rigDamage); // claws take rig, not planks
          this.say(`Her claws RAKE the rig \u2014 sails in ribbons (${(this.hull.rig * 100).toFixed(0)}%)`, 5);
        }
      }
    }

    // your own prizes sail in your wake, sharing your current
    this.fleet.update(t, dt, this.ship.x, this.ship.z, this.ship.yaw,
      this.ship.speed * gait, this.wind.from, lanternsUp);

    // the rescue window: souls in the water within reach, way nearly off —
    // hauling swimmers out ranks above every other use of E (their clock runs)
    this.rescueReady = this.ship.speed < 2.5
      ? this.merchants.survivorsNear(this.ship.x, this.ship.z, RESCUE_R) : [];

    // boarding window: alongside a prize with speed matched — the boarding
    // law is your flag's (faction.js): the navy never plunders the trade
    const prize = this.merchants.nearestPrize(this.ship.x, this.ship.z,
      (type) => canBoardType(type, this.faction));
    const boardingHunter = this.merchants.nearestHostile(this.ship.x, this.ship.z, this.fac.hostileType);
    if (updateGrapples(this, dt, prize, boardingHunter, this.legendFx.dutchman, gait, (type) => canBoardType(type, this.faction))) return;

    // the capture window: a freshly stripped hull still alongside + spare hands
    this.captureable = false;
    this.prizeShorthanded = false; // hull alongside but not enough hands to man her
    if (this.lastPrizeId) {
      const pose = this.merchants.poseOf(this.lastPrizeId);
      if (!pose) {
        this.lastPrizeId = null; if (this.v2) this.v2.state.pendingPrize = null;
      } else {
        const d = Math.hypot(pose.x - this.ship.x, pose.z - this.ship.z);
        if (d > 60) { this.lastPrizeId = null; if (this.v2) this.v2.state.pendingPrize = null; } // you sailed off — the window closes
        else if (canTakePrize(this.crew, this.fleet.size())) this.captureable = true;
        else this.prizeShorthanded = this.fleet.size() < FLEET_MAX;
      }
    }

    // the dig: heave to on the X and the crew rows in to do the shovel work
    this.digReady = false;
    if (this.treasureMap) {
      const dd = digDist(this.ship.x, this.ship.z, this.treasureMap);
      this.digReady = dd < DIG_RADIUS && this.ship.speed < 1;
      if (this.digTimer > 0) {
        this.digTimer -= dt;
        if (this.digTimer <= 0) {
          const pay = chestRoll(this.treasureMap.seed);
          this.gold += pay;
          this.treasureMap = null;
          this.say(this.crew === 0
            ? `The spade strikes wood \u2014 a chest of ${pay} doubloons!`
            : `The crew strikes wood \u2014 a chest of ${pay} doubloons!`, 8);
          this.logEvent(`Dug at the X \u2014 a chest of ${pay} doubloons raised`);
          this.persist();
        }
      }
    }

    updateLegendActions(this, dt, zoneId, sol.nightness);

    const px = this.ship.x, pz = this.ship.z;
    // the port panel furls the sails (so she doesn't sail off mid-trade),
    // and so does riding to an anchor — the hands hand the canvas the
    // moment the cable takes her weight
    const furled = this.harbourPilot.active || this.portui.open || this.anchorDown || this.helmStopped || this.autoSweeps;

    // what the hull can actually DO this frame: battle damage caps her,
    // the Kraken's grip drags her, and over the trench the wind itself dies.
    // The black flag's individual edge rides here too (faction.js): a
    // lawless hull sails faster than her rated class.
    const relicPerk = relicBonuses(this.relics);
    let hullFactor = speedFactor(this.hull) * this.fac.speedMult * relicPerk.speedMult;
    // the jettison's bargain paid for a sprint: the lightened hull flies
    if (this.t < this.sprintUntil) hullFactor *= SPRINT_MULT;
    if (this.kraken) hullFactor *= krakenDrag(this.kraken);
    let windEff = this.wind;
    if (DEADAIR_ZONES.includes(zoneId)) {
      // the trench, the sirens' song, the umibōzu's dread — three waters,
      // one becalming: the sails hang dead toward the heart of the zone
      windEff = { from: this.wind.from, speed: this.wind.speed * deadAir(this.zone.dist, this.zone.r) };
    }
    this.v2.update(dt);
    const readiness = this.v2.cap;
    const specEff = { ...this.spec, turnRate: this.spec.turnRate * readiness.handlingFactor, accel: this.spec.accel * readiness.handlingFactor, maxSpeed: this.spec.maxSpeed * hullFactor * this.storyMods.speed * readiness.speedFactor };
    // the fair current sets her while she sails the open sea (currents.js) — not
    // while furled at anchor or in port, aground, or river-sailing inshore
    const setDrift = (furled || this.aground || this.overLand)
      ? { vx: 0, vz: 0 } : currentAt(this.ship.x, this.ship.z);
    if (zoneId === 'sirens') {
      const sp = sirenHelmPull(this.ship, zoneOf('sirens'), this.zone.r, this.helmLashed);
      if (!this.helmLashed && Math.abs(sp.rudderPull) > 0.01) {
        this.ship.rudder += (sp.rudderPull - this.ship.rudder) * Math.min(1, dt * 2.5);
      }
    }
    const umiEv = stepUmibozuNerve(this.umibozuState, dt, {
      inZone: zoneId === 'umibozu', rudder: this.ship.rudder, firedGun: this.gunFiredThisFrame, speed: this.ship.speed,
    });
    this.gunFiredThisFrame = false;
    if (umiEv.surge) {
      this.hull.rig = Math.max(0, this.hull.rig - 0.04 * dt);
      this.say('UMIBŌZU — panicking swells the black water! Steady the helm and hold your fire!', 5);
    } else if (umiEv.blessed) {
      this.hull.rig = Math.min(1, this.hull.rig + 0.3);
      this.morale = Math.min(1, (this.morale ?? 0.7) + 0.25);
      this.grantRelic('umibozu-charm');
      this.say('UMIBŌZU — the sea-monk sinks silently beneath glass water, sparing your steady crew.', 8);
    }
    stepShip(this.ship, windEff, dt, specEff, this.autoSweeps ? 1 : gait, furled,
      (this.oars || this.autoSweeps) && !this.anchorDown && !this.helmStopped
        ? oarSpeed(this.spec, readiness.crew.effectiveCrew) : 0, setDrift);
    // the world wraps east-west: fold the ship back over the seam so her lon
    // stays in range (geography periodic) and she can sail clean round the globe
    this.ship.x = wrapX(this.ship.x);

    // Opposed oar banks (or the longboat) turn a tight harbour corner
    // before pulling ahead. Canvas and current are already handed here.
    if (this.autoSweeps && this.autoPivot && this.mode !== 'helm') {
      this.ship.x = px; this.ship.z = pz; this.ship.speed = 0;
    }

    // riding to her anchor (anchor.js): the cable holds her over the
    // ground, snubs her way dead, and weathercocks the bow into the wind
    if (this.anchorDown || this.helmStopped) {
      this.ship.x = px; this.ship.z = pz;
      this.ship.speed = snubSpeed(this.ship.speed, dt);
      this.ship.yaw = swingToWind(this.ship.yaw, this.wind.from, dt);
    }

    // the whirl zones take the helm: rim slings, core swallows and shreds —
    // Corryvreckan, the original Maelstrom, Charybdis: one field, three seas
    if (WHIRL_ZONES.includes(zoneId)) {
      const wz = zoneOf(zoneId);
      const pull = whirlpoolPull(this.ship.x - wz.x, this.ship.z - wz.z, wz.r);
      this.ship.x += pull.ax * dt;
      this.ship.z += pull.az * dt;
      if (pull.core) {
        this.hull.rig = Math.max(0, this.hull.rig - WHIRL_RIG_RATE * dt * this.storyMods.rigDamage);
        if (!this.whirlWarned) {
          this.whirlWarned = true;
          this.say('THE CORE HAS HER \u2014 the rig is shredding! Sheet in and CLAW OUT!', 6);
          this.logEvent('Drawn into the Corryvreckan\u2019s core');
        }
      } else if (pull.rim && this.whirlWarned) this.whirlWarned = false;
    }

    // Shared full-hull terrain and harbour contact runs after every force below.
    const groundAt = (x, z) => { const g = worldToLatLon(x, z); return elevation(g.lat, g.lon); };

    this.terrain.update(this.ship.x, this.ship.z);
    advanceCommission(this.portVoyage, Math.hypot(dxWrap(this.ship.x, px), this.ship.z - pz),
      !this.anchorDown && !this.aground && !this.overLand && this.port?.dist > 1000);
    this.starterTools.step(dt, Math.hypot(dxWrap(this.ship.x, px), this.ship.z - pz));
    this.harbours.update(this.ship.x, this.ship.z);
    this.shoreDecor.update(this.ship.x, this.ship.z);
    this.shoreDecor.setWind(t, this.wind.from, this.wind.speed);
    this.refreshHands(); // the muster stands its stations (cheap when unchanged)
    this.refreshOarFx(); // sweeps ship and stow with the O key
    // A BREAKER UNDER HER (Phase C/D): the break field the ocean shader whitens
    // is the field that shoves her — waves.js breaking(), one function, both
    // consumers. Not while she is held: aground, on a river, or riding to her
    // anchor, the sea has no purchase to slew her with.
    let brkRoll = 0;
    if (!this.aground && !this.overLand && !this.anchorDown && !this.helmStopped) {
      const brk = breaking(this.ship.x, this.ship.z, t);
      const wd = waveBandDir(1);
      const ev = breakerEffect(this.ship, brk, wd[0], wd[1], this.spec, dt, gait);
      brkRoll = ev.roll * relicBonuses(this.relics).calmBreakerMult;
      this.ship.x = wrapX(this.ship.x);
      // the helm watch hails a bad one, sparingly — a breaker every few seconds
      // is weather, and weather does not need announcing
      if (brk > 0.62 && ev.beam > 0.7 && t > this.brkHail) {
        this.brkHail = t + 28;
        this.say('BREAKER ON THE BEAM — she broaches! Bring her head round to it!', 5);
      }
    }
    // The crew coordinator gates all displacement, including collisions with
    // traffic earlier in the frame, breakers, currents and harbour manoeuvres.
    this.harbourPilot.afterMotion(dt);
    // inshore the hull rides the sea floor where it shoals past the keel
    const att = shipAttitude(this.ship, t, this.spec,
      (this.coastDist < 400 || this.overLand) ? groundAt : null);
    const rel = wrapAngle(this.ship.yaw - this.wind.from);
    const power = furled ? 0 : sailPower(this.ship.yaw, this.wind.from, this.ship.trim);
    // wind heel: lean away from the wind in proportion to drive — visual only
    const heel = -tackSign(this.ship.yaw, this.wind.from) * power * 0.14;
    this.shipGroup.position.set(this.ship.x, att.y, this.ship.z);
    // the breaker's stagger rides beside the wind heel, for the reason
    // shipphysics.breakerEffect gives: shipAttitude's samples ARE the sea and
    // the motion gate measures them, so the dressing stays out of them
    this.shipGroup.rotation.set(att.pitch, this.ship.yaw, att.roll + heel + brkRoll);
    this.shipGroup.updateMatrixWorld(true);
    this.mooringLines.update(this);
    const trimEff = furled ? 1 : trimEfficiency(rel, this.ship.trim);
    this.setSail(this.ship.yaw, this.ship.trim, this.wind.from, power, furled, trimEff, t);
    this.setHelm(this.ship.rudder); // the wheel spins / the tiller sweeps

    // the sweeps pull: stroke the banks while she rows, rest them at the
    // catch when she is held (anchored, or hard aground)
    if (this.oarFx) {
      const rowing = (this.oars || this.autoSweeps || this.harbourPilot.working)
        && !this.anchorDown && this.ship.speed > 0.05;
      for (const p of this.oarFx.pivots) {
        const a = oarStroke(rowing ? t : 0, p.k);
        p.g.rotation.y = a.sweep * p.side;
        p.g.rotation.z = -p.side * (0.3 + a.dip);
      }
      // the longboat floats on HER OWN water: world position ahead of the
      // stem, height and trim sampled from the live wave field each frame
      if (this.towBoat) {
        const sy = Math.sin(this.ship.yaw), cy = Math.cos(this.ship.yaw);
        const bx = this.ship.x + sy * towOffset(this.spec);
        const bz = this.ship.z + cy * towOffset(this.spec);
        const hBow = waveHeight(bx + sy * 2.0, bz + cy * 2.0, t);
        const hStern = waveHeight(bx - sy * 2.0, bz - cy * 2.0, t);
        const hPort = waveHeight(bx - cy * 0.7, bz + sy * 0.7, t);
        const hStar = waveHeight(bx + cy * 0.7, bz - sy * 0.7, t);
        this.towBoat.position.set(bx, (hBow + hStern) / 2 - 0.08, bz);
        this.towBoat.rotation.set(
          Math.atan2(hStern - hBow, 4.0), this.ship.yaw,
          Math.atan2(hPort - hStar, 1.4), 'YXZ');
        // the tow line follows both ends
        const bowW = localToWorld(this.ship, 0, 0, this.shipFrame.deck.maxZ + 0.3);
        const rp = this.towRope.geometry.attributes.position;
        rp.setXYZ(0, bowW.x, this.shipGroup.position.y + this.shipFrame.deck.y * 0.75, bowW.z);
        rp.setXYZ(1, bx - sy * 2.1, this.towBoat.position.y + 0.45, bz - cy * 2.1);
        rp.needsUpdate = true;
      }
    }

    // wake astern + bow foam + the Kelvin arms, world-anchored so the ship
    // leaves them behind. Everything scales with SPEED: a drifting hull
    // barely stirs the water, a hull at full press drags a broad churned
    // road. The two shoulder emitters lay angled feather-streaks that read
    // as the V-wave the bow really throws.
    const sp = this.ship.speed;
    const stern = localToWorld(this.ship, 0, 0, this.shipFrame.deck.minZ - 0.5);
    const bow = localToWorld(this.ship, 0, 0, this.shipFrame.deck.maxZ + 0.9);
    const shoulderL = localToWorld(this.ship, -this.spec.beam * 0.45, 0, this.shipFrame.deck.maxZ * 0.7);
    const shoulderR = localToWorld(this.ship, this.spec.beam * 0.45, 0, this.shipFrame.deck.maxZ * 0.7);
    // the wakes the WATER draws (ocean.js: Kelvin displacement + churn road,
    // wake.js maths): the player's hull fills the first shader slot, the
    // nearest under-way merchants take the rest. The source sits at the BOW —
    // the Kelvin V opens where the stem first parts the water, so the arms
    // bracket the hull instead of sprouting amidships
    this.wakeSources = [
      { x: bow.x, z: bow.z,
        fx: Math.sin(this.ship.yaw), fz: Math.cos(this.ship.yaw), speed: sp },
      ...this.merchants.wakeSources(this.ship.x, this.ship.z, WAKE_MAX - 1),
    ];
    // render the wake field into its map (wakemaplayer.js) for this frame
    this.wakeC = this.wakemap.update(this.ship.x, this.ship.z, this.wakeSources);
    this.foam.update(t, dt, this.ship.x, this.ship.z,
      sp * Math.min(this.lastGait || 1, 3), // gait tightens the drop cadence
      // sprites are TEXTURE now, not structure — the shader's churn road and
      // arm-crest foam (wake.js) carry the shape, so the blobs shrink
      [{ x: stern.x, z: stern.z, size: 0.7 + 0.15 * sp, yaw: this.ship.yaw, stretch: 2.0 + 0.14 * sp },
        { x: bow.x, z: bow.z, size: 0.35 + 0.08 * sp, yaw: this.ship.yaw, stretch: 1.2 },
        { x: shoulderL.x, z: shoulderL.z, size: 0.3 + 0.07 * sp, yaw: this.ship.yaw - 1.15, stretch: 3.2 },
        { x: shoulderR.x, z: shoulderR.z, size: 0.3 + 0.07 * sp, yaw: this.ship.yaw + 1.15, stretch: 3.2 }],
      this.wakeSources);

    // the fighting layers breathe
    this.gunCool = Math.max(0, this.gunCool - dt);
    this.combatFx.update(t, dt);
    this.storyRuntime.tick(dt);
    this.monsterFx.updateKraken(this.kraken, t, this.ship.x, this.ship.z, this.spec.length, this.krakenZone);
    this.monsterFx.updateDragon(this.dragon, t, dt, this.ship.x, this.ship.z, this.dragonZone);

    // speed widens the lens a touch — subliminal but it sells the pace
    // Single unified FOV controller runs below alongside Spyglass & Voyage Pace.
    const fovTarget = this.camera.fov;
    if (Math.abs(this.camera.fov - fovTarget) > 0.05) {
      this.camera.fov += (fovTarget - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    }

    // captain: walk the deck (ship-local)
    this.cap.moving = false;
    const ix = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const iz = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    if ((this.mode === 'walk' || this.mode === 'below') && (ix || iz)) {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      const dir = new THREE.Vector3().addScaledVector(fwd, iz).addScaledVector(right, ix).normalize();
      // world direction -> ship-local (yaw only)
      const s = Math.sin(this.ship.yaw), c = Math.cos(this.ship.yaw);
      const lx = dir.x * c - dir.z * s, lz = dir.x * s + dir.z * c;
      // below, the walls of the HOLD are the walls of the world
      const bounds = this.mode === 'below' ? this.holdFrame : this.shipFrame.deck;
      const p = this.mode === 'below' ? walkInterior(this.v2.layout,this.cap,{x:this.cap.x+lx*2.6*dt,z:this.cap.z+lz*2.6*dt}) : clampToDeck(this.cap.x + lx * 2.6 * dt, this.cap.z + lz * 2.6 * dt,
        this.mode === 'below' ? 0.35 : 0.2, bounds);
      this.cap.x = p.x; this.cap.z = p.z;
      this.cap.facing = Math.atan2(lx, lz);
      this.cap.moving = true;
    }
    {
      const floorY = this.mode === 'below' ? this.holdFrame.y : this.shipFrame.deck.y;
      this.captain.group.position.set(this.cap.x, floorY, this.cap.z);
      this.captain.group.rotation.y = this.cap.facing;
    }
    this.captain.animate(dt, this.cap.moving);

    // third-person orbit camera, on-foot close / captain's view at the helm —
    // or, on Z, THE CAPTAIN'S EYE (first person). The captain's body shows
    // only in third person: in first person YOU are the captain.
    this.captain.group.visible = !(this.fpv && this.mode !== 'below');
    this.cam.dist += (this.cam.targetDist - this.cam.dist) * Math.min(1, dt * 4);
    const target = new THREE.Vector3();
    if (this.mode === 'helm') {
      target.set(this.ship.x, att.y + this.shipFrame.deck.y + 1.35, this.ship.z);
    } else {
      this.captain.group.getWorldPosition(target); target.y += 1.0;
    }
    const cp = this.cam.pitch, cd = this.cam.dist;
    if (this.fpv && this.mode !== 'below') {
      // rigid to the deck — no lerp, no swell clamp: the horizon moves
      // because the SHIP moves (the Marsstead rover law: a laggy first-
      // person camera is a seasick one). The eye rides the captain's head
      // through the hull's live pitch and roll; drag still looks around.
      this.shipGroup.updateMatrixWorld();
      const eye = this.captain.group.localToWorld(new THREE.Vector3(0, 1.52, 0));
      this.camera.position.copy(eye);
      this.camera.lookAt(
        eye.x - Math.sin(this.cam.yaw) * Math.cos(cp),
        eye.y - Math.sin(cp),
        eye.z - Math.cos(this.cam.yaw) * Math.cos(cp));
      this.camera.up.set(0, 1, 0);
    } else {
    this.camera.position.set(
      target.x + Math.sin(this.cam.yaw) * Math.cos(cp) * cd,
      target.y + Math.sin(cp) * cd,
      target.z + Math.cos(this.cam.yaw) * Math.cos(cp) * cd);
    }
    // never let the lens dip under the swell — unless we're BELOW DECKS,
    // where the lens instead stays inside the hold's walls (ship-local
    // clamp through the live hull transform, so pitch and roll carry it)
    const wy = waveHeight(this.camera.position.x, this.camera.position.z, t);
    if (this.mode === 'below' && this.holdFrame) {
      const H = this.holdFrame;
      this.shipGroup.updateMatrixWorld();
      const lp = this.shipGroup.worldToLocal(this.camera.position.clone());
      lp.x = Math.max(H.minX + 0.3, Math.min(H.maxX - 0.3, lp.x));
      lp.z = Math.max(H.minZ + 0.3, Math.min(H.maxZ - 0.3, lp.z));
      lp.y = Math.max(H.y + 0.5, Math.min(this.shipFrame.deck.y - 0.35, lp.y));
      this.camera.position.copy(this.shipGroup.localToWorld(lp));
    } else if (!(this.fpv && this.mode !== 'below') && this.camera.position.y < wy + 0.6) {
      this.camera.position.y = wy + 0.6;
    }
    if (!(this.fpv && this.mode !== 'below')) this.camera.lookAt(target);

    this.v2.belowCamera();

    // the meeting lens (cinecam.js): when another sail closes on open water
    // the camera steps back for the wide establishing shot — both hulls,
    // both wakes, the weather over them. Any key hands the frame straight
    // back; combat and below-decks never trigger it.
    if (!this.cine && !this.photoCam && this.mode !== 'below'
      && this.gunCool <= 0 && !this.aground) {
      const near = this.merchants.wakeSources(this.ship.x, this.ship.z, 1, CINE_RANGE)[0];
      if (near && cineEligible(this.cineEnd ?? -1e9, t, near.d, sp, near.speed)) {
        this.cine = { shot: cineShot(this.ship.x, this.ship.z, near.x, near.z, Math.floor(t)), t0: t };
      }
    }
    if (this.cine) {
      const u = t - this.cine.t0;
      if (u > this.cine.shot.dur || this.keys.size > 0 || this.mode === 'below') {
        this.cine = null;
        this.cineEnd = t;
        this.photoCam = null;
      } else {
        this.photoCam = cinePose(this.cine.shot, u);
      }
    }

    // the showreel's pinned lens (showreel.js): while a reel runs, the photo
    // camera owns the frame — orbit maths and drag input both yield
    if (this.photoCam) {
      const pc = this.photoCam;
      this.camera.position.set(pc.x, Math.max(pc.y, wy + 0.6), pc.z);
      this.camera.lookAt(pc.lookAt.x, pc.lookAt.y, pc.lookAt.z);
    }

    // light dynamics: sun/moon glitter corridor, adaptive exposure, lit foam
    const lun = lunarState(skyT);
    const glit = glitterSource(sol, lun, moonBrightness(moonPhase(skyT)));
    const skyLL = worldToLatLon(this.ship.x, this.ship.z);
    this.lastNightness = sol.nightness;
    if (this.launchShowcase) {
      const elapsed = t - this.launchShowcase.t0;
      if (elapsed > this.launchShowcase.dur || this.keys.size > 0 || this.dragging) this.launchShowcase = null;
      else this.cam.yaw += dt * 0.85;
    }
    this.lastRegion = regionAt(skyLL.lat, skyLL.lon);
    this.ocean.setRegion(this.lastRegion);
    this.seaSigns.update(t, this.ship.x, this.ship.z, this.wind.from, this.wind.speed, this.coastDist, this.gloom, sol.nightness);
    // in the Triangle the fog closes in whatever the forecast says
    const gloomBase = zoneId === 'bermuda-triangle'
      ? Math.max(this.gloom, TRIANGLE_GLOOM)
      : STORM_ZONES.includes(zoneId)
        ? Math.max(this.gloom, STORM_GLOOM) // the Horn is never kind
        : this.gloom;
    const omen = omenAt(skyLL.lat, skyLL.lon);
    if (omen && omen.intensity > 0.22 && omen.legendId !== this.lastOmenId) {
      this.lastOmenId = omen.legendId;
      this.say(omen.whisper, 7);
    } else if (!omen) this.lastOmenId = null;
    const gloomEff = Math.max(gloomBase, omen ? omen.fogPull * omen.intensity : 0) * relicBonuses(this.relics).gloomMult;
    this.sky.update(skyT, skyLL.lat, this.camera.position, gloomEff,
      skyDressing(this.weatherState).cloud, this.wind.from, t);
    // the weather made visible: cumulus drifting downwind, rain on the lens
    this.skyfx.update(t, dt, this.ship.x, this.ship.z, this.camera.position,
      this.wind.from, this.weatherState, gloomEff, sol.dayness);
    this.coastMap.update(this.ship.x, this.ship.z); // amortized shore-field bake
    this.ocean.update(t, this.ship.x, this.ship.z, this.camera.position, glit,
      this.sky.domeUniforms.uHor.value, this.seaBands,
      this.sky.domeUniforms.uZen.value, this.wakeC);
    // bioluminescence: on a dark warm-water night the wake burns green
    this.foam.setGlow(bioGlow(sol.nightness, Math.abs(skyLL.lat),
      moonBrightness(moonPhase(skyT)), lun.alt, gloomEff) + (omen ? omen.bioBoost * omen.intensity * 0.7 : 0));
    this.foam.setLight(Math.min(1, sol.dayness
      + 0.5 * sol.nightness * moonBrightness(moonPhase(skyT)) * Math.max(0, lun.alt)));
    if (this.gfxQuality === 'fine') {
      this.renderer.toneMappingExposure +=
        (exposureTarget(sol.dayness) - this.renderer.toneMappingExposure) * Math.min(1, dt * 0.4);
    }

    // the ship's band: shanties.js reads the deck's state and sets the mood
    // (stood down for guns, gales and groundings); the box plays the day's
    // rotation for the flag — fo'c's'le fiddle for the black, fife and drum
    // for the King. skyT/DAY_LENGTH is the shared day-seed, carols.js law.
    this.music.update(dt, moodFor({
      hostileDist: this.hostileDist,
      storm: this.weatherState === 'storm',
      swell: this.swell,
      portDist: this.port ? this.port.dist : Infinity,
      anchored: !!this.anchorDown,
      nightness: sol.nightness,
      aground: !!this.aground,
    }), this.faction, Math.floor(skyT / DAY_LENGTH));

    // the planisphere tracks the live sky while it's open
    if (this.starchart.open) {
      this.starchart.update(skyT, skyLL.lat,
        Math.max(0, sol.nightness - 0.25) * 1.33 * (1 - gloomEff));
    }

    // the log writes itself: weather turns, landfall/open sea, groundings
    if (this.weatherState !== this.loggedWeather) {
      this.loggedWeather = this.weatherState;
      const phrase = {
        clear: 'The sky clears', overcast: 'The sky greys over',
        rain: 'Rain sets in', fog: 'Fog closes in', storm: 'A storm is upon us',
      }[this.weatherState];
      if (phrase) this.logEvent(phrase);
    }
    {
      // hysteresis so a ragged coastline doesn't fill the book
      let sea = this.atSea;
      if (sea === null) sea = this.coastDist > 3000;
      else if (sea && this.coastDist < 2000) sea = false;
      else if (!sea && this.coastDist > 5000) sea = true;
      if (this.atSea !== null && sea !== this.atSea) {
        this.logEvent(sea
          ? 'The land drops astern \u2014 open sea'
          : 'Land ho \u2014 the coast rises on the horizon');
        if (!sea) this.fixTheBook('The landfall'); // a sighted coast is a fix
      }
      this.atSea = sea;
    }
    if (this.aground !== this.wasAground) {
      this.wasAground = this.aground;
      if (this.aground) {
        this.logEvent(beaches(this.spec)
          ? 'Beached her \u2014 the bow takes the sand'
          : 'Brought up on the shoal \u2014 anchored off the shore');
      }
    }

    // HUD
    this.hud.speed.textContent = (this.ship.speed * 1.944).toFixed(1) + ' kn';
    this.hud.pos.textContent = this.harbourPilot.moored ? 'Made fast'
      : this.harbourPilot.working ? (beaches(this.spec) ? 'Crew under sweeps' : 'Crew warping the ship')
      : (this.oars && !this.anchorDown)
      ? 'Under sweeps' : POS_NAMES.find(([a]) => Math.abs(rel) <= a)[1];
    this.hud.trim.style.width = (this.ship.trim * 100).toFixed(0) + '%';
    if (this.hud.trimOpt) {
      const showOpt = !furled && Math.abs(rel) > IRONS;
      this.hud.trimOpt.style.display = showOpt ? 'block' : 'none';
      if (showOpt) this.hud.trimOpt.style.left = `${(optimalTrim(rel) * 100).toFixed(0)}%`;
      this.hud.trim.style.background = furled ? '#8ea0ab' : trimEff >= 0.88 ? '#8fd6a0' : trimEff >= 0.65 ? '#e8c46a' : '#e07a5f';
    }
    // in first person the camera IS the target — the compass reads the
    // orbit yaw directly (same value the orbit derives geometrically)
    const camYaw = this.fpv && this.mode !== 'below' ? this.cam.yaw
      : Math.atan2(
        this.camera.position.x - target.x, this.camera.position.z - target.z);
    const windTo = this.wind.from + Math.PI;
    this.hud.windArrow.style.transform =
      `rotate(${(-(windTo - camYaw) * 180 / Math.PI).toFixed(1)}deg)`;
    this.hud.windSpeed.textContent = this.wind.speed.toFixed(0);
    if (this.hud.courseTick) {
      if (this.course) {
        const cBear = Math.atan2(dxWrap(this.ship.x, this.course.x), this.course.z - this.ship.z);
        this.hud.courseTick.style.display = 'block';
        this.hud.courseTick.style.transform = `rotate(${(-(cBear - camYaw) * 180 / Math.PI).toFixed(1)}deg)`;
      } else this.hud.courseTick.style.display = 'none';
    }
    if (this.hud.tackTick) {
      if (this.lastHelmOrder?.tacking && Number.isFinite(this.lastHelmOrder.heading)) {
        this.hud.tackTick.style.display = 'block';
        this.hud.tackTick.style.transform = `rotate(${(-(this.lastHelmOrder.heading - camYaw) * 180 / Math.PI).toFixed(1)}deg)`;
      } else this.hud.tackTick.style.display = 'none';
    }
    const ll = worldToLatLon(this.ship.x, this.ship.z);
    // in the Bermuda Triangle the INSTRUMENTS lie: the numbers drift, the
    // charts put the ship where she is not, the heading arrow swims
    let showLat = ll.lat, showLon = ll.lon, showYaw = this.ship.yaw;
    if (zoneId === 'bermuda-triangle') {
      const j = compassJitter(t, triangleDepth(this.zone.dist, this.zone.r));
      const jm = relicBonuses(this.relics).triangleJitterMult;
      showLat += j.dLat * jm; showLon += j.dLon * jm; showYaw += j.dYaw * jm;
    }
    this.hud.latlon.textContent =
      `${Math.abs(showLat).toFixed(2)}\u00b0${showLat >= 0 ? 'N' : 'S'} `
      + `${Math.abs(showLon).toFixed(2)}\u00b0${showLon >= 0 ? 'E' : 'W'}`;

    const eta = routeEtaSeconds(this.ship, this.route, this.routeLeg, this.ship.speed, gait);
    const pace = paceReadout({
      gait, watchScale: this.activeWatchScale || 1, shipSighted: this.shipSighted,
      keepWay: this.keepWay, etaSeconds: eta?.seconds ?? null, regionName: this.lastRegion?.name || '',
    });
    this.hud.gait.style.display = pace.visible ? 'block' : 'none';
    if (pace.visible) this.hud.gait.textContent = pace.label;
    if (this.hud.paceControls) {
      this.hud.paceControls.style.display = pace.visible ? 'flex' : 'none';
      if (this.hud.watchBtn) {
        this.hud.watchBtn.textContent = `Watch ×${this.activeWatchScale || 1}`;
        this.hud.watchBtn.classList.toggle('active', (this.activeWatchScale || 1) > 1);
      }
      if (this.hud.keepWayBtn) this.hud.keepWayBtn.classList.toggle('active', this.keepWay);
    }
    this.maps.routeEtaText = eta ? formatEta(eta.seconds) : '';
    this.maps.regionName = this.lastRegion?.name || '';
    if (this.spyglass?.active && (this.maps?.worldOpen || this.logui?.open || this.starchart?.open || this.portui?.open || this.adventure?.active)) this.spyglass.toggle(false);
    const speedFov = 7 * Math.min(1, this.ship.speed / this.spec.maxSpeed);
    const wantFov = this.spyglass?.active ? this.spyglass.fov : 62 + speedFov + pace.fovBoost;
    if (Math.abs(this.camera.fov - wantFov) > 0.05) {
      this.camera.fov += (wantFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      this.ocean.setLens(this.camera.fov, this.renderer.domElement.height);
    }
    if (false) { // retired inline gait block
      this.hud.gait.textContent = gait > 1.3
        ? `SAIL HO \u2014 current slackens \u00d7${gait.toFixed(1)}`
        : 'SAIL HO \u2014 hailing speed';
    } else if (false) {
      this.hud.gait.textContent = `OPEN SEA \u2014 fair current \u00d7${gait.toFixed(1)}`;
    }
    this.hud.legend.style.display = this.zone ? 'block' : 'none';
    if (this.zone) this.hud.legend.textContent = this.zone.legend.name.toUpperCase();
    // other sails ink onto the charts, so the lookout's hail can be FOLLOWED
    const sailMarks = this.merchants.sails().map((s) => {
      const ll = worldToLatLon(s.x, s.z);
      return { lat: ll.lat, lon: ll.lon, yaw: s.yaw, type: s.type };
    });
    this.maps.rumourMarks = chartRumourMarks(this.mythRumours);
    this.maps.update(showLat, showLon, showYaw, this.treasureMap, sailMarks);
    this.spyglass?.update(t, this.camera, this.ship, this.merchants.live, this.legendFx?.dutchman || null);
    this.parley?.update();
    this.hud.gold.textContent = this.banked > 0
      ? `${this.gold} \u00b7 vault ${this.banked}` : this.gold;
    this.hud.weather.textContent = this.weatherState;
    this.hud.crew.textContent = `${this.crew} ${this.crew === 1 ? 'hand' : 'hands'}`;
    this.combatPrompt.root.hidden = this.mode === 'below' || this.portui.open || this.maps.worldOpen
      || this.logui.open || document.getElementById('briefing').style.display !== 'none';
    this.combatPrompt.update(cannonPrompt(this.gunCool, matchMedia('(pointer:coarse)').matches));
    // the guns and the ship's hurts
    this.hud.guns.textContent = this.gunCool > 0
      ? `reloading\u2026 ${this.gunCool.toFixed(0)}s`
      : `READY \u2014 ${this.shotKind} shot`;
    const hurt = this.hull.rig < 0.999 || this.hull.hull < 0.999 || this.crippled;
    this.hud.damage.style.display = hurt ? 'block' : 'none';
    if (hurt) {
      this.hud.damage.textContent =
        `RIG ${(this.hull.rig * 100).toFixed(0)}% \u00b7 HULL ${(this.hull.hull * 100).toFixed(0)}%`
        + (this.crippled ? ' \u00b7 CRIPPLED \u2014 one more holing sinks her' : '');
    }
    this.hud.fleet.textContent = this.fleet.size()
      ? ` \u00b7 ${this.fleet.size()} prize${this.fleet.size() > 1 ? 's' : ''} astern` : '';
    const anchored = this.port && inAnchorage(this.port.dist, this.ship.speed);
    const boardHint = () => {
      if (!this.boardable) return null;
      const bt = TYPES[this.boardable.m.type] || TYPES.trader;
      if (bt.armed && !this.boardable.m.routed) {
        return `E — throw grapples (5 seconds alongside) — deck combat (${this.crew} hands supporting)`;
      }
      if (this.boardable.m.type === 'derelict') return 'E — grapple the derelict · hold alongside 5 seconds';
      return 'E — throw grapples · hold alongside 5 seconds';
    };
    // the hint speaks the hull's own helm: 'tiller' below the brig, 'wheel'
    // from the brig up \u2014 one substitution beats threading it through thirty
    // string literals
    // the carpenter's steer: where the weeping seam sits, relative to the boots
    const seamHint = () => {
      const spots = seamSpots(this.spec, 7, this.seamsOpen);
      let best = null, bd = Infinity;
      for (const s of spots) {
        const d = Math.hypot(this.cap.x - s.x, this.cap.z - s.z);
        if (d < bd) { bd = d; best = s; }
      }
      if (bd <= FIX_REACH * this.shipFrame.scale) return 'THE SEAM WEEPS AT YOUR FEET \u2014 E drives the oakum home';
      return `THE HOLD \u2014 a seam weeps ${best.x < 0 ? 'to port' : 'to starboard'}, `
        + `${best.z > this.cap.z ? 'forward' : 'aft'} \u00b7 E at the frame mends it`;
    };
    const hintText = this.mode === 'below'
      ? (this.seamsOpen > 0 ? seamHint()
        : this.v2.station ? `${this.v2.station.title.toUpperCase()} · E to work · H captain’s papers` : 'BELOW DECKS · WASD walk · E at a station or companionway · H papers')
      : this.grappleHint ? this.grappleHint
      : this.kraken && this.kraken.state === 'gripping'
        ? `THE KRAKEN \u2014 F blast an arm (${this.kraken.arms} grip her) \u00b7 the crew hacks \u00b7 or run for SHALLOWS`
      : this.dragon && !dragonGone(this.dragon)
        ? (dragonVulnerable(this.dragon)
          ? 'SHE STOOPS \u2014 F \u2014 FIRE!'
          : `Y DDRAIG GOCH circles above \u2014 F only tells when she STOOPS (${this.dragon.hp} wounds will do it)`)
      : this.dutchmanBoardable
        ? 'E — grapple the FLYING DUTCHMAN · hold alongside 5 seconds'
      : this.rescueReady && this.rescueReady.length
        ? `E \u2014 HAUL ${this.rescueReady.length > 1 ? 'THE SURVIVORS' : 'THE SURVIVOR'} FROM THE WATER`
      : this.lines && this.lineState?.bit
        ? 'E \u2014 STRIKE \u2014 SOMETHING TAKES THE LINE!'
      : this.nearFlotsam('raft', RAFT_R)
        ? 'E \u2014 lay alongside slow and take them off the raft'
      : this.nearFlotsam('bottle', BOTTLE_R)
        ? 'E \u2014 fish the BOTTLE out of the water'
      : boardHint()
        ? boardHint()
        : this.captureable
          ? `E \u2014 put a prize crew aboard (${PRIZE_CREW} hands) \u00b7 she joins your fleet`
          : this.prizeShorthanded
          ? `Her hull is yours for the taking \u2014 but a prize crew is ${PRIZE_CREW} hands `
            + `(${this.crew} aboard). Sign hands on at a haven.`
          : this.hoardReady
          ? 'E \u2014 send the longboat up to THE DRAGON\u2019S HOARD'
          : this.digTimer > 0
          ? (this.crew > 0 ? 'The crew is digging\u2026' : 'Digging\u2026')
          : this.digReady
            ? (this.crew > 0 ? 'E \u2014 send the longboat to dig' : 'E \u2014 row in and dig')
          : this.diveTimer > 0
          ? 'The divers are down\u2026'
          : this.diveReady
            ? `E — send divers down to ${this.zone?.legend.name}`
          : this.expTimer > 0
          ? 'The expedition is upriver\u2026'
          : this.expReady
            ? 'E \u2014 mount the expedition to El Dorado'
          : this.fountainReady
            ? 'E \u2014 haul casks of the SWEET WATER: the fountain mends hull and rig'
          : this.bankReady
            ? `E \u2014 consign ${this.gold} doubloons to the Locker (banked FOREVER)`
            : this.mode === 'helm'
              ? (this.anchorDown
                ? 'RIDING TO HER ANCHOR \u2014 Q \u2014 weigh anchor \u00b7 she won\u2019t answer the helm till it\u2019s up'
                : anchored
                ? `ANCHORAGE \u2014 T to leave the tiller, E to put in at ${this.port.haven.name}`
                : this.aground
                ? (beaches(this.spec)
                  ? 'BEACHED \u2014 crew pushing her clear automatically'
                  : 'HARD AGROUND \u2014 crew kedging her clear automatically')
                : 'A/D — steer · W/S — sheet · F — fire · R — shot · Q — anchor · T — leave the tiller · M — chart · U — the log')
              : anchored
                ? `E \u2014 put in at ${this.port.haven.name} \u00b7 T \u2014 take the tiller`
                : this.aground
                    ? (beaches(this.spec)
                      ? 'BEACHED \u2014 crew pushing her clear automatically'
                      : 'HARD AGROUND \u2014 crew kedging her clear automatically')
                    : this.canGoBelow()
                      ? 'E \u2014 go below \u00b7 T \u2014 take the tiller \u00b7 WASD \u2014 walk the deck'
                    : this.anchorDown
                      ? 'AT ANCHOR \u2014 Q \u2014 weigh anchor \u00b7 T \u2014 the tiller \u00b7 WASD \u2014 walk the deck'
                    : 'T — take the tiller · WASD — walk the deck · F — fire · Q — anchor · M — chart · B — the crew · N — stars · L — log · P — fish · K — drill';
    const sailingHint = this.harbourPilot.hint || hintText;
    this.hud.hint.textContent = this.hullDef.wheel
      ? sailingHint.replace(/tiller/g, 'wheel') : sailingHint;
    // below decks the hold is windowless: the sea and its foam would only
    // ever render as leaks through the planking seams — douse them outright
    // (self-healing every frame, so any path out of 'below' restores them)
    const topside = this.mode !== 'below';
    this.ocean.mesh.visible = topside;
    this.foam.wakeMesh.visible = topside;
    this.foam.fleckMesh.visible = topside;
    if (!topside) this.skyfx.rain.visible = false; // rain wraps the lens — not in here
    if (!topside) this.flock.points.visible = false; // no gulls in the hold

    this.hud.toast.style.display = t < this.toast.until ? 'block' : 'none';
    if (t < this.toast.until) this.hud.toast.textContent = this.toast.text;
    // a nudge toward good trim, teaching by whisper not tutorial
    const err = Math.abs(this.ship.trim - optimalTrim(rel));
    this.hud.trim.style.background = furled ? '#8ea0ab' : err < 0.12 ? '#7fd48a' : err < 0.3 ? '#e8c46a' : '#d47a6a';

    this.renderer.render(this.scene, this.camera);
  }
}

// typing in a form field (invite code, feedback box) must never sail the ship
const typingInField = () =>
  /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');

// the how-to book — reachable from the title screen and the deck alike
const helpWrap = document.getElementById('help');
const helpOpen = () => helpWrap.style.display === 'flex';
const showHelp = (v) => { helpWrap.style.display = v ? 'flex' : 'none'; };
document.getElementById('btnhow').addEventListener('click', () => showHelp(true));
document.getElementById('helpbtn').addEventListener('click', () => showHelp(true));
document.getElementById('helpclose').addEventListener('click', () => showHelp(false));

// the captain's briefing — the survival doctrine for the hull you sail
// (shipyard.js copy). Pops on a fresh voyage and on every new hull; the help
// book carries a button to read it again.
const briefWrap = document.getElementById('briefing');
const briefOpen = () => briefWrap.style.display === 'flex';
function showBriefingFor(def) {
  document.getElementById('briefingsub').textContent =
    `${def.name.toUpperCase()} \u2014 ${def.pitch}`;
  const list = document.getElementById('briefingpoints');
  list.innerHTML = '';
  for (const p of def.briefing) {
    const li = document.createElement('li');
    li.textContent = p;
    list.appendChild(li);
  }
  briefWrap.style.display = 'flex';
}
document.getElementById('briefingclose').addEventListener('click', () => {
  briefWrap.style.display = 'none';
});
document.getElementById('helpbriefing').addEventListener('click', () => {
  showHelp(false);
  const g = window.saltstead;
  showBriefingFor(g ? g.hullDef : hullById('sloop'));
});

// Install before the title can boot Game and register capture listeners.
setupFeedback({ closeHelp: () => showHelp(false) });

addEventListener('keydown', (e) => {
  if (e.repeat || typingInField()) return;
  if (e.code === 'KeyH' && !feedbackOpen() && !briefOpen()) showHelp(!helpOpen());
  if (e.code === 'Escape') {
    if (briefOpen()) briefWrap.style.display = 'none';
    else if (helpOpen()) showHelp(false);
  }
});

// title first, Moorstead-style: the game only boots when the title hands off.
// Behind the login box a live diorama sails (titlescene.js); if WebGL won't
// start, the vignette goes solid and the title carries on flat.
let titleScene = null;
document.body.classList.add('titleup'); // the HUD stays below decks till we sail
try {
  titleScene = new TitleScene(document.getElementById('app'));
} catch (e) {
  console.warn('[title] diorama unavailable:', e);
  document.getElementById('titlescreen').classList.add('solid');
}
logVisit(); // the muster book: one visitor beacon per page-load
const selectedDeparture = setupStartChooser();
const titleOptions = {
  prepareStart: selectedDeparture,
  onStart: async (mode, auth, side = null, departure = null) => {
    logPlay(); // …and one play-start per session, whatever door they came through
    if (titleScene) { titleScene.stop(); titleScene = null; }
    document.body.classList.remove('titleup');
    const save = mode === 'continue' ? await loadGame() : null;
    window.saltstead = new Game(save, auth, side, departure); // the live handle, moorstead-style
    if (!save) await window.saltstead.persist();
  },
};
const titleReady = bootTitle(titleOptions);
if (sessionStorage.getItem('saltstead-recovery') === '1') {
  sessionStorage.removeItem('saltstead-recovery');
  document.getElementById('titlescreen').style.display = 'none';
  titleReady.then(() => titleOptions.onStart('continue', loadTabAuth(localStorage,sessionStorage))).catch(error => {
    document.getElementById('titlescreen').style.display = 'flex';
    document.getElementById('loginmsg').textContent = `Recovery failed: ${error.message}`;
  });
}
titleReady.catch(() => { /* bootTitle shows the storage error and locks unsafe play. */ });

// PWA: the offline shell. Prod only — dev has no sw.js and must never cache.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// Silk on a Fire tablet never volunteers an install banner (no beforeinstallprompt),
// so a first visit gets one quiet steer toward Silk's own menu. Silk-only, never in
// the installed app, shown once, tap or 20s dismisses it.
try {
  const installed = matchMedia('(display-mode: standalone)').matches
    || matchMedia('(display-mode: fullscreen)').matches;
  if (/\bSilk\b/.test(navigator.userAgent) && !installed && !localStorage.getItem('saltstead-install-nudge')) {
    localStorage.setItem('saltstead-install-nudge', '1');
    const n = document.createElement('div');
    n.id = 'install-nudge';
    n.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:200;max-width:min(92vw,560px);background:rgba(10,22,34,.94);border:1px solid #e8c46a;border-radius:10px;padding:12px 18px;color:#eef6fb;font-size:14px;line-height:1.5;cursor:pointer;font-family:Georgia,serif;';
    n.innerHTML = 'Put Saltstead on the home screen: Silk menu (&#8942;) &rarr; <b>Add to Home Screen</b> &mdash; then she sails offline too. <i style="opacity:.7;font-size:12px">(tap to dismiss)</i>';
    const bye = () => n.remove();
    n.addEventListener('click', bye);
    n.addEventListener('touchstart', bye);
    document.body.appendChild(n);
    setTimeout(bye, 20000);
  }
} catch { /* storage blocked - skip the nudge, never block boot */ }
