// Live manual grounding and crew pole-off recovery. Pass the Saltstead URL.
import puppeteer from 'puppeteer';

const URL = process.argv[2] || 'http://127.0.0.1:5199';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok  ' : '  FAIL') + ' - ' + msg);
  if (!cond) failed++;
};

const browser = await puppeteer.launch({
  headless: true,
  args: ['--window-size=1600,900', '--enable-gpu'],
  defaultViewport: { width: 1600, height: 900 },
});
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && !t.includes('404')) pageErrors.push(t);
  });

  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await page.type('#invitename', 'SeaRoadTest');
  await page.click('#btnguest');
  await page.waitForSelector('#btnnew', { visible: true });
  await page.click('#btnnew');
  await page.waitForSelector('#btnpirate', { visible: true });
  await page.click('#btnpirate');
  await page.waitForFunction('!!window.saltstead', { timeout: 30000 });
  await sleep(4000);
  await page.evaluate(() => document.querySelector('#briefingclose')?.click());
  await sleep(400);

  // record every hail so the assertions can read what the crew said
  await page.evaluate(() => {
    const g = window.saltstead;
    g._says = [];
    const orig = g.say.bind(g);
    g.say = (m, s) => { g._says.push(String(m)); return orig(m, s); };
  });

  // ---- 3. hard aground, the sweeps pole her off ----
  const grounded = await page.evaluate(async () => {
    const { latLonToWorld, worldToLatLon, elevation } = await import('/src/earth.js');
    const g = window.saltstead;
    g.crew = 3;
    // walk east from open water onto Florida's west-coast sand until the
    // ground stands above the sloop's grounding line, and beach her there
    for (let lon = -82.8; lon < -81.0; lon += 0.01) {
      if (elevation(26.7, lon) > g.spec.groundLine + 0.1) {
        const w = latLonToWorld(26.7, lon - 0.015);
        g.ship.x = w.x; g.ship.z = w.z; g.ship.yaw = Math.PI / 2; g.ship.speed = 2;
        return lon;
      }
    }
    return null;
  });
  // POLL, DO NOT SLEEP. This was a flat 1200 ms, which was enough only while
  // weather.js floored the wind at 10 m/s everywhere: she is dropped 0.015 deg
  // (about 6.7 world m) short of the sand at 2 m/s, and once the wind became the
  // real SHELTERED inshore value — 4.5 m/s on that coast, close-hauled — she
  // creeps onto the beach in about 3.7 s instead of driving onto it in one.
  // Measured, she grounds; the window was the only thing that failed. A poll is
  // the right shape anyway: it does not need re-tuning the next time inshore
  // speed changes, and it fails no slower than the timeout when grounding breaks.
  let stuck = false;
  for (let waited = 0; waited < 12000 && !stuck; waited += 400) {
    await sleep(400);
    stuck = await page.evaluate(() => {
      const g = window.saltstead;
      if (!g.aground) return false;
      // Observe grounding and order recovery atomically. The hull may float
      // on the next frame, which previously raced the expected crew hail.
      g._says.length = 0;
      if (!g.oars) g.toggleOars();
      return true;
    });
  }
  ok(grounded !== null && stuck, `she takes the sand (beach at lon ${grounded && grounded.toFixed(2)})`);
  await sleep(15000);
  const off = await page.evaluate(async () => {
    const { worldToLatLon, elevation } = await import('/src/earth.js');
    const g = window.saltstead;
    const ll = worldToLatLon(g.ship.x, g.ship.z);
    return { aground: g.aground, elev: elevation(ll.lat, ll.lon), says: g._says.slice() };
  });
  ok(!off.aground, `the poles walk her off the sand (aground=${off.aground})`);
  ok(off.elev < 0, `and she floats over honest water again (ground ${off.elev.toFixed(1)} m)`);
  ok(off.says.some((s) => s.includes('POLES OUT') || s.includes('KEDGE')), 'the crew called the manoeuvre');
  ok(off.says.some((s) => s.includes('SHE SWIMS')), 'and called her free');

  ok(pageErrors.length === 0, `no page errors (${pageErrors.slice(0, 3).join(' | ') || 'clean'})`);
} finally {
  await browser.close();
}

if (failed) { console.error(`live-pole-off: ${failed} FAILED`); process.exit(1); }
console.log('live-pole-off: OK — grounding and pole-off recovery');
