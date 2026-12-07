// Actual-main harbour integration: automatic arrival, chart handoff, recovery,
// mooring hold and physical castoff. Accelerated runs suppress only drawing and
// unrelated NPC updates; main frame, geography, collision, crew and physics run.
import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const URL = process.argv[2] || 'http://127.0.0.1:5199';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = resolve('media', 'harbour', stamp);
mkdirSync(out, { recursive: true });
const errors = [], report = { url: URL, stamp, fixtures: {}, screenshots: [], errors };
const browser = await puppeteer.launch({ headless: true,
  defaultViewport: { width: 1600, height: 1000 }, args: ['--enable-gpu'] });

async function advance(page, goal, track, maxFrames) {
  const result = { frames: 0, seconds: 0, maxStep: 0, envelopeViolations: 0 };
  while (result.frames < maxFrames) {
    const part = await page.evaluate(({ goal, track, count }) => window.harbourTest.advance(count, goal, track),
      { goal, track, count: track === 'recovery' ? 20 : 160 });
    result.frames += part.frames; result.seconds += part.seconds;
    result.maxStep = Math.max(result.maxStep, part.maxStep);
    result.envelopeViolations += part.envelopeViolations;
    Object.assign(result, { phase: part.phase, pose: part.pose, penalty: part.penalty,
      portOpen: part.portOpen, mode: part.mode, done: part.done, course: part.course,
      helmStopped: part.helmStopped, toast: part.toast, distanceToEntry: part.distanceToEntry });
    if (part.failure) throw new Error(`${track}/${goal}: ${part.failure}`);
    if (part.done) return result;
  }
  throw new Error(`${goal} not reached in ${(maxFrames * .05).toFixed(1)} active simulation seconds: ${JSON.stringify(result)}`);
}

async function shot(page, name, kind = 'harbour') {
  await page.evaluate((kind) => window.harbourTest.prepareShot(kind), kind);
  const path = join(out, `${name}.png`);
  await page.screenshot({ path }); report.screenshots.push(path);
  await page.evaluate(() => window.harbourTest.finishShot());
}

try {
  const page = await browser.newPage();
  page.on('pageerror', error => { errors.push(error.message); console.error(error.stack); });
  page.on('console', message => { if (message.type() === 'error') console.error('PAGE:', message.text()); });
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
  await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true }); await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true }); await page.click('#btnpirate');
  await page.click('.home-card');
  await page.waitForFunction(() => !!window.saltstead?.harbourPilot, { timeout: 30000 });
  await page.addStyleTag({ content: `body.harbour-shot .hud, body.harbour-shot #minimap,
    body.harbour-shot #port, body.harbour-shot #toast, body.harbour-shot #helpbtn { display:none!important }` });

  const boot = await page.evaluate(async () => {
    document.getElementById('briefingclose')?.click();
    const g = window.saltstead;
    const earth = await import('/src/earth.js');
    const water = await import('/src/harbour-water.js');
    const { SERVICE_PLACES } = await import('/src/port-policy.js');
    const { hullById } = await import('/src/shipyard.js');
    const render = g.renderer.render, watchFrame = g.watchFrame;
    const merchantUpdate = g.merchants.update;
    g.renderer.setAnimationLoop(null); g.persist = async () => {};
    g.encounterClock = 1e9; g.merchants.live.clear();
    const place = SERVICE_PLACES.find(p => p.id === 'batavia');
    const H = window.harbourTest = {
      earth, water, hullById, place, render, watchFrame, merchantUpdate, seen: {},
      accelerate() {
        g.renderer.render = () => {}; g.watchFrame = () => {};
        g.merchants.update = () => {}; g.merchants.live.clear();
      },
      restore() {
        g.renderer.render = render; g.watchFrame = watchFrame;
        g.merchants.update = merchantUpdate;
      },
      clean(id, crew = 4) {
        this.accelerate(); g.keys.clear(); g.harbourPilot.reset(); g.portui.hide();
        g.commandDesk.hide(); if (g.adventure.active) g.adventure.leave();
        g.setHull(hullById(id)); g.crew = crew; g.hull.rig = 1; g.hull.hull = 1;
        g.captaincy.state.crew.tired = 0; g.captaincy.state.crew.wounded = 0;
        g.course = null; g.route = null; g.maps.course = null; g.maps.routeLL = null;
        g.port = null; g.anchorDown = false; g.setAnchor(false); g.helmStopped = false;
        g.aground = false; g.overLand = false; g.mode = 'walk'; g.ship.rudder = 0;
        g.ship.trim = .5; g.autoSweeps = false; g.photoCam = null;
        this.seen = {}; this.recoveryProbe = null;
      },
      placeShip(p, speed = 0) {
        Object.assign(g.ship, p, { speed, rudder: 0 });
        const ll = earth.worldToLatLon(p.x, p.z);
        g.coastDist = earth.coastDistGame(ll.lat, ll.lon);
        g.overLand = earth.exactLand(ll.lat, ll.lon); g.geoClock = 0;
      },
      stageSloopInbound() {
        this.clean('sloop', 4);
        const berth = water.portBerths(place, g.spec)[0];
        const f = { x: Math.sin(berth.entry.yaw), z: Math.cos(berth.entry.yaw) };
        const start = { x: berth.entry.x - f.x * 30, z: berth.entry.z - f.z * 30,
          yaw: berth.entry.yaw };
        this.placeShip(start, 7);
        const probes = water.waterProbes(start, g.spec);
        return { berth, start, clear: probes.clear(start), distance: water.distance(start, berth.berth) };
      },
      stageChartBrig() {
        this.clean('brig', 2); g.hull.rig = .5; g.hull.hull = .62;
        g.captaincy.state.crew.tired = .5; g.captaincy.state.crew.wounded = .25;
        const berth = water.portBerths(place, g.spec)[0];
        const dx = earth.dxWrap(berth.berth.x, berth.entry.x), dz = berth.entry.z - berth.berth.z;
        const n = Math.hypot(dx, dz), out = { x: dx / n, z: dz / n };
        let start = null;
        for (const extra of [150, 130, 110, 90]) {
          const p = { x: earth.wrapX(berth.entry.x + out.x * extra),
            z: berth.entry.z + out.z * extra, yaw: berth.entry.yaw };
          const probes = water.waterProbes(p, g.spec);
          if (probes.clear(p) && probes.clearMove(p, berth.entry)
            && water.distance(p, berth.berth) >= 150 && water.distance(p, berth.berth) <= 250) {
            start = p; break;
          }
        }
        if (!start) return { ok: false, reason: 'no 150-250m clear Batavia brig staging pose' };
        this.placeShip(start, 0); g.maps.onCourse(place.lat, place.lon); g.goBelow();
        return { ok: !!g.course, start, berth, distance: water.distance(start, berth.berth),
          mode: g.mode, effectiveCrew: g.captaincy.report().crew.effectiveCrew,
          routeLegs: g.route?.length || 0 };
      },
      stageRecovery(kind, unfit = false) {
        this.clean('sloop', unfit ? 0 : 4);
        const layout = water.waterfront(place), anchor = earth.latLonToWorld(place.lat, place.lon);
        const p = kind === 'quay' ? { x: layout.quay.x, z: layout.quay.z, yaw: layout.yaw }
          : { ...anchor, yaw: 0 };
        this.placeShip(p, 0); g.helmStopped = false;
        this.recoveryProbe = water.waterProbes(p, g.spec);
        return { kind, pose: p, penalty: this.recoveryProbe.penalty(p), crew: g.crew,
          effectiveCrew: g.captaincy.report().crew.effectiveCrew };
      },
      stageLarge() {
        this.clean('galleon', 8);
        const berth = water.portBerths(place, g.spec).find(b => b.kind === 'roadstead');
        if (!berth) return { ok: false, reason: 'Batavia has no galleon roadstead' };
        this.placeShip(berth.entry, 0);
        return { ok: g.harbourPilot.request(place, false), berth };
      },
      advance(count, goal, track) {
        let frames = 0, seconds = 0, maxStep = 0, envelopeViolations = 0, failure = null;
        for (; frames < count; frames++) {
          const before = { x: g.ship.x, z: g.ship.z, yaw: g.ship.yaw };
          const beforePhase = g.harbourPilot.phase;
          g.dayStart = -g.t; g.last = performance.now() - 50; const t0 = g.t; g.frame();
          const dt = g.t - t0, step = water.distance(before, g.ship);
          const afterPenalty = water.waterProbes(g.ship, g.spec).penalty(g.ship);
          seconds += dt; maxStep = Math.max(maxStep, step);
          this.seen[g.harbourPilot.phase] = true; this.seen[beforePhase] = true;
          if (track === 'clear' && afterPenalty > 1e-7) failure = `hull contact ${afterPenalty}`;
          if (track === 'recovery' && beforePhase === 'recovering') {
            if (!this.recoveryProbe?.recoveryMove(before, g.ship)) {
              envelopeViolations++; failure = `initial contact envelope violated at ${JSON.stringify(g.ship)}`;
            }
            if (step > 3.4 * Math.min(dt, .25) + .01) failure = `recovery jumped ${step}m in ${dt}s`;
          }
          const done = goal === 'moored' ? g.harbourPilot.moored
            : goal === 'departed' ? this.seen.departing && g.harbourPilot.phase === 'idle'
              : goal === 'recovering' ? g.harbourPilot.phase === 'recovering'
                : goal === 'recovered' ? this.seen.recovering && g.harbourPilot.phase === 'idle' : false;
          if (failure || done) return { frames: frames + 1, seconds, maxStep, envelopeViolations,
            failure, done, phase: g.harbourPilot.phase, pose: { ...g.ship }, penalty: afterPenalty,
            portOpen: g.portui.open, mode: g.mode, course: !!g.course,
            helmStopped: g.helmStopped, toast: g.toast.text,
            distanceToEntry: g.harbourPilot.destination
              ? water.distance(g.ship, g.harbourPilot.destination.berth.entry) : null };
        }
        const penalty = water.waterProbes(g.ship, g.spec).penalty(g.ship);
        return { frames, seconds, maxStep, envelopeViolations, failure, done: false,
          phase: g.harbourPilot.phase, pose: { ...g.ship }, penalty,
          portOpen: g.portui.open, mode: g.mode, course: !!g.course,
          helmStopped: g.helmStopped, toast: g.toast.text,
          distanceToEntry: g.harbourPilot.destination
            ? water.distance(g.ship, g.harbourPilot.destination.berth.entry) : null };
      },
      prepareShot(kind) {
        this.restore(); document.body.classList.add('harbour-shot');
        const layout = water.waterfront(place), dx = earth.dxWrap(layout.quay.x, g.ship.x);
        const dz = g.ship.z - layout.quay.z, n = Math.hypot(dx, dz) || 1;
        const range = g.spec.length + (kind === 'recovery' ? 10 : 18);
        const lookAt = { x: g.ship.x, y: 1.5 + g.spec.length * .08, z: g.ship.z };
        g.photoCam = kind === 'sloop'
          ? { x: g.ship.x - 25, y: 9, z: g.ship.z - 14, lookAt }
          : { x: g.ship.x + dx / n * range - dz / n * range * .65,
            y: 6 + g.spec.length * .18,
            z: g.ship.z + dz / n * range + dx / n * range * .65, lookAt };
        g.dayStart = 1800 * .38 - g.t;
        for (let i = 0; i < 4; i++) { g.last = performance.now() - 16; g.frame(); }
      },
      finishShot() {
        g.photoCam = null; document.body.classList.remove('harbour-shot'); this.accelerate();
      },
    };
    H.accelerate();
    return { scene: !!g.scene, pilot: !!g.harbourPilot, batavia: !!place,
      sloopBerths: water.portBerths(place, hullById('sloop').spec).length,
      galleonKinds: water.portBerths(place, hullById('galleon').spec).map(b => b.kind) };
  });
  report.boot = boot;
  assert(boot.scene && boot.pilot && boot.batavia && boot.sloopBerths > 0);
  assert(boot.galleonKinds.includes('roadstead'));

  const sloopStage = await page.evaluate(() => window.harbourTest.stageSloopInbound());
  assert(sloopStage.clear && sloopStage.distance > 60, 'safe inbound starts about 30m outside entry');
  const sloopArrival = await advance(page, 'moored', 'clear', 1400);
  assert(sloopArrival.portOpen, 'automatic arrival opens the actual port panel');
  const held = await page.evaluate(() => {
    const g = saltstead, start = { x: g.ship.x, z: g.ship.z, yaw: g.ship.yaw };
    return window.harbourTest.advance(120, 'never', 'clear'), { start };
  });
  await page.evaluate(() => window.harbourTest.advance(120, 'never', 'clear'));
  const stationary = await page.evaluate((start) => {
    const g = saltstead;
    return { distance: harbourTest.water.distance(start, g.ship), yaw: Math.abs(Math.atan2(
      Math.sin(g.ship.yaw - start.yaw), Math.cos(g.ship.yaw - start.yaw))), phase: g.harbourPilot.phase };
  }, held.start);
  assert(stationary.distance < 1e-6 && stationary.yaw < 1e-6 && stationary.phase === 'moored');
  await shot(page, 'sloop-alongside', 'sloop');
  await page.click('#portleave');
  await page.keyboard.press('KeyQ');
  const qGuard = await page.evaluate(() => ({ anchor: saltstead.anchorDown,
    phase: saltstead.harbourPilot.phase, toast: saltstead.toast.text }));
  assert(!qGuard.anchor && qGuard.phase === 'departing');
  const sloopDeparture = await advance(page, 'departed', 'clear', 1400);
  const departureVector = { x: sloopStage.berth.departure.x - sloopStage.berth.berth.x,
    z: sloopStage.berth.departure.z - sloopStage.berth.berth.z };
  const departureLength = Math.hypot(departureVector.x, departureVector.z);
  const departureDot = (Math.sin(sloopDeparture.pose.yaw) * departureVector.x
    + Math.cos(sloopDeparture.pose.yaw) * departureVector.z) / departureLength;
  assert(departureDot > .8, 'castoff hands back with the bow pointing away from the berth');
  const postDeparture = await page.evaluate(() => window.harbourTest.advance(160, 'never', 'clear'));
  assert.equal(postDeparture.phase, 'idle', 'departure cooldown prevents immediate re-capture');
  await page.keyboard.press('KeyT');
  const tiller = await page.evaluate(() => ({ mode: saltstead.mode, stopped: saltstead.helmStopped,
    phase: saltstead.harbourPilot.phase }));
  assert(tiller.mode === 'helm' && !tiller.stopped && tiller.phase === 'idle');
  report.sloop = { stage: sloopStage, arrival: sloopArrival, stationary, departure: sloopDeparture,
    postDeparture, tiller, departureDot, qGuard };

  const brigStage = await page.evaluate(() => window.harbourTest.stageChartBrig());
  assert(brigStage.ok && brigStage.mode === 'below' && brigStage.routeLegs > 0);
  report.damagedBrig = { stage: brigStage };
  const brigArrival = await advance(page, 'moored', 'clear', 4800);
  assert(brigArrival.portOpen && brigArrival.mode === 'below');
  report.damagedBrig = { stage: brigStage, arrival: brigArrival };

  const quayStage = await page.evaluate(() => window.harbourTest.stageRecovery('quay', true));
  assert(quayStage.penalty > 0 && quayStage.crew === 0,
    'the grounded sloop has no working crewmates; the captain remains available');
  const quayStarted = await advance(page, 'recovering', 'recovery', 80);
  await page.evaluate(() => window.harbourTest.advance(12, 'never', 'recovery'));
  await shot(page, 'crew-recovery', 'recovery');
  const quayRecovery = await advance(page, 'recovered', 'recovery', 1200);
  assert(quayStarted.seconds + quayRecovery.seconds <= 60 && quayRecovery.penalty <= 1e-7);
  await shot(page, 'crew-recovered', 'recovery');
  report.captainAloneRecovery = { stage: quayStage, started: quayStarted, result: quayRecovery };

  const rawStage = await page.evaluate(() => window.harbourTest.stageRecovery('raw', false));
  assert(rawStage.penalty > 0, 'legacy Batavia anchor retains the known overlap fixture');
  const rawRecovery = await advance(page, 'recovered', 'recovery', 1200);
  assert(rawRecovery.seconds <= 60 && rawRecovery.penalty <= 1e-7);
  report.rawAnchorRecovery = { stage: rawStage, result: rawRecovery };

  const largeStage = await page.evaluate(() => window.harbourTest.stageLarge());
  assert(largeStage.ok && largeStage.berth.kind === 'roadstead');
  const largeArrival = await advance(page, 'moored', 'clear', 2400);
  await shot(page, 'large-outer-mooring');
  await page.click('#portleave');
  const largeDeparture = await advance(page, 'departed', 'clear', 2400);
  const largeVector = { x: largeStage.berth.departure.x - largeStage.berth.berth.x,
    z: largeStage.berth.departure.z - largeStage.berth.berth.z };
  const largeDot = (Math.sin(largeDeparture.pose.yaw) * largeVector.x
    + Math.cos(largeDeparture.pose.yaw) * largeVector.z) / Math.hypot(largeVector.x, largeVector.z);
  assert(largeDot > .8);
  report.largeRoadstead = { stage: largeStage, arrival: largeArrival,
    departure: largeDeparture, departureDot: largeDot };

  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(`live-harbour: OK — actual main arrival, recovery and castoff (${out})`);
} catch (error) {
  report.failure = { message: error.message, stack: error.stack };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  throw error;
} finally {
  await browser.close();
}
