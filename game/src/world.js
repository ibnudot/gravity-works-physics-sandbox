// world.js — Gravity Works: challenges, presets and scene builders.
// A challenge is a goal beyond free play: build something with the tools
// and make the ball reach the flag, the tower reach the line, or every
// target crate fall. Each challenge reports its own win check.

'use strict';

const World = (() => {
  const W = 1280, H = 800, FLOOR = 760;

  const CHALLENGES = [
    {
      id: 'bridge',
      name: 'Bridge the Gap',
      blurb: 'Span the chasm with planks and ropes — roll the steel ball into the golden cup.',
      par: 6,
    },
    {
      id: 'tower',
      name: 'Tower High',
      blurb: 'Stack crates and planks above the red line — and hold it for 3 seconds.',
      par: 8,
    },
    {
      id: 'knockdown',
      name: 'Knock Them Down',
      blurb: 'Three balls only. Knock every target crate off its platform.',
      par: 3,
    },
    {
      id: 'free',
      name: 'Free Play',
      blurb: 'No goal, no timer. Just build, break and watch it fall.',
      par: 0,
    },
  ];

  function ground(world) {
    // Static floor in two slabs so the bridge challenge has a real chasm.
    const left = Physics.makeBox(300, FLOOR + 20, 600, 40, { static: true, color: '#4a4238', friction: 0.9 });
    const right = Physics.makeBox(980, FLOOR + 20, 600, 40, { static: true, color: '#4a4238', friction: 0.9 });
    world.addBody(left); world.addBody(right);
    return { left, right };
  }

  function fullGround(world) {
    const floor = Physics.makeBox(W / 2, FLOOR + 20, W, 40, { static: true, color: '#4a4238', friction: 0.9 });
    world.addBody(floor);
    return floor;
  }

  function goalCup(world, x, y) {
    // A golden cup: two static walls and a floor forming a U, plus a flag.
    const parts = [];
    const base = Physics.makeBox(x, y + 26, 84, 12, { static: true, color: '#f2b134' });
    const l = Physics.makeBox(x - 42, y, 12, 52, { static: true, color: '#f2b134' });
    const r = Physics.makeBox(x + 42, y, 12, 52, { static: true, color: '#f2b134' });
    for (const p of [base, l, r]) { world.addBody(p); parts.push(p); }
    return { x, y, parts };
  }

  function ball(world, x, y, r) {
    const b = Physics.makeCircle(x, y, r || 22, { color: '#e8e3d3', restitution: 0.45, label: 'ball' });
    world.addBody(b);
    return b;
  }

  function crate(world, x, y, s, color) {
    const c = Physics.makeBox(x, y, s || 54, s || 54, { color: color || '#c96f4a', label: 'crate' });
    world.addBody(c);
    return c;
  }

  // ---- challenge setups ---------------------------------------------------

  function setupBridge(world) {
    ground(world);
    const cup = goalCup(world, 1060, FLOOR - 30);
    const b = ball(world, 140, FLOOR - 120, 22);
    // A few starter planks on the left bank.
    for (let i = 0; i < 3; i++) {
      const p = Physics.makeBox(120 + i * 90, FLOOR - 30, 110, 14, { color: '#b08954', label: 'plank' });
      world.addBody(p);
    }
    return {
      cup, ball: b,
      check(w) {
        const dx = b.x - cup.x, dy = b.y - cup.y;
        return Math.abs(dx) < 46 && Math.abs(dy) < 46 && Math.abs(b.vx) < 120 && Math.abs(b.vy) < 120;
      },
      hint: 'Drag planks across the gap. Rope them to pins for a suspension bridge!',
    };
  }

  function setupTower(world) {
    fullGround(world);
    const crates = [];
    for (let i = 0; i < 4; i++) crate(world, 300 + i * 60, FLOOR - 27, 54);
    for (let i = 0; i < 2; i++) crate(world, 900 + i * 60, FLOOR - 27, 54, '#7fb069');
    return {
      lineY: 300,
      check(w) {
        let top = FLOOR;
        for (const b of w.bodies) {
          if (b.dead || b.static) continue;
          if (b.y - b.radius < top) top = b.y - b.radius;
        }
        return top <= 300;
      },
      hint: 'Stack crates and planks above the red line — wide base, light top.',
    };
  }

  function setupKnockdown(world) {
    fullGround(world);
    const platform = Physics.makeBox(980, 560, 320, 18, { static: true, color: '#5b6b8c' });
    world.addBody(platform);
    const post = Physics.makeBox(980, 650, 18, 170, { static: true, color: '#5b6b8c' });
    world.addBody(post);
    const targets = [];
    for (let i = 0; i < 3; i++) {
      targets.push(crate(world, 900 + i * 70, 520, 54, '#e4572e'));
    }
    crate(world, 935, 466, 54, '#e4572e');
    targets.push(world.bodies[world.bodies.length - 1]);
    const ballsLeft = { n: 3 };
    return {
      targets, ballsLeft,
      check(w) {
        return targets.every((t) => t.dead || t.y > 700 || t.x < 700 || t.x > 1180);
      },
      hint: 'Click the launcher (or press B) to fire a ball. Three balls only!',
    };
  }

  function setupFree(world) {
    fullGround(world);
    // A starter playground: a pyramid, a seesaw and a hanging ball.
    const base = [];
    for (let i = 0; i < 3; i++) crate(world, 300 + i * 56, FLOOR - 27, 54, '#7fb069');
    for (let i = 0; i < 2; i++) crate(world, 328 + i * 56, FLOOR - 81, 54, '#c96f4a');
    crate(world, 356, FLOOR - 135, 54, '#f2b134');
    const seesaw = Physics.makeBox(700, FLOOR - 60, 220, 14, { color: '#b08954', label: 'plank' });
    world.addBody(seesaw);
    const fulcrum = Physics.makeBox(700, FLOOR - 20, 30, 60, { static: true, color: '#4a4238' });
    world.addBody(fulcrum);
    const hang = ball(world, 1020, 260, 26);
    const pin = Physics.makePin(hang, 1020, 120);
    world.addLink(pin);
    return { check() { return false; }, hint: 'Drag anything. Right-drag to grab and fling!' };
  }

  function setup(world, challengeId) {
    world.bodies = []; world.links = []; world.time = 0; world.contacts = 0;
    switch (challengeId) {
      case 'bridge': return setupBridge(world);
      case 'tower': return setupTower(world);
      case 'knockdown': return setupKnockdown(world);
      default: return setupFree(world);
    }
  }

  // ---- deterministic demo scenes for screenshots --------------------------

  function demoScene(world, scene) {
    // Builds a fixed, lively scene for ?shot= screenshots. Seeded, no input.
    if (scene === 'start') {
      setupFree(world);
      return;
    }
    if (scene === 'play') {
      // Bridge challenge mid-attempt: planks roped across the gap, ball rolling.
      const s = setupBridge(world);
      const p1 = Physics.makeBox(560, 700, 130, 14, { color: '#b08954', angle: 0.06, label: 'plank' });
      const p2 = Physics.makeBox(690, 712, 130, 14, { color: '#b08954', angle: -0.05, label: 'plank' });
      const p3 = Physics.makeBox(820, 700, 130, 14, { color: '#b08954', angle: 0.04, label: 'plank' });
      world.addBody(p1); world.addBody(p2); world.addBody(p3);
      world.addLink(Physics.makeLink(p1, p2, 'rope', { color: '#e8e3d3' }));
      world.addLink(Physics.makeLink(p2, p3, 'rope', { color: '#e8e3d3' }));
      // The steel ball rolls across the plank bridge, mid-crossing.
      s.ball.x = 500; s.ball.y = 668; s.ball.vx = 280; s.ball.vy = 0;
      const wheel = Physics.makeCircle(950, 640, 30, { color: '#5b8c5a', motor: 6 });
      world.addBody(wheel);
      const wBall = ball(world, 300, 180, 20);
      wBall.vx = 60;
      return s;
    }
    if (scene === 'collapse') {
      // Tower mid-collapse: crates tumbling, one plank flying.
      const s = setupTower(world);
      for (let i = 0; i < 3; i++) {
        const c = crate(world, 620 + i * 56, 560 - i * 54, 54, i === 1 ? '#f2b134' : '#c96f4a');
        c.angle = 0.12 * (i - 1); c.av = (i - 1) * 0.6; c.vx = (i - 1) * 60;
      }
      const plank = Physics.makeBox(640, 380, 200, 14, { color: '#b08954', angle: 0.5, label: 'plank' });
      plank.av = 2.2; plank.vy = -80;
      world.addBody(plank);
      const b = ball(world, 880, 420, 24);
      b.vx = -160; b.vy = 60;
      return s;
    }
    // 'end': goal reached — ball resting in the cup, flag up.
    const s = setupBridge(world);
    s.ball.x = 1060; s.ball.y = FLOOR - 52; s.ball.vx = 0; s.ball.vy = 0;
    const p1 = Physics.makeBox(560, 706, 130, 14, { color: '#b08954', label: 'plank' });
    const p2 = Physics.makeBox(690, 712, 130, 14, { color: '#b08954', label: 'plank' });
    const p3 = Physics.makeBox(820, 706, 130, 14, { color: '#b08954', label: 'plank' });
    world.addBody(p1); world.addBody(p2); world.addBody(p3);
    world.addLink(Physics.makeLink(p1, p2, 'rope', { color: '#e8e3d3' }));
    world.addLink(Physics.makeLink(p2, p3, 'rope', { color: '#e8e3d3' }));
    return s;
  }

  return { W, H, FLOOR, CHALLENGES, setup, demoScene, ball, crate, goalCup };
})();
