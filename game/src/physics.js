// physics.js — Gravity Works: a small hand-written 2D rigid-body engine.
// Bodies are circles and boxes. Contacts are solved with impulses plus
// positional correction; ropes, springs and pins are distance constraints
// solved by relaxation. No library, no network, deterministic given a seed.
//
// Every body: { kind:'circle'|'box', x, y, vx, vy, angle, av, invMass,
//   invInertia, radius, w, h, restitution, friction, color, static, dead }
// Every link: { a, b, rest, stiff, kind:'rope'|'spring'|'pin', breakAt }

'use strict';

const Physics = (() => {
  const GRAVITY = 1400; // px / s^2
  const MAX_SPEED = 2600;

  function makeCircle(x, y, r, opts) {
    const o = opts || {};
    const density = o.density == null ? 1 : o.density;
    const mass = Math.PI * r * r * density / 1000;
    return {
      kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, av: 0,
      radius: r, w: r * 2, h: r * 2,
      invMass: o.static ? 0 : 1 / mass,
      invInertia: o.static ? 0 : 1 / (0.5 * mass * r * r),
      restitution: o.restitution == null ? 0.35 : o.restitution,
      friction: o.friction == null ? 0.35 : o.friction,
      color: o.color || '#f2b134', static: !!o.static,
      motor: o.motor || 0, label: o.label || '', dead: false, id: 0,
    };
  }

  function makeBox(x, y, w, h, opts) {
    const o = opts || {};
    const density = o.density == null ? 1 : o.density;
    const mass = w * h * density / 1000;
    return {
      kind: 'box', x, y, vx: 0, vy: 0, angle: o.angle || 0, av: 0,
      radius: Math.hypot(w, h) / 2, w, h,
      invMass: o.static ? 0 : 1 / mass,
      invInertia: o.static ? 0 : 1 / (mass * (w * w + h * h) / 12),
      restitution: o.restitution == null ? 0.15 : o.restitution,
      friction: o.friction == null ? 0.55 : o.friction,
      color: o.color || '#7fb069', static: !!o.static,
      motor: 0, label: o.label || '', dead: false, id: 0,
    };
  }

  function makeLink(a, b, kind, opts) {
    const o = opts || {};
    // aOff/bOff are attachment points in each body's local space (0,0 = centre).
    // Pins use them so a body hangs from the clicked spot, not its centre.
    const aOff = o.aOff || { x: 0, y: 0 };
    const bOff = o.bOff || { x: 0, y: 0 };
    const pax = a.x + aOff.x * Math.cos(a.angle) - aOff.y * Math.sin(a.angle);
    const pay = a.y + aOff.x * Math.sin(a.angle) + aOff.y * Math.cos(a.angle);
    const pbx = b.x + bOff.x * Math.cos(b.angle) - bOff.y * Math.sin(b.angle);
    const pby = b.y + bOff.x * Math.sin(b.angle) + bOff.y * Math.cos(b.angle);
    return {
      a, b, kind: kind || 'rope', aOff, bOff,
      rest: o.rest == null ? Math.hypot(pbx - pax, pby - pay) : o.rest,
      stiff: o.stiff == null ? 0.9 : o.stiff,
      breakAt: o.breakAt == null ? Infinity : o.breakAt,
      color: o.color || '#e8e3d3', dead: false,
    };
  }

  function makePin(body, x, y) {
    const anchor = { kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, av: 0,
      radius: 4, w: 8, h: 8, invMass: 0, invInertia: 0,
      restitution: 0, friction: 0, color: '#888', static: true,
      motor: 0, label: '', dead: false, id: 0 };
    // Local offset of the clicked point, so the body swings from that spot.
    const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
    const lx = (x - body.x) * c - (y - body.y) * s;
    const ly = (x - body.x) * s + (y - body.y) * c;
    return makeLink(anchor, body, 'pin', { rest: 0, stiff: 1, color: '#c9c2ae', bOff: { x: lx, y: ly } });
  }

  // ---- geometry helpers -------------------------------------------------

  function boxCorners(b) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    const hw = b.w / 2, hh = b.h / 2;
    return [
      { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
      { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
      { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
      { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
    ];
  }

  function projectCorners(corners, ax, ay) {
    let min = Infinity, max = -Infinity;
    for (const p of corners) {
      const d = p.x * ax + p.y * ay;
      if (d < min) min = d;
      if (d > max) max = d;
    }
    return [min, max];
  }

  // Closest point on a box to a point, in world space.
  function closestOnBox(box, px, py) {
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const dx = px - box.x, dy = py - box.y;
    let lx = dx * c - dy * s, ly = dx * s + dy * c;
    lx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
    ly = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
    const c2 = Math.cos(box.angle), s2 = Math.sin(box.angle);
    return { x: box.x + lx * c2 - ly * s2, y: box.y + lx * s2 + ly * c2 };
  }

  // ---- the world ----------------------------------------------------------

  function createWorld(width, height) {
    return {
      width, height, bodies: [], links: [],
      gravity: GRAVITY, wind: 0, paused: false,
      nextId: 1, time: 0, contacts: 0,
      addBody(b) { b.id = this.nextId++; this.bodies.push(b); return b; },
      addLink(l) { this.links.push(l); return l; },
      removeBody(b) { b.dead = true; },
      clearDynamic() {
        this.bodies = this.bodies.filter((b) => b.static);
        this.links = [];
      },
    };
  }

  function applyImpulse(b, ix, iy, px, py) {
    if (b.invMass === 0) return;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    const rx = px - b.x, ry = py - b.y;
    b.av += (rx * iy - ry * ix) * b.invInertia;
  }

  function resolveContact(a, b, nx, ny, depth, px, py) {
    const invSum = a.invMass + b.invMass;
    if (invSum === 0) return;
    // Positional correction (split by inverse mass).
    const percent = 0.8, slop = 0.5;
    const corr = Math.max(depth - slop, 0) / invSum * percent;
    a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
    b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
    // Relative velocity at the contact point (linear + rotational).
    const rax = px - a.x, ray = py - a.y;
    const rbx = px - b.x, rby = py - b.y;
    const avx = a.vx - a.av * ray, avy = a.vy + a.av * rax;
    const bvx = b.vx - b.av * rby, bvy = b.vy + b.av * rbx;
    const rvx = bvx - avx, rvy = bvy - avy;
    const vn = rvx * nx + rvy * ny;
    // Effective mass along the normal, including the rotational terms:
    // an off-centre impulse must not over-correct the contact velocity,
    // or a corner hit spins the body apart (energy injection).
    const raXn = rax * ny - ray * nx;
    const rbXn = rbx * ny - rby * nx;
    const kn = invSum + a.invInertia * raXn * raXn + b.invInertia * rbXn * rbXn;
    let jn = 0;
    if (vn < 0) {
      // No bounce for gentle resting contacts: restitution only kicks in
      // above a real impact speed, or stacks jitter forever.
      const e = vn < -30 ? Math.min(a.restitution, b.restitution) : 0;
      jn = -(1 + e) * vn / kn;
      applyImpulse(a, -nx * jn, -ny * jn, px, py);
      applyImpulse(b, nx * jn, ny * jn, px, py);
    }
    // Friction (Coulomb, tangent impulse), clamped by the normal impulse.
    const tx = -ny, ty = nx;
    const raXt = rax * ty - ray * tx;
    const rbXt = rbx * ty - rby * tx;
    const kt = invSum + a.invInertia * raXt * raXt + b.invInertia * rbXt * rbXt;
    // Recompute the relative tangent velocity after the normal impulse.
    const avx2 = a.vx - a.av * ray, avy2 = a.vy + a.av * rax;
    const bvx2 = b.vx - b.av * rby, bvy2 = b.vy + b.av * rbx;
    const vt = (bvx2 - avx2) * tx + (bvy2 - avy2) * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * Math.abs(jn), Math.min(mu * Math.abs(jn), -vt / kt));
    applyImpulse(a, -tx * jt, -ty * jt, px, py);
    applyImpulse(b, tx * jt, ty * jt, px, py);
  }

  function collidePair(a, b, world) {
    // Broad phase: bounding circles.
    const dx = b.x - a.x, dy = b.y - a.y;
    const rr = a.radius + b.radius;
    if (dx * dx + dy * dy > rr * rr) return;
    if (a.kind === 'circle' && b.kind === 'circle') {
      const d = Math.hypot(dx, dy) || 0.001;
      const depth = rr - d;
      if (depth <= 0) return;
      const nx = dx / d, ny = dy / d;
      resolveContact(a, b, nx, ny, depth, a.x + nx * a.radius, a.y + ny * a.radius);
      world.contacts++;
    } else if (a.kind === 'circle' && b.kind === 'box') {
      collideCircleBox(a, b, world);
    } else if (a.kind === 'box' && b.kind === 'circle') {
      collideCircleBox(b, a, world);
    } else {
      collideBoxBox(a, b, world);
    }
  }

  function collideCircleBox(circle, box, world) {
    const cp = closestOnBox(box, circle.x, circle.y);
    let dx = circle.x - cp.x, dy = circle.y - cp.y;
    let d = Math.hypot(dx, dy);
    if (d > circle.radius) return;
    if (d < 0.001) { // centre inside the box: push out along the smallest axis
      const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
      const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
      const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
      const ox = box.w / 2 - Math.abs(lx), oy = box.h / 2 - Math.abs(ly);
      if (ox < oy) { dx = lx > 0 ? 1 : -1; dy = 0; d = 1; }
      else { dx = 0; dy = ly > 0 ? 1 : -1; d = 1; }
      const c2 = Math.cos(box.angle), s2 = Math.sin(box.angle);
      const wx = dx * c2 - dy * s2, wy = dx * s2 + dy * c2;
      resolveContact(box, circle, wx, wy, circle.radius + Math.min(ox, oy), cp.x, cp.y);
    } else {
      const nx = dx / d, ny = dy / d;
      resolveContact(box, circle, nx, ny, circle.radius - d, cp.x, cp.y);
    }
    world.contacts++;
  }

  function collideBoxBox(a, b, world) {
    const ca = boxCorners(a), cb = boxCorners(b);
    const axes = [];
    for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
      axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
    }
    let minOverlap = Infinity, bestAxis = null;
    for (const ax of axes) {
      const [minA, maxA] = projectCorners(ca, ax.x, ax.y);
      const [minB, maxB] = projectCorners(cb, ax.x, ax.y);
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return; // separating axis: no collision
      if (overlap < minOverlap) { minOverlap = overlap; bestAxis = ax; }
    }
    // Make the axis point from a to b.
    let nx = bestAxis.x, ny = bestAxis.y;
    if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
    // Contact points: the corners of each box that lie inside the other.
    // Resolving at the real corners (not the centroid) keeps stacks stable:
    // the torque arms are right, so a flat stack stays flat instead of
    // feeding rotation into itself.
    const pts = [];
    const inside = (box, px, py, slop) => {
      const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
      const lx = (px - box.x) * c - (py - box.y) * s;
      const ly = (px - box.x) * s + (py - box.y) * c;
      return Math.abs(lx) <= box.w / 2 + slop && Math.abs(ly) <= box.h / 2 + slop;
    };
    for (const p of ca) if (inside(b, p.x, p.y, 1)) pts.push(p);
    for (const p of cb) if (inside(a, p.x, p.y, 1)) pts.push(p);
    if (pts.length === 0) pts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const depth = minOverlap / pts.length;
    for (const p of pts) resolveContact(a, b, nx, ny, depth, p.x, p.y);
    world.contacts++;
  }

  function solveLink(link) {
    if (link.dead) return;
    const { a, b } = link;
    // World-space attachment points (local offsets rotated by each body).
    const ca = Math.cos(a.angle), sa = Math.sin(a.angle);
    const cb = Math.cos(b.angle), sb = Math.sin(b.angle);
    const pax = a.x + link.aOff.x * ca - link.aOff.y * sa;
    const pay = a.y + link.aOff.x * sa + link.aOff.y * ca;
    const pbx = b.x + link.bOff.x * cb - link.bOff.y * sb;
    const pby = b.y + link.bOff.x * sb + link.bOff.y * cb;
    const dx = pbx - pax, dy = pby - pay;
    const d = Math.hypot(dx, dy) || 0.0001;
    const diff = d - link.rest;
    if (link.kind === 'rope' && diff <= 0) return; // ropes only pull
    const invSum = a.invMass + b.invMass;
    if (invSum === 0) return;
    if (link.breakAt !== Infinity && Math.abs(diff) > link.breakAt) {
      link.dead = true; return;
    }
    const k = link.kind === 'spring' ? link.stiff * 0.25 : link.stiff;
    const nx = dx / d, ny = dy / d;
    const corr = diff * k / invSum;
    a.x += nx * corr * a.invMass; a.y += ny * corr * a.invMass;
    b.x -= nx * corr * b.invMass; b.y -= ny * corr * b.invMass;
    // Damp the relative velocity along the link for springs.
    if (link.kind === 'spring') {
      const rvx = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      const j = rvx * 0.1 / invSum;
      a.vx += nx * j * a.invMass; a.vy += ny * j * a.invMass;
      b.vx -= nx * j * b.invMass; b.vy -= ny * j * b.invMass;
    }
  }

  function stepWorld(world, dt) {
    if (world.paused) return;
    world.time += dt;
    const sub = 2, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const b of world.bodies) {
        if (b.dead || b.invMass === 0) continue;
        b.vy += world.gravity * h;
        b.vx += world.wind * h;
        if (b.motor) b.av += (b.motor - b.av) * Math.min(1, h * 6);
        b.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, b.vx));
        b.vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, b.vy));
        b.x += b.vx * h; b.y += b.vy * h;
        b.angle += b.av * h;
        b.av *= (1 - 0.12 * h);
        b.vx *= (1 - 0.02 * h); b.vy *= (1 - 0.005 * h);
      }
      // Walls and floor.
      for (const b of world.bodies) {
        if (b.dead || b.invMass === 0) continue;
        const r = b.kind === 'circle' ? b.radius : Math.min(b.w, b.h) / 2;
        if (b.y + r > world.height) {
          b.y = world.height - r;
          if (b.vy > 0) b.vy = -b.vy * b.restitution;
          b.vx *= 0.995;
        }
        if (b.x - r < 0) { b.x = r; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
        if (b.x + r > world.width) { b.x = world.width - r; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
        if (b.y - r < -400) { b.y = -400 + r; if (b.vy < 0) b.vy = 0; }
      }
      // Contacts.
      const list = world.bodies;
      for (let i = 0; i < list.length; i++) {
        if (list[i].dead) continue;
        for (let j = i + 1; j < list.length; j++) {
          if (list[j].dead) continue;
          if (list[i].invMass === 0 && list[j].invMass === 0) continue;
          collidePair(list[i], list[j], world);
        }
      }
      // Constraints, relaxed a few times.
      for (let k = 0; k < 4; k++) {
        for (const l of world.links) solveLink(l);
      }
      world.links = world.links.filter((l) => !l.dead);
      world.bodies = world.bodies.filter((b) => !b.dead || b.static);
    }
  }

  function explode(world, x, y, radius, power) {
    for (const b of world.bodies) {
      if (b.dead || b.invMass === 0) continue;
      const dx = b.x - x, dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const f = power * (1 - d / radius);
      b.vx += (dx / d) * f;
      b.vy += (dy / d) * f - power * 0.25;
      b.av += (Math.random() - 0.5) * 12;
    }
  }

  return {
    GRAVITY, createWorld, makeCircle, makeBox, makeLink, makePin,
    stepWorld, explode, boxCorners,
  };
})();
