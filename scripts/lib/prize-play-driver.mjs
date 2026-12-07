// A bot captain supplies ordinary helm/gun/boarding inputs. It never changes
// positions, damage, cooldowns, rewards or progress. Actual frame code decides.
export async function closeAndGrapple(page) {
  return page.evaluate(async () => {
    const { boardingStation } = await import('/src/boarding-approach.js');
    const { helmOrder } = await import('/src/helmsman.js');
    const { dxWrap } = await import('/src/earth.js');
    const { optimalTrim, sailPower, speedTarget, wrapAngle } = await import('/src/sailing.js');
    const g = saltstead, id = g.career.operation.spawns.find(s => s.role === 'target').id;
    const start = g.t, driver = { ...g.ship, type: 'trader', hullSpec: g.spec };
    if (g.mode !== 'helm') g.toggleTiller();
    if (g.shotKind !== 'chain') g.toggleShot();
    let fired = 0, balls = 0, closest = Infinity;
    const trace = [];
    const windSafe = heading => {
      const order = helmOrder(g.ship.yaw, 0, 0, Math.sin(heading) * 100,
        Math.cos(heading) * 100, g.wind.from, g.t, 1, 1, null, g.ship.speed, 0);
      return order.heading ?? heading;
    };
    g.captaincy.setOrder('action');
    for (let i = 0; i < 12000 && !g.adventure.active && !g.aground; i++) {
      const entry = g.merchants.live.get(id), m = entry?.m;
      if (!m || entry.sinkT !== null) throw Error('Required quarry was lost before capture');
      const dx = dxWrap(g.ship.x, m.x), dz = m.z - g.ship.z, distance = Math.hypot(dx, dz);
      closest = Math.min(closest, distance);
      const bearing = Math.atan2(dx, dz), crippled = entry.dmg.rig < .16;
      let heading = windSafe(bearing), wantedSpeed = Infinity, phase = 'pursuit';
      if (!crippled && distance < 95) {
        const left = bearing - Math.PI / 2, right = bearing + Math.PI / 2;
        heading = Math.abs(wrapAngle(left - g.ship.yaw)) < Math.abs(wrapAngle(right - g.ship.yaw)) ? left : right;
      } else if (crippled && distance < 160) {
        Object.assign(driver, g.ship);
        const order = boardingStation(driver, { ...m, hullSpec: entry.spec });
        const matched = g.boardable?.id === id;
        const closeParallel = driver.boardAligned && distance < 20;
        const clampedLead = closeParallel
          ? m.yaw + Math.max(-0.22, Math.min(0.22, wrapAngle(order.yaw - m.yaw)))
          : order.yaw;
        heading = matched ? m.yaw : driver.boardAligned ? clampedLead : windSafe(order.yaw);
        wantedSpeed = matched ? m.speed : driver.boardAligned ? order.speed : Infinity;
        phase = matched ? 'alongside' : closeParallel ? 'parallel' : driver.boardAligned ? 'match' : 'station';
      }
      const err = wrapAngle(heading - g.ship.yaw);
      g.keys.delete('KeyA'); g.keys.delete('KeyD');
      if (Math.abs(err) > .02) g.keys.add(err > 0 ? 'KeyD' : 'KeyA');
      let trim = optimalTrim(wrapAngle(g.ship.yaw - g.wind.from));
      let bestSailSpeed = 0;
      if (Number.isFinite(wantedSpeed)) {
        let best = Infinity;
        for (let n = 0; n <= 100; n++) {
          const speed = speedTarget(sailPower(g.ship.yaw, g.wind.from, n / 100), g.wind.speed, g.spec.maxSpeed * g.fac.speedMult) * (g.lastGait || 1);
          bestSailSpeed = Math.max(bestSailSpeed, speed);
          const error = Math.abs(speed - wantedSpeed);
          if (error < best) { best = error; trim = n / 100; }
        }
      }
      g.keys.delete('KeyW'); g.keys.delete('KeyS');
      if (Math.abs(trim - g.ship.trim) > .015) g.keys.add(trim < g.ship.trim ? 'KeyW' : 'KeyS');
      const inIrons = Math.abs(wrapAngle(g.ship.yaw - g.wind.from)) < 0.85 || Math.abs(wrapAngle(heading - g.wind.from)) < 0.85;
      const needsOars = crippled && (inIrons || (Number.isFinite(wantedSpeed) && wantedSpeed > 0.4 && bestSailSpeed < wantedSpeed * 0.85) || phase !== 'alongside');
      if (needsOars && !g.oars) g.toggleOars();
      if (!needsOars && g.oars) g.toggleOars();
      if (!crippled && distance < 95) {
        const previousCool = g.gunCool, previousSeed = g.shotSeed;
        g.fireGuns();
        if (g.gunCool > previousCool) { fired++; balls += g.shotSeed - previousSeed; }
      }
      if (i % 200 === 0 || g.boardable?.id === id) trace.push({ t: g.t, distance,
        station: driver.boardAligned === true, boardable: g.boardable?.id ?? null,
        grapple: g.boardAttempt?.id === id ? g.boardAttempt.elapsed : null,
        own: { ...g.hull }, target: { ...entry.dmg }, speed: g.ship.speed,
        targetSpeed: m.speed, yaw: g.ship.yaw, targetYaw: m.yaw,
        heading, wind: g.wind.from, phase });
      if (g.boardable?.id === id && !g.boardAttempt) g.boardPrize();
      g.last = performance.now() - 50; g.frame();
    }
    g.keys.clear();
    return { trace, seconds: g.t - start, fired, balls, closest,
      boarded: g.adventure.active && g.adventure.prize?.id === id,
      boardedId: g.adventure.prize?.id, grounded: g.aground, target: g.merchants.live.get(id)?.dmg,
      separation: Math.hypot(g.ship.x - g.merchants.live.get(id)?.m.x, g.ship.z - g.merchants.live.get(id)?.m.z), toast: g.toast.text };
  });
}

export async function fightPrize(page) {
  await page.locator('button::-p-text(Fight)').click();
  await page.waitForFunction(() => saltstead.adventure.ready && saltstead.adventure.ui.panel.hidden);
  return page.evaluate(() => {
    const g = saltstead, a = g.adventure;
    for (let i = 0; i < 10000 && a.battle.status === 'fighting'; i++) {
      const b = a.battle, p = b.player;
      const target = b.actors.filter(o => o.team === 'enemy' && o.hp > 0)
        .sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0];
      if (target) {
        const distance = Math.hypot(target.x - p.x, target.z - p.z);
        a.yaw = Math.atan2(target.x - p.x, target.z - p.z); a.pitch = -.02;
        a.weapon(distance < 2.2 ? 'sword' : 'musket');
        if (distance > 1.5) a.keys.add('KeyW'); else a.keys.delete('KeyW');
        a.fire();
      }
      g.last = performance.now() - 50; g.frame();
    }
    a.keys.clear();
    return { status: a.battle.status, health: a.player.hp, losses: a.battle.losses, wounded: a.battle.wounded, seconds: a.battle.elapsed };
  });
}
